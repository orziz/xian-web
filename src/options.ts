import { type Data, type Role, fmt, getZone, list, maybeList, person, text, tr } from './model'

// Only keep short public labels from reads made by this role during this connection.
type Index={epoch:unknown;labels:Map<string,string>;people:Map<string,Data>;places:Map<string,Data>;evidence:Map<string,Data>}
const directories=new WeakMap<Role,Index>()
export function directory(r:Role){
  const epoch=r.snap.world_epoch
  let entry=directories.get(r)
  if(!entry||entry.epoch!==epoch){
    entry={epoch,labels:new Map(),people:new Map(),places:new Map(),evidence:new Map()}
    directories.set(r,entry)
  }
  return entry
}
const valid=(v:unknown):v is string=>typeof v==='string'&&!!v.trim()&&!v.includes(',')
function keep<T>(table:Map<string,T>,id:string,value:T){
  if(!valid(id))return
  table.delete(id)
  table.set(id,value)
  if(table.size>500)table.delete(table.keys().next().value!)
}
export function rememberLabel(r:Role,id:string,name:string){
  if(valid(name)&&id!==name&&name!=='—')keep(directory(r).labels,id,name)
}
export function unique(rows:Data[]){
  const found=new Set<string>()
  return rows.filter(o=>{
    if(!valid(o?.id)||found.has(o.id))return false
    found.add(o.id)
    return true
  })
}
export function rememberMessageSources(r:Role,rows:Data[]){
  const idx=directory(r)
  for(const m of rows){
    if(m.anonymous||String(m.channel||'').startsWith('anonymous'))continue
    const id=m.outgoing?m.to_id:m.from_id||m.sender_id
    const name=text(m.outgoing?m.to_name:m.from_name||m.sender_name,'')
    if(valid(id)&&name&&id!==r.id&&(!m.outgoing||m.channel==='dm')){
      keep(idx.people,id,{id,name,source:'传音往来'})
      rememberLabel(r,id,name)
    }
    const ev=m.cited_evidence||{},eid=ev.id||m.evidence_id
    if(valid(eid))keep(idx.evidence,eid,{id:eid,kind:ev.kind,name:text(ev.name||ev.summary,'引用的物证'),at:m.at})
  }
}
export function rememberPlaces(r:Role){
  for(const p of list(r.look.here.places)){
    if(!valid(p.id)||!p.name)continue
    keep(directory(r).places,p.id,{id:p.id,name:text(p.name),kind:p.kind,zone_id:r.look.zone.id})
  }
}
export function contacts(r:Role,allies:Role[]){
  const people=list(r.look.here.people).filter(o=>!['shop','estate'].includes(o.kind))
  return unique([...people.map(o=>({...o,source:'同地'})),
    ...allies.filter(a=>a!==r&&a.demo===r.demo&&a.snap.world_epoch===r.snap.world_epoch).map(a=>({id:a.id,name:person(a),face:a.face,source:'我的角色',realm:a.look.me.realm})),
    ...Array.from(directory(r).people.values()).reverse()]).filter(o=>o.id!==r.id)
}
function placeRecords(r:Role){
  const places:Data[]=[]
  for(const [id,p] of Object.entries<Data>(r.snap.places||{})){
    if(Array.isArray(p))places.push(...list(p).map(o=>({zone_id:id,...o})))
    else if(p&&typeof p==='object'&&p.name)places.push({id,...p})
  }
  for(const z of Object.values(r.snap.zones))for(const p of list(z.places))places.push({zone_id:z.id,...p})
  return unique([...places,...Array.from(directory(r).places.values())])
}
export function links(r:Role,place?:string){
  const local=list(r.look.here.places),here=local.find(p=>p.id===place)
  if(!place)return []
  const opts=placeRecords(r).filter(o=>o.id!==place&&!local.some(p=>p.id===o.id)&&o.zone_id!==r.look.zone.id)
    .map<Data>(p=>({...p,detail:[p.zone_id&&getZone(r,p.zone_id),p.kind&&tr(p.kind),p.id===here?.link_id&&'当前连接'].filter(Boolean).join(' · ')}))
  return [...(here?.link_id?[{id:'off',name:'解除连接',detail:'断开当前阵路'}]:[]),...opts]
}
export function applications(r:Role){
  return maybeList(r.snap.orgs).flatMap(o=>{
    const ticket=typeof o.pending==='object'?o.pending?.id:o.pending
    return valid(ticket)?[{id:ticket,org_id:o.id||o.org_id,name:text(o.name,'已投拜帖'),detail:'等待答复'}]:[]
  })
}
export function proposals(r:Role,action?:string):Data[]{
  return [...list(r.look.pending?.trades),...list(r.look.pending)].flatMap(t=>{
    const a=t.party_a||t.from||t.from_id,b=t.party_b||t.to||t.to_id
    if(action==='accept'&&b!==r.id||action==='cancel'&&a!==r.id)return []
    const toMe=b===r.id,peer=toMe?a:b
    const who=list(r.look.here.people).find(o=>o.id===peer)?.name||directory(r).labels.get(peer)||(toMe?t.from_name:t.to_name)
    return [{...t,id:t.id||t.trade_id,name:(who||'道友')+' · '+(t.soul?'接引入器':t.heal?'渡气疗伤':t.inscribe?'落纹':toMe?'收到的提案':'发出的提案'),
      detail:[t.a_stones!=null?'给出 '+fmt(t.a_stones)+' 石':'',t.b_stones!=null?'索取 '+fmt(t.b_stones)+' 石':'',t.at].filter(Boolean).join(' · ')}]
  })
}
export function contractOption(r:Role,c:Data):Data{
  const t=c.terms||{},key=t.item_key||c.item_key
  const title=text(c.title_ugc||c.title||t.display_name_ugc||t.display_name||t.name||key&&tr(key),'')
  const price=t.total_price??t.price??t.reward??c.escrow_stones
  const template=tr(c.template||'contract')
  const label=(title?title+' · ':'')+template+(t.qty?' ×'+t.qty:'')
  const detail=[c.zone_id&&getZone(r,c.zone_id),price!=null&&fmt(price)+' 石',c.status&&tr(c.status)].filter(Boolean).join(' · ')
  return {...c,id:c.id||c.contract_id,name:label,selectionLabel:label,detail,optionType:'contract'}
}
export function shopGoods(r:Role,shop:Data){
  const rows:Data[]=Object.entries(shop.npc_shop?.sell_prices||{}).map(([id,unit])=>{
    const name=list(r.look.bag).find(o=>o.key===id||o.item_key===id)?.name||shop.npc_shop?.names?.[id]||tr(id)
    return {id,key:id,name,unit,qty:shop.npc_stock?.[id],goodsType:'key'}
  })
  for(const o of list(shop.npc_lots)){
    const name=text(o.display_name_ugc||o.display_name||o.name||o.key&&tr(o.key),'商号原件')
    rows.push({...o,id:o.id||o.item_id,name,goodsType:'lot'})
  }
  return unique(rows).map<Data>(o=>({...o,selectionLabel:o.name,detail:[o.goodsType==='lot'?'原件':'现货',fmt(o.unit)+' 石',o.qty!=null?'余 '+fmt(o.qty):'库存待查'].join(' · '),disabled:o.qty===0}))
}
export function evidenceOptions(r:Role,self?:Data){
  const idx=directory(r),people=unique([r.look.me,...contacts(r,[]),...list(r.look.here.places)])
  const actor=(id:string)=>people.find(o=>o.id===id)?.name||idx.labels.get(id)
  const fromLogs=r.logs.flatMap(l=>{
    const d=l.data||{},ev=d.evidence||d.cited_evidence||{}
    return ev.id||d.evidence_id?[{id:ev.id||d.evidence_id,kind:ev.kind,name:ev.name||l.title,at:l.at}]:[]
  })
  return unique([...list(self?.recent_evidences),...list(r.look.recent_evidences),...list(r.look.me.recent_evidences),...fromLogs,...Array.from(idx.evidence.values()).reverse()])
    .map<Data>((o,i)=>{
      const kind=tr(o.kind||'')
      const label=text(o.name||o.summary||o.title||(/[\u3400-\u9fff]/.test(kind)&&kind),'物证 '+(i+1))
      const parties=[actor(o.subject_id),actor(o.target_id)].filter(Boolean).join(' → ')
      return {id:o.id,name:label,detail:[parties,o.at||o.created_at].filter(Boolean).join(' · ')}
    })
}
export function goodsKeys(r:Role,extra:Data[]=[]){
  const bag=list(r.look.bag),board=[...list(r.snap.contracts),...extra]
  const existing=bag.map(o=>({...o,id:o.key||o.item_key,qty:undefined}))
  const products=board.map(c=>c.terms||c).map(t=>{
    const id=typeof t.item_key==='string'?t.item_key.replace(/^~/,''):''
    return {id,name:text(t.display_name_ugc||t.display_name||t.name,tr(id)),detail:'契约中出现'}
  })
  const known=Object.entries({...r.snap.item_names,...r.look.here.plots?.crops})
    .map(([id,name])=>({id,name:text(name,tr(id))}))
  return unique([...existing,...products,...known])
}
export function visibleTradeItems(info?:Data){
  if(!info)return []
  return unique([...(list(info.bag)),...list(info.visible_items),...list(info.trade_items),...list(info.items)]
    .map(o=>({...o,id:o.item_id||o.id}))).filter(o=>!o.bound&&o.qty!==0)
}
export function archiveItems(value?:Data){
  return value?.vault_hidden?[]:unique(list(value?.vault_items).map(o=>({...o,id:o.item_id||o.id})))
}
export function describeOption(o:Data){
  return text(o.selectionLabel||o.display_name_ugc||o.name||o.display_name||o.title_ugc||o.title||o.item_key&&tr(o.item_key),'未命名')
}
export function distinguish(rows:Data[]){
  const named=unique(rows)
  const counts=new Map<string,number>(),seen=new Map<string,number>()
  for(const o of named){const n=describeOption(o);counts.set(n,(counts.get(n)||0)+1)}
  return named.map<Data>(o=>{
    const name=describeOption(o),i=(seen.get(name)||0)+1
    seen.set(name,i)
    const label=counts.get(name)!>1?name+' · 第 '+i+(o.qty!=null?' 批':' 项'):name
    return {...o,selectionLabel:label}
  })
}

// Material keys and single-use media use different wire formats. Keep both
// out of the visible labels, including for two lots bearing the same name.
export function energySources(r:Role,stones=true){
  const m=r.look.me
  const sources:Data[]=[]
  const add=(id:string,name:string,unit:string,amount:unknown,info:string,sprite:number)=>{
    const limit=typeof amount==='number'&&Number.isFinite(amount)?Math.max(0,Math.floor(amount)):undefined
    sources.push({id:'@'+id,name,unit,limit,disabled:limit===0,sprite,detail:(limit!=null?'余 '+fmt(limit)+unit+' · ':'')+info})
  }
  if(stones)add('stones','流通灵石','石',m.stones-(m.starter_stones||0),'每石引 5 点',5)
  add('self','自身修为','点',m.qi,'折寿伤脉',7)
  for(const o of distinguish([...list(r.look.here.arrays),...list(r.look.bag)])){
    if(o.kind==='deed'||o.key==='land_deed')continue
    const array=o.fuel_hours!=null||o.fuel_seconds!=null
    const available=array?(o.fuel_seconds!=null?o.fuel_seconds/3600:o.fuel_hours):o.stored_qi
    add(o.id,o.selectionLabel,array?'小时':'点',available,array?'取阵力':'只取储灵',o.sprite??(array?7:4))
  }
  return sources.sort((a,b)=>Number(b.limit!=null)-Number(a.limit!=null))
}
export function validateEnergy(r:Role,id:string,n:number,stones:boolean){
  if(!/^@[^@,:\s]+$/.test(id)||!Number.isSafeInteger(n)||n<1)throw new Error('引灵用量须为正整数。')
  if(!stones&&id==='@stones')throw new Error('此处不能用流通灵石，请改选其他来源。')
  const o=energySources(r,stones).find(v=>v.id===id)
  if(o?.limit!=null&&n>o.limit)throw new Error(o.name+'不足，当前可用 '+fmt(o.limit)+o.unit+'。')
}
