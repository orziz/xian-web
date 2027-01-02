import atlas from './zones.json'

// Extra fields stay accessible in the inspector when the server adds new rules.
export type Data = Record<string, any>
export type Panel = 'here'|'bag'|'deal'|'org'|'fight'|'say'
export type Page = 'home'|'map'|'bag'|'make'|'market'|'org'|'combat'|'chat'|'team'|'train'|'feed'
// 'here' includes the bag and custody times. 'bag' omits forming lots.
export const panels: Record<Page, Panel> = {
  home:'here',map:'here',bag:'here',make:'here',market:'deal',org:'org',
  combat:'fight',chat:'say',team:'here',train:'bag',feed:'here'
}
export type Zone = Data & {id:string; name:string; safety:string; x:number; y:number; ring:number; biome:string}
export type Snapshot = Data & {zones:Record<string,Zone>; world_time?:string; zone_counts?:Record<string,Data>}
export type Look = Data & {me:Data; zone:Data; here:Data; bag?:Data[]}
export type Log = {epoch?:string;receipt?:import('./battleHistory').BattleReceipt;at:string; title:string; message:string; ok:boolean; data?:Data}
export type Role = {
  deedReceipts?:Map<string,Data>
  reports?:Data[];effects?:Data; effectsAt?:number; effectsError?:boolean
  id:string; demo:boolean; key:string; face:number; snap:Snapshot; look:Look; logs:Log[];
  panel:Panel; revision?:string; updated:number; warning?:string; invalid?:boolean; battleUntil?:number
}
export type Command = {path:string; body:Data; title:string; risk?:string; successPage?:Page; roundKey?:string;estimate?:string}
export type Report = {battleReceipt?:boolean;key:string; ok:boolean; message:string; data?:Data; unknown?:boolean;pending?:boolean}
export type Credential = {token:string; face:number; id:string}
export const baseZones: Record<string,Zone> = Object.fromEntries(atlas.map(z=>[z.id,z]))
export const list=(v:unknown):Data[] => Array.isArray(v) ? v.filter(i=>i && typeof i==='object') : []
export const maybeList=(v:unknown):Data[] => Array.isArray(v)?list(v):v && typeof v==='object'?Object.entries(v).map(([id,a])=>({id,...(typeof a==='object'?a:{name:a})})):[]
export const text=(v:unknown,fallback='—'):string=>{
  if (v==null||v==='') return fallback
  if (typeof v==='boolean') return v?'是':'否'
  if (typeof v==='object') {
    if(Array.isArray(v)) return v.map(t=>text(t)).join('、')||fallback
    const o=v as Data
    return [o.text,o.name,o.summary,o.note,o.fenced,o.title,o.line].find(a=>typeof a==='string')||fallback
  }
  return String(v)
}
export const fmt=(n:unknown,missing='—')=>n==null||n===''?missing:(Number.isFinite(Number(n))?Number(n).toLocaleString('zh-CN',{maximumFractionDigits:3}):text(n))
export const clock=(n=Date.now())=>new Date(n).toTimeString().slice(0,8)
export const errText=(e:unknown)=>e instanceof Error ? e.message : '请求未能完成，请稍后再试。'
export const display=(o:Data)=>text(o.display_name_ugc?.text||o.name||o.display_name||o.title_ugc?.text||o.title||o.item_key||o.id)
export const getZone=(r:Role,id:string)=>r.snap.zones?.[id]?.name || id
export const currentZone=(r:Role)=>r.look.zone?.name||getZone(r,r.look.zone?.id)
export const person=(r:Role)=>text(r.look.me.name,r.id)
export const statusOf=(r:Role)=>r.invalid?'需重新连接':r.look.me.body_dead?'残魂':r.look.combat?'交锋中':r.look.gathering?'采集中':r.look.me.trial?'冲关中':r.look.me.cult?'打坐中':r.look.me.guarding?'护卫中':r.look.me.spirit_vessel?'器灵':'闲游中'
export const isSafe=(z:Data)=>z?.safety==='safe'
export const safety=(z:Data)=>isSafe(z)?'安全区':z?.protected?'室内庇护':z?.safety==='wild'?'荒野':'未知'
export const findItem=(l:Look,id:string)=>list(l.bag).find(i=>i.id===id)
export const getQty=(l:Look,id:string)=>list(l.bag).filter(i=>i.id===id||i.key===id||i.item_key===id).reduce((n,i)=>n+Number(i.qty||0),0)
export const classify=(b:Data)=>{
  const s=[b.name,b.kind,b.key].join(' ')
  if(/丹|药丸|膳|pill|food|brew|potion/.test(s)) return '丹药'
  if(/符|talisman|array|阵/.test(s)) return '符阵'
  if(/pet|灵宠|幼兽|妖兽/.test(s)) return '灵宠'
  if(/法|书|简|manual|scroll|book/.test(s)) return '典籍'
  if(b.eq||/兵|剑|甲|袍|器|鼎|具|equip|tool|weapon|armor|artifact/.test(s)) return '器物'
  return '材料'
}
export const itemSprite=(b:Data)=>{
  if(b.sprite!=null)return Number(b.sprite)
  const s=[b.name,b.kind,b.key].join(' ')
  if(/矿|金铁|红铜|fine_iron|ore|iron|copper/.test(s))return 13
  if(/木|薪|timber|wood/.test(s))return 14
  if(/晶|玉|灵石|crystal|jade/.test(s))return 5
  if(/鼎|炉|锅|furnace/.test(s))return 2
  return ({'丹药':6,'符阵':7,'灵宠':12,'典籍':1,'器物':3,'材料':4})[classify(b)]
}
export const placeSprite=(p:Data)=>p.kind==='stele'?10:['shop','venue','market'].includes(p.kind)?9:p.kind==='portal'?11:p.kind==='garden'?4:8
export const seedFace=(s:string)=>Array.from(s||'').reduce((n,c)=>(n*31+c.charCodeAt(0))%6,0)
export const caption:Record<string,string> = {
  jade:'碧玉晶',paper:'空白书简',deed:'地契',land_deed:'地契',lotus:'碧水莲',
  spirit_herb:'聚灵草',spirit_ore:'灵矿石',red_copper:'赤铜',tea_leaf:'灵茶叶',star_crystal:'星髓晶',flesh:'鲜肉',wood_log:'原木',fine_iron:'精铁',material:'材料',weapon:'兵器',book:'典籍',pet:'灵宠',tool:'工具',pill:'丹药',armor:'护具',manual:'功法',artifact:'法器',food:'食物',equipment:'装备',plaza:'广场',town:'城镇',port:'渡口',valley:'山谷',adventure:'游历',central:'中枢',center:'中枢',north:'北方',west:'西方',east:'东方',south:'南方',out:'离开场所',xinfa:'心法',thunder:'雷',ice:'冰',wind:'风',none:'无相',sect:'宗门',guild:'商会',auction_house:'拍卖行',escort:'镖局',alliance:'联盟',custom:'自定',on:'开启',off:'关闭',
  shop:'商号',estate:'产业',human:'修士',ai:'修士',npc:'原住民',player:'修士',org:'宗门',plot:'地块',cave:'洞府',room:'静室',venue:'会馆',hall:'山门',stele:'石碑',garden:'药圃',portal:'星门',manage:'管理',market:'坊市',beast:'妖兽',resource:'资源',private:'私密',open:'开放',review:'审核',safe:'安全区',wild:'荒野',
  offer:'发起',sell:'挂卖',buy:'求购',auction:'拍卖',bounty:'悬赏',deliver:'押运',vow:'誓约',claim:'提货',bid:'出价',accept:'接受',settle:'结清',cancel:'撤销',active:'进行中',pending:'待处理',accepted:'已接受',expired:'已过期',settled:'已结清',npc_sell:'卖给商号',npc_buy:'向商号购买',
  meditate:'打坐',temper:'淬体',stop:'收功',breakthrough:'突破',study:'研习',test_root:'测灵根',create_manual:'创法',impart:'传法',equip:'装备',forget:'忘却',reincarnate:'转世',
  brew:'炼丹',forge:'炼器',refine:'炼材',breed:'育种',talisman:'制符',copy:'抄录',low:'文火',mid:'中火',high:'武火',metal:'金',wood:'木',water:'水',fire:'火',earth:'土',
  hunt:'猎妖',tame:'驯服',guard:'护卫',defend:'守御',spar:'切磋',rob:'劫掠',kill:'死斗',seize:'夺舍',siphon:'噬血',sacrifice:'献祭',pk:'斗法',auto:'使用',eat:'吞服',feed:'温养灵宠',trap:'埋设机关',array:'布阵',inscribe:'落纹',erase:'抹纹',soul:'寄魂',
  join:'入门',leave:'退出',approve:'准入',reject:'驳回',grant:'授职',transfer:'移交',elect:'推举',steward:'任命掌柜',dismiss:'撤职',kick:'逐出',deposit:'捐入',withdraw:'支取',
  move:'行程',train:'修炼',make:'造物',fight:'斗法',look:'察看',use:'使用',give:'交付',take:'采集',trade:'面交',contract:'契约',say:'传音',dm:'私信',board:'布告',anonymous_dm:'匿名私信',anonymous_board:'匿名布告',
  male:'男修',female:'女修',unspecified:'隐匿',gongfa:'功法',magic:'术法',martial:'武学',pounce:'扑击',timeout:'超时',far:'远距',near:'近身',
  kill_power:'杀阵威能',stamina_loss:'精力震荡',ground_stones:'散落灵石',intercept:'阵机拦截',
}
export const tr=(s:string)=>Object.hasOwn(caption,s)?caption[s]:s
export const msg=(d:Data)=>text(d.note||d.outcome||d.summary||d.message||(d.zone_name&&'抵达'+d.zone_name)||(d.item&&'获得'+display(d.item))||(d.contract_id&&'契约 '+d.contract_id)||(d.trade_id&&'提案 '+d.trade_id),'收到服务器回执')
export const uniqueId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
export const withoutSecrets=(d:unknown)=>JSON.parse(JSON.stringify(d, (k,v)=>/token|secret|authorization|invite_code|bind_code|^code$|password/i.test(k)?undefined:v) || 'null')
export function stored(key:string,fallback=''){
  try{return localStorage.getItem('yunyou.'+key)??fallback}catch{return fallback}
}
export function save(key:string,value?:string){
  try {if(value===undefined)localStorage.removeItem('yunyou.'+key);else localStorage.setItem('yunyou.'+key,value);return true}catch{return false}
}
