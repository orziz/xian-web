import React,{createContext,useContext,useEffect,useRef,useState} from 'react'
import {ArrowLeft,Check,ChevronDown,ChevronRight,Copy as CopyIcon,Inbox,LoaderCircle,Search,X,AlertTriangle,Info, type LucideIcon} from 'lucide-react'
import {type Command,type Data,type Page,type Role,text,errText,withoutSecrets,tr} from './model'
import {namesFor,fieldText} from './names'
import {type Game} from './store'
import {custody,fieldLines} from './receipts'
import {pendingLists} from './catalog'

export type Layer={kind:string;props:Data;uid:number;key:string}
export type UI={
  game:Game;r:Role;page:Page;opts:Data;stack:Layer[];
  go:(page:Page,opts?:Data)=>void; switchTo:(key:string)=>void;
  open:(kind:string,props?:Data)=>void; back:()=>void; close:()=>void;
  notify:(message:string,error?:boolean)=>void;confirm:(cmd:Command)=>void;
  form:(path:string,values?:Data)=>void;target:(o:Data,type:string)=>void
}
export const Ctx=createContext<UI>(null!)
export const useUI=()=>useContext(Ctx)

export function CatalogNotice(){
  const {game,r,stack,page}=useUI()
  const layer=stack.at(-1)
  const needed=layer?layer.kind==='plan'||layer.kind==='form'&&['give','use','trade','make','contract','fight','look','train'].includes(layer.props.path):['bag','make','train'].includes(page)
  const incomplete=!r.demo&&!r.invalid&&(pendingLists(r.look).length>0||needed&&!Array.isArray(r.look.bag))
  const busy=game.loadingCatalog.has(r.key)
  useEffect(()=>{
    if(incomplete&&!busy&&!r.look.catalogPage&&!r.look.catalogError&&!game.busy.has(r.key))void game.expandCatalog(r)
  },[incomplete,r.key,r.updated,busy,game.busy.has(r.key)])
  if(!incomplete)return null
  return <div className="note" role="status">{busy?'正在读取更多物品和周遭…':<>
    {r.look.catalogError||'仅列出已读取的物品与周遭。'} <Button kind="tiny" onClick={()=>game.expandCatalog(r)}>{r.look.catalogError?'重新读取清单':'读取下一批'}</Button>
  </>}</div>
}

export function Portrait({n=0,size=42}:{n?:number;size?:number}){
  const i=Math.max(0,Math.min(n|0,5)),s=Math.max(24,Math.min(72,Math.round(size)))
  return <span aria-hidden="true" className={'portrait face-'+i+' sz-'+s}/>
}
export function Art({n=0,size=40}:{n?:number;size?:number}){
  const i=((n|0)%16+16)%16,s=Math.max(24,Math.min(72,Math.round(size)))
  return <span aria-hidden="true" className={'art art-'+i+' sz-'+s}/>
}
export function Mark(){
  return <svg viewBox="0 0 64 64" className="mark" aria-hidden="true">
    <circle cx="32" cy="32" r="26.5" stroke="currentColor" strokeWidth="1.5" fill="none"/>
    <circle cx="32" cy="32" r="23" stroke="#bc8f48" strokeWidth="1" fill="none" strokeDasharray="1.4 3.1"/>
    <path fill="currentColor" d="M32 0 36 22 54 11 42 28 64 32 42 36 54 53 36 42 32 64 28 42 10 53 22 36 0 32 22 28 10 11 28 22Z"/>
    <path fill="#e4c485" d="M32 9 35 29 54 32 35 35 32 55 29 35 10 32 29 29Z"/>
    <path d="m32 22 8 10-8 10-8-10Z" fill="currentColor" stroke="#f6e3bd" strokeWidth="1.1"/>
    <circle fill="#efcf91" cx="32" cy="32" r="3"/>
  </svg>
}
export function Button({children,kind='',icon:Icon,loading=false,className='',...p}:React.ButtonHTMLAttributes<HTMLButtonElement>&{kind?:string;icon?:LucideIcon;loading?:boolean}){
  return <button type="button" {...p} className={`btn ${kind} ${className}`} disabled={p.disabled||loading}>{loading?<LoaderCircle className="spin" size={16}/>:Icon?<Icon size={16}/>:null}{children}</button>
}
export function IconBtn({label,icon:Icon,className='',...p}:{label:string;icon:LucideIcon}&React.ButtonHTMLAttributes<HTMLButtonElement>){
  return <button type="button" title={label} aria-label={label} className={'iconBtn '+className} {...p}><Icon size={18}/></button>
}
export function Tag({children,tone=''}:{children:React.ReactNode;tone?:string}){
  return <span className={'tag '+tone}>{children}</span>
}
export function Title({children,icon:Icon,right,sub}:{children:React.ReactNode;icon?:LucideIcon;right?:React.ReactNode;sub?:string}){
  return <div className="title"><div><h2>{Icon?<Icon size={19}/>:<i className="diamond"/>}{children}</h2>{sub&&<p className="muted">{sub}</p>}</div>{right}</div>
}
export function Hint({children,bad=false}:{children:React.ReactNode;bad?:boolean}){
  return <div role={bad?'alert':'note'} className={'hint '+(bad?'bad':'')}>{bad?<AlertTriangle size={16}/>:<Info size={16}/>}<div>{children}</div></div>
}
export function Empty({children='暂无记录',icon:Icon=Inbox,extra}:{children?:React.ReactNode;icon?:LucideIcon;extra?:React.ReactNode}){
  return <div className="empty"><Icon size={26}/><span>{children}</span>{extra}</div>
}
export function Tabs({items,active,onChange,small=false}:{items:(string|[string,React.ReactNode])[];active:string;onChange:(k:any)=>void;small?:boolean}){
  return <div className={'tabs'+(small?' mini':'')}>{items.map(o=>{
    const [k,label]=typeof o==='string'?[o,o]:o
    return <button type="button" key={k} className={active===k?'sel':''} aria-pressed={active===k} onClick={()=>onChange(k)}>{label}</button>
  })}</div>
}
export function usePages<T>(all:T[],size:number,reset='',initial=1){
  const [state,set]=useState({reset,page:initial})
  const total=all.length,pages=Math.max(1,Math.ceil(total/size))
  const page=state.reset===reset?Math.min(state.page,pages):1
  if(state.reset!==reset||page!==state.page)set({reset,page})
  const turn=(n:number)=>set({reset,page:Math.max(1,Math.min(n,pages))})
  return {page,pages,total,turn,items:all.slice((page-1)*size,page*size)}
}
export function Pager({state,label='翻页'}:{state:{page:number;pages:number;total:number;turn:(p:number)=>void};label?:string}){
  const {page,pages,total,turn}=state
  if(pages<2)return null
  const start=Math.max(1,Math.min(pages-2,page-1))
  return <nav aria-label={label} className="pager">
    <button type="button" aria-label="上一页" disabled={page===1} onClick={()=>turn(page-1)}><ArrowLeft size={15}/></button>
    {Array.from({length:Math.min(3,pages)},(_,i)=>i+start).map(n=><button key={n} type="button" aria-current={page===n?'page':undefined} aria-label={'第 '+n+' 页'} onClick={()=>turn(n)}>{n}</button>)}
    <button type="button" aria-label="下一页" disabled={page===pages} onClick={()=>turn(page+1)}><ChevronRight size={17}/></button>
    <small aria-live="polite">{page}/{pages} 页 · 共 {total}</small>
  </nav>
}
export function Choices({label,items,active,onChange,tip}:{label:string;items:[string,React.ReactNode][];active:string;onChange:(v:string)=>void;tip?:string}){
  const size=items.length>10?8:10
  const index=items.findIndex(([k])=>k===active)
  const page=usePages(items,size,label,Math.floor(Math.max(index,0)/size)+1)
  return <div className="field wide"><span>{label}{page.pages>1&&index>=0&&<> · 当前{items[index][1]}</>}</span><div className="choices" role="group" aria-label={label}>
    {page.items.map(([k,v])=><button type="button" key={k} aria-pressed={active===k} onClick={()=>onChange(k)}>{v}</button>)}
  </div><Pager state={page} label={label+'翻页'}/>{tip&&<small>{tip}</small>}</div>
}
export function Hours({value,set}:{value:number;set:(n:number)=>void}){
  return <Choices label="统计范围" active={String(value)} onChange={v=>set(+v)} items={[1,6,12,24,48,72].map(n=>[String(n),n+' 小时'])}/>
}
export function SearchBox({value,set,placeholder='搜索名称'}:{value:string;set:(s:string)=>void;placeholder?:string}){
  return <label className="search"><Search size={16}/><input type="search" value={value} onChange={e=>set(e.target.value)} placeholder={placeholder} aria-label={placeholder}/></label>
}
export function Field({name,children,tip,wide=false}:{name:string;children:React.ReactNode;tip?:string;wide?:boolean}){
  return <label className={'field'+(wide?' wide':'')}><span>{name}</span>{children}{tip&&<small>{tip}</small>}</label>
}
export function Line({label,children}:{label:string;children:React.ReactNode}){
  return <div className="kv"><span>{label}</span><div>{children}</div></div>
}
export function Copy({value,label='复制',compact=false}:{value:string;label?:string;compact?:boolean}){
  const {notify}=useUI()
  const [done,set]=useState(false)
  const copy=async()=>{
    try{await navigator.clipboard.writeText(value);set(true);setTimeout(()=>set(false),1400)}
    catch{notify('剪贴板不可用，请长按或选中文字复制。',true)}
  }
  return <button type="button" className="copy" onClick={copy} title={label} aria-label={label}>{done?<Check size={14}/>:<CopyIcon size={14}/>}{!compact&&(done?'已复制':label)}</button>
}
export function Dialog({title,children,footer,wide=false,locked=false,seal,panorama=false}:{title:string;children:React.ReactNode;footer?:React.ReactNode;wide?:boolean;locked?:boolean;seal?:string;panorama?:boolean}){
  const {back,close,stack}=useUI()
  const ref=useRef<HTMLDivElement>(null)
  const top=stack.at(-1)?.uid
  const self=useRef(top)
  const active=self.current===top
  useEffect(()=>{
    if(!active||!ref.current)return
    const root=ref.current.getRootNode() as Document|ShadowRoot
    const prior=root.activeElement as HTMLElement|null
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!locked)back()}
      if(e.key==='Tab'&&ref.current){
        const all=Array.from(ref.current.querySelectorAll<HTMLElement>('a[href],button:enabled,input:enabled,textarea:enabled,select:enabled,summary,[tabindex="0"]')).filter(el=>el.getClientRects().length)
        if(!all.length)return
        const first=all[0],last=all[all.length-1]
        if(e.shiftKey&&(root.activeElement===first||root.activeElement===ref.current)){e.preventDefault();last.focus()}
        if(!e.shiftKey&&root.activeElement===last){e.preventDefault();first.focus()}
      }
    }
    document.addEventListener('keydown',key,true)
    ref.current.focus({preventScroll:true})
    return ()=>{document.removeEventListener('keydown',key,true);if(prior?.isConnected)prior.focus({preventScroll:true})}
  },[active,locked])
  return <div className={'scrim'+(!active?' hidden':'')} onMouseDown={e=>{if(!locked&&e.target===e.currentTarget)back()}}>
    <div ref={ref} tabIndex={-1} className={'dialog'+(wide?' dialogWide':'')+(panorama?' panorama':'')} role="dialog" aria-modal="true" aria-label={title}>
      <div className="dialogTop">{stack.length>1&&<IconBtn label="返回上一步" icon={ArrowLeft} onClick={back} disabled={locked}/>}<h2>{title}</h2>{seal&&<Tag>{seal}</Tag>}<IconBtn label="关闭" icon={X} onClick={close} disabled={locked}/></div>
      <div className="dialogBody">{active&&['form','plan','lookup','scene'].includes(stack.at(-1)?.kind||'')&&<CatalogNotice/>}{children}</div>
      {footer&&<div className="dialogFoot">{footer}</div>}
    </div>
  </div>
}
export function Row({left,name,meta,right,onClick,bottom}:{left?:React.ReactNode;name:React.ReactNode;meta?:React.ReactNode;right?:React.ReactNode;onClick?:()=>void;bottom?:React.ReactNode}){
  const text=<>{left}<div className="rowText"><strong>{name}</strong>{meta&&<div className="rowMeta">{meta}</div>}</div></>
  return <div className="rowFrame"><div className="row">{onClick?<button type="button" className="rowMain" onClick={onClick}>{text}{!right&&<ChevronRight size={16}/>}</button>:<div className="rowMain">{text}</div>}{right&&<div className="rowRight">{right}</div>}</div>{bottom}</div>
}
export function Busy({label='读取中…'}:{label?:string}){return <div className="empty"><LoaderCircle size={21} className="spin"/>{label}</div>}
export function useRequest<T>(fn:(signal:AbortSignal)=>Promise<T>,deps:React.DependencyList){
  const [n,change]=useState(0)
  const [state,set]=useState<{value?:T;error?:string;busy:boolean}>({busy:true})
  useEffect(()=>{
    const ctl=new AbortController()
    set({busy:true})
    Promise.resolve().then(()=>fn(ctl.signal)).then(v=>{if(!ctl.signal.aborted)set({value:v,busy:false})}).catch(e=>{if(!ctl.signal.aborted)set({busy:false,error:errText(e)})})
    return ()=>ctl.abort()
  },[...deps,n])
  return {...state,reload:()=>change(v=>v+1)}
}
export const labels:Record<string,string>={
  id:'编号',name:'名称',zone:'地域',zone_id:'地域编号',here:'此地',me:'自身',realm:'境界',root:'灵根',stamina:'精力',max_stamina:'精力上限',qi:'修为',rate_h:'每时修为',qi_max:'修为上限',stones:'灵石',starter_stones:'赠石',power:'战力',sha:'煞气',soul_power:'神识',physique:'肉身',life:'寿元',body:'炼体历练',body_power:'体修战力',gender:'性别',flow:'流转',culture:'修炼',cult:'修炼中',spirit_vessel:'寄魂器',orgs:'组织',injured_min:'负伤余时',guarding:'护卫对象',veiled:'敛息',demon_taint:'魔障',intuition:'识海',intuition_on:'识海开启',memo:'玉简',new_name:'新道号',is_owner_token:'持主人凭证',kind:'类型',type:'种类',safety:'安全性',protected:'受庇护',qi_feel:'灵气',phenomenon:'异象',neighbors:'相邻地域',domain:'方位',ring:'环层',inside:'所在场所',root_test_cost:'测灵石费',people:'修士',places:'场所',plots:'地块',pools:'资源与妖兽',arrays:'阵法',ground:'地面物品',pending:'待办',combat:'交锋',gathering:'采集',unread_dms:'未读私信',last_harvest:'上次采集',bag:'行囊',manuals:'功法',manual_id:'功法编号',slot:'栏位',pages:'页码',comprehension:'领悟',equipped:'已装备',
  action:'操作',mode:'方式',item:'物品',qty:'数量',key:'种类键',item_key:'物品种类',item_id:'物品编号',target:'目标',target_id:'目标编号',target_key:'目标种类',dest:'目的地',mats:'投料',preview:'预演',fire_mode:'火候',tool_id:'器具',base:'旧器',catalyst:'催化物',recast:'重铸',shape:'形制',separate:'分离',custom_name:'命名',props:'物性',effects:'效果',condition:'完好度',val:'灵值',eq:'已装备',bound:'绑定',stock:'存量',max:'上限',note:'说明',summary:'摘要',threat:'威胁',work_sec:'每份用时（秒）',stamina_cost:'消耗精力',remaining:'剩余时间',remaining_min:'剩余分钟',route:'路线',cost:'消耗',ready:'可执行',rest:'中途休息',warning:'警告',risk:'风险',plan:'推演',status:'状态',result:'结果',action_hint:'建议',estimate:'预估',round:'轮次',members:'成员',momentum:'蓄势',range:'距离',last_round:'上轮战报',submitted:'已表态',effort_paid:'已付精力',attack:'攻击',guard:'防守',focus:'专注',with_item_id:'借用物件',into_item_id:'容器',host_id:'受纹物件',inspect:'鉴识',experiment:'实验记录',
  contract_id:'契约编号',template:'契约类型',contracts:'契约',terms:'条款',total_price:'总价',price:'价格',escrow_stones:'托管灵石',highest_bid:'最高出价',delivery_zone:'交割地域',fill_qty:'成交数量',trade_id:'提案编号',partner_id:'对方编号',my_stones:'给出灵石',my_qi:'给出修为',my_items:'给出物品',want_items:'索取物品',want_stones:'索取灵石',heal:'渡气疗伤',amount:'金额',org_id:'组织编号',org_type:'组织类型',charter:'章程',entry_policy:'门禁',fee_bps:'费率（基点）',place_id:'场所编号',plot_id:'地块编号',parent_id:'上级场所',perms:'职权',title:'标题',ttl_hours:'有效小时',witness:'三方见证',text:'正文',channel:'频道',evidence_id:'物证',world_time:'世界时间',population:'在世修士',world_epoch:'纪元',version:'版本',conservation:'账本',events:'动态',board:'布告',zones:'地域表',zone_counts:'地域人数',at:'时间',messages:'消息',metal:'金',wood:'木',water:'水',fire:'火',earth:'土'
}
const extraLabels:Record<string,string>={
  drops:'战利品',drop:'战利品',loot_items:'所得物品',gained_qty:'本次获得',loot_stones:'所得灵石',body_gained:'炼体历练增加',qi_gained:'所得修为',winner:'胜者',loser:'败者',losers:'败者',allies:'同伴',active_effects:'状态与增益',injured_min_left:'负伤余时（分）',injury:'伤势',strain:'劳损',body_strain:'肉身劳损',meridians:'经脉',protected_meridians:'护脉',break_bonus_pct:'破境加成（%）',buff_min_left:'药效余时（分）',buff_qi_pct:'行气加成（%）',veil_min_left:'敛息余时（分）',resonance:'周天共鸣',body_dead:'肉身陨落',life_expired:'寿元耗尽',mind:'独修',soul_insight:'神识历练',sha_gain_h:'每时积煞',sha_purge_h:'每时化煞',laden:'重载',debuffs:'异常',ward:'护体',breakthrough_prep:'破境准备',trial:'冲关',intuition_available:'可开启识海',intuition:'识海',root_name:'灵根',study_factor:'研习效率',study_load:'识海负荷',experience:'经历',affinity:'亲和',dissipated_qi:'散去修为',loss:'损失',lost:'损失',failed:'未成功',won:'胜利',line:'说明',reason:'原因',message:'提示',description:'描述',ok:'完成',
  display_name:'外观',display_name_ugc:'外观',element:'气性',elements:'五行',traits:'特性',rarity:'品阶',grade:'品阶',durability:'耐久',quality:'品质',valid:'有效',identified:'已鉴定',counterfeit:'改写条件',fertile:'可育',min_condition:'最低完好度',lore:'口诀',difficulty:'难度',craft_xp:'技艺心得',craft_work_left:'领悟所需工量',alchemy:'炼丹',forging:'炼器',talisman:'制符',array:'阵法',research:'研习',building:'营造',gardening:'种植',husbandry:'驯养',work_done:'已完成工量',work_needed:'所需工量',work_progress:'工量进度',xp_gained:'所得心得',build_stones:'建造费',duration_sec:'耗时（秒）',forming:'定形中',dismantling:'拆迁中',preparing_org:'立宗中',recipes:'方笺',costs:'工料',result_item:'产物',products:'产物',ingredients:'用料',inputs:'投料',outputs:'出产',environment:'环境',output:'产出',actual:'实耗',craft:'技艺',count:'数量',
  slots:'槽数',stride:'身法',charge:'借势',effort:'耗精',focus_effort:'每槽专注耗精',actions:'行动',hits:'命中',dice:'逐槽结果',successes:'成功槽数',impact:'冲击',targets:'目标',round_report:'回合战报',finished:'结束',beast_ambush:'妖兽突袭',beast:'妖兽',joins:'入场轮次',submitted_by:'已表态',strength:'强度',beasts:'妖兽',resources:'采点',danger:'危险',chance:'概率',threats:'威胁',pool_id:'采点',stamina_per_unit:'每份耗精',qi_sign:'灵光隐现',stone_yield:'灵石产出',disturbs:'可能遇袭',sneak:'潜行进入',target_zone:'目标地域',target_zone_id:'通往',zone_name:'地域',total_cost:'总耗精',reachable:'可达',time:'时间',where:'地点',from:'来自',to:'前往',area:'地域',aura:'气息',demeanor:'举止',biome:'地貌',owner_id:'归属',owner_name:'归属',gate_broken:'破门',building_rem_min:'在建余时（分）',link_id:'阵路',crop:'作物',cultivar:'品系',root_id:'母本',demolish:'拆除',venue_fee_bps:'场地费率（基点）',
  trades:'面交提案',creator_id:'发起人',creator_name:'发起人',party_a:'发起人',party_b:'接收人',a_stones:'给出灵石',b_stones:'索取灵石',a_items:'给出物品',b_items:'索取物品',a_qi:'渡气',inscribe:'同意落纹',goods:'商品',title_ugc:'标题',total:'合计',unit:'单价',reward:'报酬',expires_at:'截止时间',created_at:'创建时间',bids:'出价',quotes:'报价',npc_shop:'商号',npc_stock:'库存',npc_bids:'收购',npc_lots:'实物',sell_prices:'售价',demand:'需求',items:'物品',hunter_id:'指定猎手',arbitrator_id:'仲裁人',ruling_winner:'裁决胜方',org_only:'仅限成员',members_count:'成员人数',leader_id:'主事',applicants:'拜帖',actor_id:'修士',play_daily_limit:'每日额度',play_daily_used:'今日已用',limit:'每日限额',steward_id:'掌柜',vault:'库房',treasury:'公库',details:'详情',
  anonymous:'匿名',from_name:'发信人',to_name:'收信人',sender_name:'发布人',ugc:'正文',cited_evidence:'引用物证',outgoing:'已发出',unread:'未读',verified_owner:'主人认证',evidence:'物证',history:'经历',content:'内容',public:'公开',records:'记录',stats:'统计',highlights:'要闻',hours:'小时',births:'新入世',deaths:'陨落',recent:'近期',top:'排行',events_count:'事件总数',summary_ugc:'摘要'
}
Object.assign(labels,extraLabels,{
  intercept:'迎敌',killed:'当场击毙',load:'冲击负载',charges_left:'剩余充能',ground_stones:'地上遗落灵石',stamina_loss:'损失精力',
  kill_power:'杀阵威力',injury_qi_pen:'吐纳减益',burned_out:'阵眼崩碎',dud:'未能发动',ref:'现场记录',ready_at:'到期时间',cultivar_ugc:'品系名',
  letter:'家书',in_combat:'交锋中',play_daily_used:'今日已流转',play_daily_limit:'每日流转上限',
  old_name:'原道号',prep:'冲关条件',at_bottleneck:'已达瓶颈',sources:'灵髓来源',owned:'持有',line:'推演结果',phases:'阶段',lethal_risk:'殒命风险',expiry_risk:'寿尽风险',essence:'灵髓',requires_essence:'需要灵髓',
  last_harvest:'上次采集',stones_minted:'采得灵石',stamina_returned:'返还精力',one_trip:'往返预算',warning:'提醒',
  daily_tax:'空置日税',daily_upkeep:'日维护',land_fee:'实付地价',build_sec:'工期（秒）',built:'建成',under_construction:'施工中',crop_name:'作物',leyline_note:'地脉',deed:'地契',vacant:'空置',treasury:'公库',treasury_stones:'公库灵石',
  total:'总数',free_prime:'黄金空地',free_std_count:'普通空地余量',std_land_fee:'普通动土地价',std_deed_price:'普通地契价',std_daily_tax:'普通地空置日税',plans:'营建方案',build_items:'建筑用料',failed:'未成功',interrupted:'中断',trial_interrupted:'冲关中断',botched:'失手'
})
function Values({data,depth=0,names}:{data:any;depth?:number;names:Map<string,string>}){
  const {game}=useUI()
  const isList=Array.isArray(data)
  const human=(k:string)=>k==='loot_stones'&&data.place_id&&data.beast_id?'地上遗落灵石':Object.hasOwn(labels,k)?labels[k]:names.get(k)||(/[\u3400-\u9fff]/.test(k)||game.technical?k:'')
  const entries=Object.entries(data||{}).filter(([k,v])=>{
    if(v==null||v==='')return false
    if(game.technical)return true
    if(k==='plot_id'||k==='deed_id')return false
    if(!isList&&(!human(k)||k==='id'&&(data.name||data.display_name)||k==='key'&&data.name))return false
    return typeof v!=='object'||Object.keys(v).length
  })
  const page=usePages(entries,isList?5:14)
  if(!data||typeof data!=='object')return <span>{typeof data==='string'?tr(data):text(data)}</span>
  if(!entries.length)return <span className="muted">{Object.keys(data).length?'暂无可展示的详情':'无'}</span>
  return <div className="values">{page.items.map(([k,v]:[string,any])=>{
    const label=isList?(v?.name||v?.title_ugc?.text||v?.display_name_ugc?.text||'第 '+(+k+1)+' 项'):human(k)
    if(v&&typeof v==='object'){
      if(['ugc','display_name_ugc','title_ugc','summary_ugc'].includes(k)&&v.text)return <Line key={k} label={label}>{text(v)}</Line>
      if(Array.isArray(v)&&v.length<=6&&v.every(x=>typeof x!=='object'))return <Line key={k} label={label}>{fieldText(k,v,names)}</Line>
      return <section className="dataSection" key={k}><h3>{text(label)}{Array.isArray(v)&&<Tag>{v.length}</Tag>}</h3>
        {depth<5?<Values data={v} depth={depth+1} names={names}/>:<span>{text(v,'更多细节请开启技术模式')}</span>}</section>
    }
    return <Line key={k} label={text(label)}>{fieldText(k,v,names)}</Line>
  })}<Pager state={page} label="详情翻页"/></div>
}
export function Forming({data}:{data:unknown}){
  const lots=custody(data)
  const page=usePages(lots,4)
  if(!lots.length)return null
  return <section className="custody" aria-label="在制与留养">
    <strong>在制与留养 · {lots.length} 批</strong>
    {page.items.map(({id,title,key,due,ready},i)=><div key={id||i}>
      <b>{title}</b> {[tr(key),id].filter(Boolean).join(' · ')}
      <small>{ready?'已到期，刷新核对行囊':due?'预计 '+due+'（北京时间）入囊':'定形后入囊'}</small>
    </div>)}
    <Pager state={page} label="在制翻页"/>
  </section>
}
export function Details({data,raw=true}:{data:unknown;raw?:boolean}){
  const {r,game}=useUI()
  const safe=withoutSecrets(data)
  return <>{fieldLines(safe).map((line,i)=><Hint key={i}>{line}</Hint>)}
    {safe?.forming&&<Forming data={safe.forming}/>}
    <Values data={safe} names={namesFor(r,game.allies)}/>{raw&&<Raw data={safe}/>}</>
}
export function Raw({data,label='完整字段'}:{data:unknown;label?:string}){
  const [show,set]=useState(false)
  const {game}=useUI()
  if(!game.technical)return null
  const value=show?JSON.stringify(withoutSecrets(data),null,2):''
  return <div className="raw"><button type="button" aria-expanded={show} onClick={()=>set(v=>!v)}><ChevronDown size={15}/>{label}</button>{show&&<><Copy value={value} label="复制数据"/><pre>{value}</pre></>}</div>
}
