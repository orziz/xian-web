import { type Data, type Role, display, fmt, list, maybeList, text, tr } from './model'

export const structures:Record<string,string>={
  cave:'独居修行，默认私密',room:'独立静室，可设门禁',garden:'种植灵药，培育根苗',
  venue:'开设商铺或拍卖会馆',hall:'组织山门，须有营建权',portal:'联通异地，需两端互连',stele:'刻字留书，不占地'
}
export const isEstate=(kind:string)=>kind==='plot'||Object.hasOwn(structures,kind)
export const amount=(n:unknown):number|undefined=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:undefined
export const stones=(n?:number)=>n==null?'待查':fmt(n)+' 石'
export const deficit=(need?:number,have?:number)=>need==null||have==null?undefined:Math.max(0,need-have)
export const circulation=(me:Data)=>{
  const total=amount(me.stones),gift=amount(me.starter_stones??0)
  return total==null||gift==null?undefined:Math.max(0,total-gift)
}
const record=(x:any):x is Data=>!!x&&typeof x==='object'&&!Array.isArray(x)
export function societies(r:Role){
  const groups=maybeList(r.snap.orgs)
  return maybeList(r.look.me.orgs).map(m=>{
    const id=m.org_id||m.id,o=groups.find(x=>(x.org_id||x.id)===id)
    const allowed=o?.leader_id===r.id||m.leader_id===r.id||m.can_build===true||m.perms?.includes?.('can_build')===true
    return {id,name:m.name||o?.name||'所属组织',funds:amount(m.treasury_stones??o?.treasury??m.treasury),
      permission:allowed?true:m.can_build===false||Array.isArray(m.perms)&&!!o?.leader_id?false:undefined,deeds:list(m.deeds)}
  })
}
export type Site={
  id:string;name:string;tier:'standard'|'prime'|'owned'|'other';price?:number;fee?:number;tax?:number;
  qi?:number;def?:number;org?:string;vacant?:boolean;count?:number
}
const code=(id:string,i:number)=>id.match(/(\d+)$/)?.[1]||String(i+1)
export function land(r:Role){
  const {here,zone,bag}=r.look,source=here.plots,p=record(source)?source:{}
  const std=amount(p.free_std_count),prime=Array.isArray(p.free_prime)?list(p.free_prime):undefined
  const total=amount(p.total),free=std!=null&&prime?std+prime.length:undefined
  const other=total!=null&&free!=null&&total>=free?total-free:undefined
  const sites:Site[]=[]
  const used=new Set<string>()
  function add(site:Site){
    if(typeof site.id!=='string'||!site.id||used.has(site.id))return
    used.add(site.id)
    sites.push(site)
  }
  // Only the first standard plot is identified. The other units are stock, not guessed IDs.
  if(p.free_std_first&&std!==0)add({id:p.free_std_first,name:'普通空地',tier:'standard',price:amount(p.std_deed_price),fee:amount(p.std_land_fee),tax:amount(p.std_daily_tax),count:std,vacant:true})
  prime?.forEach((o,i)=>add({id:o.id,name:text(o.name,'黄金地 '+code(String(o.id),i)),tier:'prime',price:amount(o.price),fee:amount(o.price),tax:amount(o.daily_tax),qi:amount(o.qi),def:amount(o.def),vacant:true}))
  list(source).forEach((o,i)=>{
    const taken=o.occupied||o.owner_id||o.place_id||o.available===false||o.vacant===false
    const golden=o.tier==='prime'
    add({id:o.id||o.plot_id,name:text(o.name,'地块 '+(i+1)),tier:golden?'prime':'other',price:amount(o.price),fee:amount(o.land_fee??(golden?o.price:undefined)),tax:amount(o.daily_tax),vacant:taken?false:o.available===true||o.vacant===true?true:undefined})
  })
  function owned(items:Data[],org?:string){
    for(const it of items){
      // A compact bag may contain only the deed item ID. Match it to this role's own receipt.
      const receipt=r.deedReceipts?.get(it.id)
      const d={...receipt,...it,...it.deed}
      if(!org&&it.kind!=='deed'&&it.key!=='land_deed'&&!it.deed)continue
      if(!d.plot_id||(d.zone_id||it.zone_id)!==zone.id)continue
      const taken=d.place_id||d.occupied||d.vacant===false||d.usable===false||list(here.places).some(o=>o.plot_id===d.plot_id)
      const vacant=taken?false:d.vacant===true||d.usable===true?true:undefined
      add({id:d.plot_id,name:text(d.name||it.name,'地契 '+code(String(d.plot_id),sites.length)),tier:'owned',org,vacant,fee:vacant?0:undefined,tax:amount(d.daily_tax)})
    }
  }
  owned(list(bag))
  for(const org of societies(r))owned(org.deeds,org.id)
  const extra=p.extension
  const parent=list(here.places).find(p=>p.id===zone.inside)
  const extension=zone.inside&&record(extra)&&zone.inside===extra.parent_id&&
    !parent?.paused&&!parent?.under_construction&&parent?.kind!=='stele'?extra:undefined
  return {sites,total,std,prime:prime?.length,other,free,plans:record(p.plans)?p.plans:{},extension,
    crops:record(p.crops)?p.crops:{},vacancies:record(p.safe_vacancies)?p.safe_vacancies:undefined}
}

// Abbreviated bag entries expose bound, full item cards use starter_bound.
export const transferable=(it:Data)=>!it.bound&&!it.starter_bound
export function materials(r:Role,items:unknown,crop?:string,unbound=false){
  if(!record(items))return
  const bag=list(r.look.bag),known=Array.isArray(r.look.bag)&&!(r.look.more?.bag>0)
  const needs=new Map<string,number|undefined>()
  for(const [id,n] of Object.entries(items)){
    const key=crop&&id==='spirit_herb'?crop:id
    const qty=amount(n),prev=needs.get(key)
    needs.set(key,qty==null||prev==null&&needs.has(key)?undefined:amount((prev??0)+qty))
  }
  return Array.from(needs,([key,need])=>{
    const matches=bag.filter(o=>(!unbound||transferable(o))&&!o.eq&&(o.id===key||o.key===key||o.item_key===key))
    const have=known&&matches.every(i=>amount(i.qty)!=null)?amount(matches.reduce((sum,i)=>sum+Math.max(0,i.qty-(i.id!==key?amount(items[i.id])??0:0)),0)):undefined
    const name=matches[0]?.name?display(matches[0]):text(r.look.here.plots?.crops?.[key]||r.snap.item_names?.[key],r.demo&&key==='wood'?'灵木薪':tr(key))
    return {key,name,need,have,missing:deficit(need,have),item:matches[0]||{key,name}}
  })
}

// The server adds room and garden work before rounding the total duration.
// The two published times can therefore sum to one second less.
export function extensionQuote(kind:string,plans:Data,ext?:Data):Data|undefined{
  if(!ext)return
  if(kind==='room')return ext
  const garden=plans?.garden
  if(kind!=='garden'||!record(garden?.build_items)||!record(ext.build_items))return
  const sum=(a:unknown,b:unknown)=>amount(a)==null||amount(b)==null?undefined:amount(Number(a)+Number(b))
  const bill={...garden.build_items}
  for(const [key,n] of Object.entries(ext.build_items))bill[key]=sum(bill[key]??0,n)
  return {owner:ext.owner,build_items:bill,build_stones:sum(garden.build_stones,ext.build_stones),
    daily_upkeep:sum(garden.daily_upkeep,ext.daily_upkeep),build_sec:sum(garden.build_sec,ext.build_sec)}
}

export function budget(r:Role,b:Data,view=land(r)){
  const buy=b.kind==='plot',extra=['room','garden'].includes(b.kind)&&!!b.parent_id,freeStanding=!extra&&b.kind!=='stele'
  const site=freeStanding?view.sites.find(o=>o.id===b.plot_id):undefined
  const plan=extra?(b.parent_id===r.look.zone.inside?extensionQuote(b.kind,view.plans,view.extension):undefined):view.plans[b.kind]
  const owner=extra?text(plan?.owner,''):''
  const orgId=extra?(owner.startsWith('org:')?owner.slice(4):''):b.org_id
  const publicFunds=!!orgId||b.kind==='hall'
  const org=publicFunds?societies(r).find(o=>o.id===orgId):undefined
  const funds=publicFunds?org?.funds:extra&&!owner?undefined:circulation(r.look.me)
  const landCost=!freeStanding?0:buy?site?.price:site?.fee
  const work=buy?0:amount(plan?.build_stones)
  const total=work!=null&&landCost!=null?amount(work+landCost):undefined
  const custom=record(b.mats)&&Object.keys(b.mats).length>0
  const rows=buy?[]:materials(r,plan?.build_items,b.kind==='garden'?b.crop:undefined,extra||publicFunds)
  const selected=custom?materials(r,b.mats,undefined,extra||publicFunds):undefined
  const missing=deficit(total,funds),tax=site?.tax,upkeep=amount(plan?.daily_upkeep),seconds=amount(plan?.build_sec)
  const problem=site?.vacant===false?'地块已占用，请重新选址。':
    site?.tier==='owned'&&(buy||(site.org||'')!==(orgId||''))?'地契与所选产权方不符。':
    extra&&(!plan||work==null||b.parent_id!==r.look.zone.inside)?'请在可接建的母室内查看工料。':
    extra&&owner.startsWith('actor:')&&owner!=='actor:'+r.id?'母室属于其他修士。':
    org?.permission===false?'当前没有该组织的营建权。':
    publicFunds&&!orgId?'请选择出资组织，山门须归组织所有。':
    (deficit(landCost,funds)??0)>0?'地价还差 '+stones(deficit(landCost,funds))+'。':
    missing&&(extra||publicFunds||r.demo||(deficit(total,amount(r.look.me.stones))??0)>0)?'灵石不足，请补足后再动土。':''
  const label=extra?'共用母室地契':!freeStanding?'不占地':site?.name||(b.plot_id?'指定地块':buy?'普通空地':'优先用可用地契')
  const payer=publicFunds?(org?.name||'组织')+'公库':extra&&!owner?'随母室出资':'个人流通石'
  return {site,buy,extra,landCost,work,total,upkeep,tax,seconds,rows,selected,funds,publicFunds,missing,problem,label,payer}
}

// The client never posts a preview. Keep the chosen site, quote and geography tied to the confirmation.
export function estimateKey(r:Role,b:Data){
  const q=budget(r,b)
  return JSON.stringify([r.look.zone.id,r.look.zone.inside,b.parent_id,b.crop,b.root_id,q.extra&&land(r).extension?.owner,
    q.selected?.map(i=>[i.key,i.need,i.have]).sort(),q.site?.id,q.site?.vacant,q.site?.org,q.site?.qi,q.site?.def,q.landCost,q.work,q.tax,q.upkeep,q.seconds,
    q.rows?.map(i=>[i.key,i.need,i.have]).sort(),q.payer,q.funds,q.problem])
}
export type SurveyRead=(page:number)=>Promise<Data>
export async function survey(r:Role,read:SurveyRead){
  const zone=r.look.zone.id,inside=r.look.zone.inside
  const check=(d:Data)=>{
    if(d.me?.id!==r.id||d.zone?.id!==zone||(d.zone.inside||'')!==(inside||''))throw new Error('角色或位置已变化，请刷新后重新选址。')
  }
  const first=await read(1)
  check(first)
  const bag=list(first.bag),seen=new Set(bag.map(i=>i.id))
  let page=1,more=first.more?.bag
  while(more>0&&page<20){
    const next=await read(++page)
    check(next)
    const rows=list(next.bag)
    if(!rows.length||rows.some(o=>!o.id||seen.has(o.id)))break
    for(const o of rows){bag.push(o);seen.add(o.id)}
    more=next.more?.bag
  }
  return {...r,look:{...r.look,me:{...r.look.me,...first.me},here:{...r.look.here,plots:first.here?.plots},
    bag:Array.isArray(first.bag)?bag:r.look.bag,more:{...r.look.more,bag:Array.isArray(first.bag)?more:r.look.more?.bag}}}
}

export function estateReceipt(d:Data){
  const title=text(d.name,'')
  if(d.failed||d.interrupted)return text(d.note,d.failed?'动土未成。':'施工中断。')
  if(d.type==='plot')return ['购地立契',title,amount(d.price)!=null?'实付 '+stones(d.price):'',amount(d.daily_tax)!=null?'空置日税 '+stones(d.daily_tax):''].filter(Boolean).join(' · ')
  if(d.under_construction||d.built)return [d.under_construction?'已开工':'建成',title,amount(d.land_fee)!=null?'地价 '+stones(d.land_fee):'',amount(d.build_stones)!=null?'工费 '+stones(d.build_stones):'',d.under_construction&&d.build_sec&&!d.note?'预计工时 '+Math.ceil(d.build_sec/60)+' 分钟':'',text(d.note,'')].filter(Boolean).join(' · ')
}

export function rememberDeed(r:Role,b:Data,d:Data){
  if(!d.plot_id||d.failed||d.interrupted)return
  if(d.type==='plot'&&d.deed_id){
    r.deedReceipts??=new Map()
    r.deedReceipts.set(d.deed_id,{plot_id:d.plot_id,zone_id:r.look.zone.id,name:d.name,daily_tax:d.daily_tax,vacant:true})
  }else if((d.built||d.under_construction)&&!b.parent_id){
    for(const entry of r.deedReceipts?.values()||[])if(entry.plot_id===d.plot_id)entry.vacant=false
  }
}
