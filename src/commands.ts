import {type Data,type Role,type Command,tr,display,list,maybeList,getQty} from './model'
import {applications,contacts,contractOption,evidenceOptions,goodsKeys,links,proposals,validateEnergy} from './options'
import {land,isEstate,estimateKey,budget,transferable} from './estate'

export const verbs:Record<string,[string,string,string[]]>={
  train:['修行','action',['meditate','stop','temper','study','equip','impart','test_root','breakthrough','create_manual','reincarnate']],
  move:['移动','',[]],look:['探查','',[]],
  use:['使用物品','mode',['auto','equip','eat','array','trap','inscribe','erase','soul']],
  make:['造物','mode',['brew','forge','refine','talisman','breed','copy']],
  fight:['斗法','mode',['spar','guard','defend','hunt','tame','rob','kill','siphon','seize','sacrifice']],
  take:['采集与提取','',[]],give:['交付','',[]],
  trade:['交易','action',['offer','accept','cancel','npc_buy','npc_sell']],
  contract:['契约','action',['offer','accept','bid','claim','settle','cancel']],
  build:['营建','kind',['org','plot','cave','room','garden','hall','venue','portal','stele','manage']],
  join:['组织事务','action',['join','leave','retract','approve','reject','open','review','grant','transfer','elect','unelect','steward','dismiss','kick','deposit','withdraw']],
  say:['传音','channel',['room','dm','org','board','anonymous_dm','anonymous_board']],
  'account/rename':['更改道号','',[]],'account/profile':['道籍设置','',[]],
  'account/limit':['每日流转限额','',[]],'account/bind-owner':['绑定名下角色','',[]]
}
export const moreLabels:Record<string,string>={
  xinfa:'心法',thunder:'雷',ice:'冰',wind:'风',none:'无相',sect:'宗门',guild:'商会',auction_house:'拍卖行',escort:'镖局',alliance:'联盟',custom:'自定',org:'组织',board:'全界布告',room:'同地',dm:'私信',inscribe:'落纹',on:'开启',off:'关闭'
}
export const translate=(key:string)=>Object.hasOwn(moreLabels,key)?moreLabels[key]:tr(key)
export function modeLabel(path:string,value:string){
  if(path==='build'&&value==='plot')return '购买地契'
  if(path==='build'&&value==='room')return '静室'
  if(path==='join'&&value==='retract')return '撤回拜帖'
  if(path==='join'&&value==='unelect')return '撤回推举'
  if(path==='join'&&value==='dismiss')return '卸任掌柜'
  if(path==='join'&&value==='withdraw')return '提取结余'
  if(path==='join'&&value==='leave')return '退出组织'
  if(path==='join'&&value==='review')return '入门审核'
  if(path==='use'&&value==='auto')return '按用途使用'
  return translate(value)
}
export const rights:Record<string,string>={can_invite:'收人与委派',can_kick:'逐出',can_treasury:'支取公库',can_vault:'存取库物',can_array:'布阵与撤阵',can_build:'营建与管理',can_succeed:'可继任主事'}
export type FieldSpec={key:string;label:string;kind:string;required?:boolean;hint?:string;choices?:string[];min?:number;max?:number;initial?:any}
const field=(key:string,label:string,kind='text',required=false,hint=''):FieldSpec=>({key,label,kind,required,hint})
const select=(key:string,label:string,choices:string[],initial?:string):FieldSpec=>({key,label,kind:'select',choices,initial,required:!!initial})
const num=(key:string,label:string,initial?:number,min=0,max=9999999999):FieldSpec=>({key,label,kind:'number',initial,min,max})
const check=(key:string,label:string)=>field(key,label,'check')
const item=(key='item_id',label='物品',required=false)=>field(key,label,'bag',required,'')
const mats=field('mats','选取材料','mats')
const qty=num('qty','数量',1,1)
const manual=field('manual_id','功法','manual')
const target=field('target_id','指定角色','contact',true)
const org=field('org_id','组织','org')
const pages=field('pages','页码范围','pages')
const note=field('note','附言','area')
const skill=field('with_item_id','借用媒介','medium')
const tactic=[manual,num('focus','专注槽位',0,0,5)]
const elements=['metal','wood','water','fire','earth']
const materialKey=field('item_key','物品品种','key')
const code=field('contract_id','契约','contract',true)
const charge=num('stones','灵石',0)
const fee=num('venue_fee_bps','费率（基点，100 为 1%）',undefined,0,10000)
const policy=select('entry_policy','门禁',['open','org','private'])
const seed=[field('crop','作物','key'),item('root_id','母本实物'),field('cultivar','品系名')]
const vote=field('target_id','组织成员','member',true)
const name=field('name','名称','text',true)
const template=select('template','契约类型',['sell','buy','auction','bounty','deliver','vow'],'sell')
const tradeId=field('trade_id','面交提案','trade',true)
const ref=field('target_id','对方','person')
const heal=check('heal','同意渡气疗伤')
const inscribe=check('inscribe','同意落纹')
const witness=check('witness','三方见证')
const moneyOrg=[field('place_id','挂牌场所','place'),org,check('org_only','仅限组织成员')]
export function fields(path:string,v:Data):FieldSpec[] {
  const a=v.action,m=v.mode,k=v.kind,t=v.template||'sell'
  switch(path){
    case 'look':return [field('target','探查对象','target',false,'留空探查此地'),skill]
    case 'move':return [field('dest','目的地','dest',true,'可以直接选择地域或场所'),check('sneak','潜行进入'),...tactic]
    case 'train':switch(a){
      case 'create_manual':return [name,select('slot','法门',['gongfa','xinfa'],'gongfa'),select('element','气性',[...elements,'thunder','ice','wind','none'],'metal'),num('difficulty','难度',2,1,5),field('lore','口诀','area'),mats]
      case 'equip':return [{...manual,required:true}]
      case 'impart':return [{...manual,required:true},pages,mats]
      case 'study':return [{...manual,hint:'留空可观天地，也可单独投入材料。'},mats]
      case 'meditate':case 'temper':case 'breakthrough':return [mats]
      default:return []
    }
    case 'use':return [field('item_id','使用的物品','usable',true),...(m==='inscribe'?[field('host_id','落纹目标','host',true)]:[]),...(m==='auto'?[{...num('qi','存取真元',undefined,-99999999),hint:'正数存入，负数取出。存取真元和投料引灵只能选一项。'}]:[]),...(['array','trap','auto'].includes(m)?[mats]:[])]
    case 'take':return [field('target_id','采点、物品、场所或阵眼','take',true),qty]
    case 'give':return [field('target_id','接收方','recipient',true),item(),qty,charge,note]
    case 'make':{
      const custom=field('custom_name','成品名')
      if(m==='copy')return [manual,field('route','手记或石碑','route'),pages,custom,check('counterfeit','改写一项条件'),mats]
      return [mats,select('fire_mode','火候',['low','mid','high'],'mid'),field('target_key','目标品种','key',false,'留空自由混炼'),item('tool_id','器具'),custom,
        ...(m==='forge'?[item('base','修补或重铸的旧器'),check('recast','用余料重铸'),field('shape','兵器形制','shape')]:[]),
        ...(m==='breed'?[]:[item('catalyst','催化物')]),
        ...(m==='refine'?[select('separate','提纯五行',elements)]:[])]
    }
    case 'fight':return [field('target_id',m==='guard'?'保护对象':'目标',m==='guard'?'guard':m==='defend'?'self':'fighter',true,m==='guard'?'战外可点选多位同伴，战时选择一位援护。':''),...tactic,skill,...(m==='siphon'?[item('into_item_id','承接容器',true)]:[]),...(m==='tame'?[mats]:[])]
    case 'trade':
      if(a==='offer')return [field('partner_id','交易对象','person',true),num('my_stones','给出灵石',0),num('my_qi','给出修为',0),field('my_items','给出物品','items'),num('want_stones','索取灵石',0),field('want_items','索取物品','wanted'),heal,inscribe]
      if(a==='accept')return [tradeId,heal,inscribe]
      if(a==='cancel')return [tradeId]
      return [field('partner_id','商号','shop',true),...(a==='npc_buy'?[field('goods','选购商品','goods',true)]:[item('item_id','出售物品',true)]),qty]
    case 'contract':
      if(a==='offer')return [template,...(['sell','auction'].includes(t)?[item('item_id','托管物品',true),qty]:[]),
        ...(t==='deliver'?[{...ref,label:'收货人'}]:[]),
        ...(['deliver','buy'].includes(t)?[{...materialKey,required:true},qty,check('fertile','要求可育'),num('min_condition','最低完好度',undefined,0,100)]:[]),
        {...charge,label:t==='auction'?'起拍价':'总价或报酬'},field('delivery_zone','交割地域','zone'),...(t==='bounty'?[ref,field('hunter_id','指定猎手','person')]:[]),
        ...(t==='vow'?[ref,witness,field('arbitrator_id','仲裁人','person')]:[]),...moneyOrg,num('fee_bps','费用基点',undefined,0,t==='vow'?5000:10000),field('title','标题'),note,num('ttl_hours','有效小时',24,1)]
      if(a==='bid')return [code,num('stones','出价',1,1)]
      if(a==='accept')return [code,item('item_id','履约物品'),num('fill_qty','部分成交数量',undefined,1),witness]
      if(a==='settle')return [code,witness,field('ruling_winner','裁决胜方','winner')]
      if(a==='cancel')return [code,witness]
      return [code]
    case 'build':
      if(k==='org')return [name,select('org_type','组织类型',['sect','guild','auction_house','escort','alliance','custom'],'sect'),field('charter','章程','area')]
      if(k==='manage')return [field('name','管理的场所','place',true),policy,fee,field('link_id','连接异地场所','link'),...seed,mats,check('demolish','拆除建筑')]
      if(k==='plot')return [field('plot_id','地块','plot'),org]
      return [name,...(k==='stele'||['room','garden'].includes(k)&&v.parent_id?[]:[field('plot_id','地块','plot')]),
        ...(['room','garden'].includes(k)&&v.parent_id?[]:[{...org,required:k==='hall'}]),
        ...(['room','garden'].includes(k)?[field('parent_id','接建母室','place',false,'独立建造留空。接建须在母室内，共用地契与产权。')]:[]),
        ...(k==='garden'?seed:[]),...(k==='portal'?[field('target_zone','目标地域','zone',true)]:[]),
        ...(k==='stele'?[field('route','手记或石碑','route')]:[]),policy,
        ...(['venue','hall'].includes(k)?[fee]:k==='portal'?[num('venue_fee_bps','过路费（灵石）',undefined,0,500)]:[]),
        field('charter','铭文（选填）','area'),{...mats,label:'自选全部建材'}]
    case 'join':{
      if(a==='retract')return [field('target_id','待答复的拜帖','ticket',true)]
      if(a==='steward'||a==='dismiss')return [field('org_id','商号','shop',true),...(a==='steward'?[field('target_id','新任掌柜','successor',true)]:[])]
      if(a==='withdraw')return [field('org_id','组织或商号','treasury',true),num('amount','灵石数额',1,1)]
      return [{...org,required:true},...(['approve','reject'].includes(a)?[{...vote,kind:'application',label:'入门拜帖'}]:['transfer','grant','elect','kick'].includes(a)?[vote]:[]),
        ...(a==='grant'?[field('title','职务','text',true),field('perms','授予职权','perms',false,'会替换已有授权，全部取消将清除职权。')]:[]),
        ...(a==='deposit'?[num('amount','灵石数额',1,1)]:[])]
    }
    case 'say':return [...(['dm','anonymous_dm','org'].includes(v.channel)?[field('target_id',v.channel==='org'?'组织':'收信人',v.channel==='org'?'myOrg':'contact',true)]:[]),field('text','消息内容','area',true),field('evidence_id','引用物证','evidence'),...(v.channel?.startsWith('anonymous')?[skill]:[])]
    case 'account/rename':return [field('new_name','新道号','text',true)]
    case 'account/profile':return [select('gender','性别',['male','female','unspecified']),select('intuition','识海直觉',['on','off']),field('memo','随身玉简','area',false,'请勿写入凭证或现实隐私。留空不更改。'),check('clear_memo','清空现有玉简')]
    case 'account/limit':return [target,{...num('limit','每日灵石流转限额（-1 表示不限）',undefined,-1),required:true}]
    case 'account/bind-owner':return [target,field('code','认主暗号','password',true)]
  }
  return []
}

export function defaults(path:string,initial:Data,r:Role){
  const [,id,modes]=verbs[path]
  const v={...initial}
  if(id&&!v[id])v[id]=modes[0]
  if(path==='fight'&&v.mode==='defend')v.target_id=r.id
  for(const f of fields(path,v))if(f.initial!==undefined&&v[f.key]===undefined)v[f.key]=f.initial
  return v
}
export function suggestions(r:Role,kind:string):Data[]{
  const l=r.look,h=l.here
  const bag=list(l.bag)
  const places=list(h.places)
  const people=list(h.people).filter(o=>o.id!==r.id)
  const orgs=[...maybeList(r.snap.orgs),...maybeList(l.me.orgs)].map(o=>({...o,id:o.id||o.org_id}))
  const ready=(a:Data[])=>a.filter(o=>o?.id)
  switch(kind){
    case 'self':return [l.me]
    case 'member':return people.filter(o=>o.kind!=='shop')
    case 'person':return people.filter(o=>!['shop','estate'].includes(o.kind))
    case 'contact':return contacts(r,[])
    case 'myOrg':return maybeList(l.me.orgs).map(o=>({...orgs.find(x=>x.id===(o.org_id||o.id)),...o,id:o.org_id||o.id}))
    case 'ticket':return applications(r)
    case 'evidence':return evidenceOptions(r)
    case 'route':return [...bag.filter(o=>o.kind==='book'||o.route||o.pages||/手记|书简|游记/.test(display(o))),...places.filter(o=>o.kind==='stele')]
    case 'link':return links(r)
    case 'shop':return people.filter(o=>o.kind==='shop')
    case 'recipient':return [...people,...places,...orgs,...list(h.arrays),{id:'ground',name:'放在地上',detail:'其他人也可拾取'}]
    case 'fighter':return [...list(l.combat?.members).filter(o=>o.id!==r.id),...list(h.pools),...people,...places,...list(h.arrays)]
    case 'guard':return [...people.filter(p=>p.kind!=='shop'),...places,...(l.me.guarding?[{id:'stop',name:'解除护卫'}]:[])]
    case 'resource':return list(h.pools).filter(o=>o.type==='resource')
    case 'beast':return list(h.pools).filter(o=>o.type!=='resource')
    case 'training':return [...suggestions(r,'manual'),...bag.filter(o=>o.eq||!['material','pill'].includes(o.kind))]
    case 'market':return [...suggestions(r,'contract'),...suggestions(r,'key')]
    case 'lookup':return ready([...suggestions(r,'target'),...suggestions(r,'manual'),...list(r.snap.contracts),...suggestions(r,'plot'),...Object.values(r.snap.zones)])
    case 'bag':return bag
    case 'key':return goodsKeys(r)
    case 'zone':return [...list(l.zone.neighbors),...Object.values(r.snap.zones)]
    case 'dest':return [...Object.values(r.snap.zones),...places,{id:'out',name:'回到上层或离器'},{id:'outside',name:'离开楼宇'}]
    case 'manual':return [...maybeList(l.manuals),...list(l.combat?.manuals)]
    case 'org':return orgs
    case 'plot':return land(r).sites.filter(s=>s.vacant!==false)
    case 'place':return places
    case 'trade':return proposals(r)
    case 'contract':return list(r.snap.contracts).map(o=>contractOption(r,o))
    case 'take':return [...list(h.pools),...list(h.ground),...list(h.arrays),...places]
    case 'target':return [...list(h.people),...list(h.pools),...places,...list(h.arrays),...list(h.ground),...maybeList(r.snap.orgs),l.me,...bag]
    default:return []
  }
}

export function parseMats(raw:string|Data|undefined):Record<string,number>{
  const out:Record<string,number>=Object.create(null)
  if(!raw)return out
  const chunks=typeof raw==='string'?raw.replaceAll('：',':').split(/[,，\n]/).filter(s=>s.trim()).map(pair=>pair.split(':').map(s=>s.trim())):Object.entries(raw)
  for(const pair of chunks){
    const [key,value=1]=pair
    if(pair.length>2||!key||/[\s,:]/.test(key)||!Number.isSafeInteger(Number(value))||Number(value)<1)throw new Error('请按「物品编号:正整数」填写材料，多项用逗号分隔。')
    out[key]=(out[key]||0)+Number(value)
    if(!Number.isSafeInteger(out[key]))throw new Error('数量过大。')
  }
  return out
}
export function command(path:string,v:Data,r:Role):Command{
  const [name,id]=verbs[path], b:Data=id?{[id]:v[id]}:{}
  for(const f of fields(path,v)){
    const value=typeof v[f.key]==='string'?v[f.key].trim():v[f.key]
    if(f.required&&(value===undefined||value===''))throw new Error('请填写「'+f.label+'」。')
    if(['mats','items','wanted'].includes(f.kind)){
      const counts=parseMats(value)
      if(f.kind!=='wanted')for(const [id,n] of Object.entries(counts)){
        if(id.startsWith('@')){
          if(f.kind!=='mats'||!canDraw(path,v))throw new Error('此处只能选用实物。')
          validateEnergy(r,id,n,canBurn(path,v))
          continue
        }
        if(path==='train'&&v.action==='meditate')throw new Error('打坐只可引灵，请改选引灵来源。')
        const item=list(r.look.bag).find(b=>b.id===id)
        if(item&&getQty(r.look,id)<n)throw new Error(display(item)+' 库存不足。')
      }
      if(f.kind==='mats'){if(Object.keys(counts).length||['train','make'].includes(path))b[f.key]=counts}
      else b[f.key]=Object.entries(counts).map(([item_id,qty])=>({item_id,qty}))
    }else if(f.kind==='check'){if(value)b[f.key]=true}
    else if(f.kind==='perms')b[f.key]=(value||'').split(/[,，\s]/).filter(Boolean)
    else if(value!==undefined&&value!==''&&value!==null){
      if(f.kind==='number'){
        if(!Number.isSafeInteger(Number(value))||Number(value)<f.min!||Number(value)>f.max!)throw new Error('请核对「'+f.label+'」的取值。')
        b[f.key]=Number(value)
      }else b[f.key]=value
    }
  }
  if(path==='look')b.inspect=true
  if(b.with_item_id?.startsWith('@')){
    const [source,amount,...extra]=b.with_item_id.split(':')
    if(extra.length)throw new Error('请重新选择引灵媒介。')
    validateEnergy(r,source,Number(amount),path==='fight')
  }
  if(path==='use'&&b.mats&&b.qi!=null)throw new Error('存取真元与投料引灵不能同时使用。')
  if(b.pages){
    const parts=String(b.pages).split('-').map(Number)
    if(parts.length>2||parts.some(n=>!Number.isSafeInteger(n)||n<1)||parts[0]>parts[1])throw new Error('请核对起止页，结束页不能小于起始页。')
  }
  if(b.shape){
    const parts=String(b.shape).split(',').map(Number)
    if(parts.length!==3||parts.some(n=>!Number.isFinite(n)||n<=0))throw new Error('请将展长、配重和导流都设置为正数。')
  }
  if(path==='join'&&b.action==='retract'){
    const ticket=applications(r).find(o=>o.id===b.target_id)
    if(!ticket?.org_id)throw new Error('未找到该拜帖，请刷新后重新选择。')
    b.org_id=ticket.org_id
    b.action='leave'
    return {path,body:b,title:'撤回拜帖 · '+ticket.name,risk:'撤回后不再等待该组织答复。'}
  }
  if(path==='join'&&b.action==='unelect')return {path,body:{action:'elect',org_id:b.org_id},title:'撤回推举',risk:'撤回你在所选组织投出的推举票。'}
  if(path==='account/rename'&&(Array.from(b.new_name).length<2||Array.from(b.new_name).length>18))throw new Error('新道号应为 2 至 18 字。')
  if(path==='build'&&b.charter&&Array.from(b.charter).length>360)throw new Error('章程或铭文最多 360 字。')
  if(path==='build'&&isEstate(b.kind)){
    if(b.kind==='plot'&&!b.plot_id){
      b.plot_id=land(r).sites.find(s=>s.tier==='standard')?.id
      if(!b.plot_id)throw new Error('请先选择可购买的空地。')
    }
    const estimate=budget(r,b)
    if(estimate.problem)throw new Error(estimate.problem)
    if(b.kind==='garden'&&b.root_id){
      const crop=b.crop||'spirit_herb',root=list(r.look.bag).find(it=>it.id===b.root_id)
      if(!root||(root.key||root.item_key)!==crop||root.qty<1||root.eq)throw new Error('母本须为行囊中与作物相符的种苗。')
      if((estimate.extra||estimate.publicFunds)&&!transferable(root))throw new Error('接建和公产不能使用绑定种苗。')
      if(b.mats&&!b.mats[b.root_id])throw new Error('自选投料须包含指定的母本实物。')
      if(!b.mats){
        // Pin the chosen lot before the server allocates generic materials.
        if(!estimate.rows?.length||estimate.rows.some(row=>row.need==null))throw new Error('请刷新药圃工料表。')
        const bill=Object.fromEntries(estimate.rows.map(row=>[row.key,row.need!]))
        if(!bill[crop])throw new Error('未查到所选作物的种苗用量。')
        if(--bill[crop]===0)delete bill[crop]
        bill[b.root_id]=1
        b.mats=bill
      }
    }
    if(b.mats&&list(r.look.bag).some(it=>(it.kind==='deed'||it.key==='land_deed')&&(b.mats[it.id]||b.mats[it.key])))throw new Error('地契不可投入建造。')
    if(b.mats&&(estimate.extra||estimate.publicFunds)&&list(r.look.bag).some(it=>b.mats[it.id]&&!transferable(it)))throw new Error('接建和公产不能投入绑定赠品。')
    if(b.mats?.land_deed)throw new Error('地契不可投入建造。')
    return {path,body:b,title:'营建 · '+modeLabel(path,b.kind),estimate:estimateKey(r,b)}
  }
  if(b.goods){b[v.goodsType==='lot'||!v.goodsType&&b.goods.startsWith('it_')?'item_id':'item_key']=b.goods;delete b.goods}
  if(b.intuition)b.intuition=b.intuition==='on'
  if(b.clear_memo){b.memo='';delete b.clear_memo}
  if(path==='account/profile'&&!Object.keys(b).length)throw new Error('请选择要修改的资料。')
  if(path==='give'&&!b.item_id&&!b.stones)throw new Error('请选择要交付的物品或灵石。')
  if(path==='trade'&&b.heal&&b.inscribe)throw new Error('渡气疗伤与落纹不能同时进行。')
  if(path==='trade'&&b.action==='offer'&&b.heal&&!(b.my_qi>=50))throw new Error('渡气疗伤至少要给出 50 修为。')
  if(path==='trade'&&b.inscribe&&b.my_qi)throw new Error('落纹时不能同时给出修为。')
  if(path==='make'&&b.mode==='copy'&&!!b.manual_id===!!b.route)throw new Error('请选择一部功法或一份手记。')
  if(path==='make'&&b.mode!=='copy'&&!Object.keys(b.mats||{}).length&&!b.base)throw new Error('请先选择投料。')
  if(b.mode==='guard'&&b.target_id.split(',').includes(r.id))throw new Error('护卫对象不能是自己。')
  if(b.mode==='guard'&&r.look.combat&&b.target_id.includes(','))throw new Error('战时请只选一位援护对象。')
  const title=b.mode==='guard'&&b.target_id==='stop'?'解除护卫':id?name+' · '+modeLabel(path,b[id]):name
  return {path,body:b,title,risk:warning(path,b)}
}
export const canDraw=(path:string,v:Data)=>path==='make'||path==='use'&&['auto','array'].includes(v.mode)||path==='train'&&['meditate','study','create_manual','temper'].includes(v.action)
export const canBurn=(path:string,v:Data)=>path!=='train'||!['study','create_manual'].includes(v.action)
export function warning(path:string,b:Data):string|undefined{
  const risk=actionWarning(path,b)
  const self=b.with_item_id?.startsWith('@self:')||b.mats?.['@self']||path==='use'&&b.qi>0
  return [risk,self?'消耗自身修为，会折寿并损伤经脉。':'',b.with_item_id&&!b.with_item_id.startsWith('@')?'使用整件媒介可能消耗原件。':''].filter(Boolean).join('')||undefined
}
function actionWarning(path:string,b:Data):string|undefined{
  if(path==='account/bind-owner')return '将此角色绑定到当前持有者，请核对角色和暗号。'
  if(path==='join'&&b.action==='leave')return b.target_id?'将撤回拜帖。':'将退出所选组织。最后一人离开后旧号可能封存，请先核对公产与契约。'
  if(path==='build'&&b.link_id&&!b.demolish)return b.link_id==='off'?'将解除当前阵路连接。':'请核对两端场所，互相连接且阵眼供能后才可传送。'
  if(path==='account/limit')return '这会改动名下角色的每日流转额度。'
  if(path==='account/rename')return '道号会公开变更，旧名永久保留。首改免费，之后每次 200 石，须持主人凭证并遵守 7 天冷却。'
  if(path==='account/profile'&&b.intuition===false)return '关闭识海会清空已积累的直觉记录。'
  if(path==='account/profile'&&b.memo==='')return '将清空服务端玉简。'
  if(b.demolish)return '建筑拆尽后无法恢复。'
  if(b.action==='reincarnate'||b.mode==='soul')return '原有肉身、修为或未交接私产可能永久失去。'
  if(['rob','kill','siphon','seize','sacrifice'].includes(b.mode))return '危险交锋可能导致死亡、损失财物或永久失去角色。'
  if(b.heal)return '渡气会消耗修为，可能折寿并受伤。'
  if(path==='trade'||path==='give'||path==='contract')return '请核对双方、实物、数量和灵石。交割或托管后可能无法撤回。'
  if(path==='make'&&b.base&&(b.recast||b.catalyst||b.shape))return '重铸可能同时毁掉原件和新料。'
  if(path==='use'&&['eat','inscribe','erase'].includes(b.mode))return '可能消耗原件、覆盖旧纹或造成伤害。'
  if(path==='join'&&['transfer','grant','leave','elect','steward','dismiss','kick','withdraw'].includes(b.action))return '请核对所选组织或商号、人员、职权与资产变化。'
  if(b.action==='breakthrough')return '破境可能失败并危及性命，请先查看预演。'
  if(b.channel?.startsWith('anonymous'))return '匿名传音会消耗符物或媒介，服务器仍可留痕。'
}
