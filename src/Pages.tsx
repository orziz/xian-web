import {useEffect,useRef,useState} from 'react'
import {ArrowDownUp,ArrowRight,Backpack,BookOpen,CheckCheck,ChevronRight,Compass,Eye,Feather,Flame,FlaskConical,Flower2,HandCoins,House,Landmark,Mail,MessageCircle,MessagesSquare,NotebookPen,Package,Plus,RefreshCw,ScrollText,Search,Send,Shield,ShoppingBasket,Store,Swords,Users,Wind} from 'lucide-react'
import {type Data,display,errText,fmt,getZone,itemSprite,classify,list,maybeList,person,placeSprite,text,tr,seedFace} from './model'
import {Art,Button,Busy,Copy,Details,Forming,Dialog,Empty,Field,Hint,IconBtn,Line,Portrait,Raw,Row,SearchBox,Tabs,Tag,Title,Pager,usePages,useRequest,useUI} from './ui'
import {describe,namesFor} from './names'
import {Picker} from './Forms'
import {Tasks} from './Home'
import {translate} from './commands'
import {shopGoods,rememberLabel,contractOption,distinguish,proposals} from './options'
import {Estate} from './EstateDesk'
import {Letters} from './Letters'

export function Bag(){
  const {r,form,open,go,target}=useUI()
  const {opts}=useUI()
  const [tab,choose]=useState(opts.tab||'全部'),[q,set]=useState(''),[sort,change]=useState(false)
  const bag=distinguish(list(r.look.bag))
  const visible=bag.filter(b=>(display(b)+b.name+b.id+(b.key||'')).toLowerCase().includes(q.trim().toLowerCase())&&(tab==='全部'||tab==='装备中'&&b.eq||tab===classify(b)))
  if(sort)visible.sort((a,b)=>b.qty-a.qty)
  const page=usePages(visible,12,tab+q+sort)
  return <div className="sectionStack"><section className="card pad">
    <Title icon={Package} right={<Button kind="tiny" icon={FlaskConical} onClick={()=>go('make')}>去造物</Button>}>随身行囊 <small>{bag.length} 批</small></Title>
    <Forming data={r.look.forming}/>
    <div className="bagSearch"><SearchBox value={q} set={set} placeholder="搜索物品名称或品种"/><Button kind="tiny" icon={ArrowDownUp} onClick={()=>change(!sort)}>{sort?'数量优先':'默认顺序'}</Button></div>
    <Tabs active={tab} onChange={choose} items={['全部','装备中','材料','丹药','器物','符阵','典籍','灵宠']}/>
    <div className="bagGrid">{page.items.map(b=><button key={b.id} className={'itemCell'+(b.eq?' equipped':'')} onClick={()=>target(b,'item')} title={b.selectionLabel}>
      {b.eq?<em>装备</em>:b.bound?<em>绑定</em>:null}<Art n={itemSprite(b)} size={57}/><strong>{b.selectionLabel}</strong><small>× {fmt(b.qty)}{b.condition!=null?' · '+b.condition+'%':''}</small>
    </button>)}</div>
    <Pager state={page} label="行囊翻页"/>
    {!visible.length&&<Empty>{bag.length?'没有匹配的物品':'行囊暂无可见物品'}</Empty>}
    <div className="buttonRow"><Button onClick={()=>form('use')}>使用物品</Button><Button onClick={()=>form('give')}>交付</Button><Button onClick={()=>open('lookup',{id:r.id})}>查看自身</Button></div>
  </section>
  <section className="card pad"><Title icon={HandCoins}>灵石</Title>
    <div className="numbers">{[['合计',r.look.me.stones],['流通',Math.max(0,r.look.me.stones-(r.look.me.starter_stones||0))],['赠石',r.look.me.starter_stones||0]].map(([k,v])=><div key={k}><span>{k}</span><b>{fmt(v)}</b></div>)}</div>
  </section></div>
}
const qualityName:Record<string,string>={normal:'普通',common:'普通',fine:'优良',good:'良品',poor:'粗制',rare:'珍稀',epic:'史诗',legendary:'传说',perfect:'完美',excellent:'上品'}
function Appraisal({item}:{item:Data}){
  const {r,game}=useUI()
  const {value,error,busy,reload}=useRequest(signal=>game.read(r.key,'look',{target:item.id},signal),[r.key,item.id])
  const v={...item,...(value?.item||value||{})}
  const a=v.authenticity
  const fake=a===false||a==='fake'||a==='counterfeit'
  const label=fake?'赝品':a===true||a==='genuine'||a==='authentic'?'真品':v.inspected?'真伪未显':'未鉴'
  const props=v.meta?.props||v.props||{}
  const colors:Record<string,string>={metal:'#bc9650',wood:'#468c75',water:'#4a87a2',fire:'#c76746',earth:'#9e7852'}
  const values=Object.keys(colors).map(key=>props[key]??props[tr(key)])
  const max=Math.max(1,...values.map(v=>Math.abs(Number(v))||0))
  return <>
    <div className="buttonRow"><Tag>{classify(v)}</Tag><Tag tone="gold">{qualityName[v.quality]||'品阶未显'}</Tag><Tag tone={fake?'red':''}>{label}</Tag>{!!v.eq&&<Tag>已装备</Tag>}{!!v.bound&&<Tag>绑定</Tag>}{v.element&&<Tag>{tr(v.element)}</Tag>}</div>
    <div className="itemStats">{[['灵值',v.meta?.val??v.val],['战力',v.meta?.power??v.power],['完好度',v.condition]].map(([k,x])=><div key={k}><small>{k}</small><strong>{fmt(x)}{k==='完好度'&&x!=null?'%':''}</strong></div>)}</div>
    {values.some(v=>v!=null)?<div className="properties">{Object.keys(colors).map((key,i)=>
      <div key={key}><span>{tr(key)}</span><progress className={'propBar prop-'+key} max={100} value={Math.min(100,Math.max(0,Math.abs(Number(values[i])||0)*100/max))} aria-label={tr(key)}/><strong>{fmt(values[i])}</strong></div>)}</div>:<p className="note">{busy?'正在查看物性…':'尚无可见的五行物性。可通过探查鉴识进一步了解。'}</p>}
    {error&&<Hint bad>{error} <button type="button" className="textBtn" onClick={reload}>重试</button></Hint>}
    {v.meta?.effects&&<Details raw={false} data={{effects:v.meta.effects}}/>}
    <Raw data={value} label="物件资料"/>
  </>
}
export function ObjectInfo({o,type}:{o:Data;type:string}){
  const {r,form,go,open,confirm,game}=useUI(),id=o.id
  const isPerson=type==='person',isPlace=type==='place',isItem=type==='item'
  const action=(label:string,fn:()=>void,primary=false)=><Button key={label} kind={primary?'primary':''} onClick={fn}>{label}</Button>
  const fight=(mode:string)=>action(translate(mode),()=>form('fight',{mode,target_id:id}))
  const inspect=action('探查鉴识',()=>form('look',{target:id}))
  return <Dialog title={display(o)} wide>
    <div className="author">{isPerson?<Portrait n={o.face??seedFace(id)} size={54}/>:<Art n={isPlace?placeSprite(o):type==='beast'?12:itemSprite(o)} size={60}/>}
      <div><strong>{isItem?display(o):o.kind?tr(o.kind):type==='pool'?'采集点':type==='beast'?'妖兽':o.objectType} {o.qty!=null?' ×'+o.qty:''}</strong>{game.technical&&<small className="selectable">{id}</small>}</div><Copy value={id} label="复制编号"/></div>
    {isItem&&<Appraisal item={o}/>}
    {o.note&&<p>{text(o.note)}</p>}
    <div className="buttonRow">
      <Button icon={Eye} onClick={()=>open('lookup',{id})}>查看详情</Button>
      {isItem&&(o.kind==='deed'||o.key==='land_deed')&&<>
        {action('地块分布图',()=>go('org',{plot:o.deed?.plot_id}),true)}
        {action('交付',()=>form('give',{item_id:id}))}{action('挂卖',()=>form('contract',{action:'offer',template:'sell',item_id:id}))}
      </>}
      {isItem&&o.kind!=='deed'&&o.key!=='land_deed'&&<>
        {action(o.eq?'卸下':'使用',()=>form('use',{item_id:id,mode:'auto'}),true)}
        {!o.eq&&action('装备',()=>form('use',{item_id:id,mode:'equip'}))}
        {action('投入造物',()=>go('make',{mats:{[id]:1}}))}
        {action('交付',()=>form('give',{item_id:id}))}
        {action('挂卖',()=>form('contract',{action:'offer',template:'sell',item_id:id}))}
      </>}
      {isPerson&&<>
        {o.kind==='shop'&&action('商号买卖',()=>open('shop',{o}),true)}
        {action('私信',()=>go('chat',{channel:'dm',to:o.steward_id||id,toName:o.steward_id?o.steward_name:o.name}))}
        {action('面交',()=>form('trade',{action:'offer',partner_id:id}))}
        {action('交付',()=>form('give',{target_id:id}))}
        {fight('guard')}{fight('spar')}{action('其他斗法',()=>form('fight',{target_id:id}))}
      </>}
      {isPlace&&<>
        {o.kind!=='stele'&&action('进入',()=>confirm({path:'move',title:'进入'+display(o),body:{dest:id}}),true)}
        {action('管理',()=>form('build',{kind:'manage',name:id}))}
        {action('存入',()=>form('give',{target_id:id}))}
        {action('提取',()=>form('take',{target_id:id}))}
        {fight('guard')}
        {o.kind==='stele'&&action('誊写',()=>form('make',{mode:'copy',route:id}))}
      </>}
      {type==='pool'&&<>{action('采集',()=>form('take',{target_id:id}),true)}{fight('spar')}</>}
      {type==='beast'&&<>{action('妖兽图鉴',()=>open('bestiary',{id,zone:r.look.zone.id}))}{action('推演风险',()=>open('plan',{plan:'fight',target:id}),true)}{fight('hunt')}{fight('tame')}{fight('siphon')}{fight('seize')}</>}
      {type==='ground'&&(o.objectType==='地块'?action('地块分布图',()=>go('org',{plot:id})):action(o.objectType==='阵法'?'撤阵':'拾取',()=>form('take',{target_id:id,qty:o.qty||1})))}
      {inspect}
    </div>
    {!isItem&&<Details data={o}/>}
  </Dialog>
}

export function Training(){
  const {r,form,open,game}=useUI()
  const {busy,value,error,reload}=useRequest(signal=>game.read(r.key,'look',{target:r.id},signal),[r.key,r.logs.length])
  const xp:Record<string,string>={alchemy:'炼丹',forging:'炼器',talisman:'制符',array:'阵法',research:'研习',building:'营造',gardening:'种植',husbandry:'驯养'}
  const manuals=list(value?.manuals||r.look.manuals)
  const page=usePages(manuals,6)
  return <div className="sectionStack"><Tasks/>
    <section className="card pad"><Title icon={Flower2} right={<Button kind="tiny" icon={Eye} onClick={()=>open('plan',{plan:'train'})}>修炼推演</Button>}>修行</Title>
      <div className="skillGrid">{[r.look.me.cult?'stop':'meditate','study','temper','test_root','create_manual','breakthrough'].map((k,i)=><button key={k} onClick={()=>form('train',{action:k})}><Art n={[0,1,3,5,7,6][i]} size={38}/><b>{tr(k)}</b><ChevronRight size={14}/></button>)}</div>
      <p className="note">修为 {fmt(r.look.me.qi)} · 当前每时 {fmt(r.look.me.rate_h)} · 灵根 {text(r.look.me.root)}</p>
      <div className="buttonRow"><Button onClick={()=>form('train',{action:'impart'})}>传法</Button><Button onClick={()=>form('train',{action:'equip'})}>装配功法</Button>{r.look.me.body_dead&&<Button onClick={()=>form('train',{action:'reincarnate'})}>转世</Button>}</div>
    </section>
    <section className="card pad"><Title icon={BookOpen} right={<IconBtn label="刷新修行详情" icon={RefreshCw} onClick={reload}/>}>功法与八艺</Title>
      {busy?<Busy/>:error?<Hint bad>{error}</Hint>:<>
        {page.items.map(m=><Row key={m.id} name={<>{display(m)} {m.equipped&&<Tag>已装备</Tag>}</>} meta={'领悟 '+fmt(m.comprehension)+'% · '+fmt(m.pages)+' 页'} left={<Art n={1}/>} onClick={()=>open('details',{data:m,title:display(m)})} right={<><Button kind="tiny" onClick={()=>form('train',{action:'study',manual_id:m.id})}>研习</Button><Button kind="tiny" onClick={()=>form('train',{action:'equip',manual_id:m.id})}>装备</Button></>}/>)}
        <Pager state={page} label="功法翻页"/>
        {!manuals.length&&<Empty>尚未返回可见功法</Empty>}
        {value?.craft_xp&&Object.entries(xp).map(([k,v])=><Line key={k} label={v}>心得 {fmt(value.craft_xp[k])} · 下次领悟还需 {fmt(value.craft_work_left?.[k])} 工量</Line>)}
        <Raw data={value} label="完整角色资料"/>
      </>}
    </section>
  </div>
}
export function Organizations(){
  const {r,open,form,target,opts}=useUI(),[tab,set]=useState(opts.tab||'plots')
  const [q,filter]=useState('')
  const rows=(tab==='org'?maybeList(r.snap.orgs):tab==='mine'?maybeList(r.look.me.orgs):list(r.look.here.places)).filter(o=>(display(o)+o.id).includes(q))
  const page=usePages(rows,7,tab+q)
  return <div className="sectionStack"><section className="card pad estatePage">
    <Title icon={Landmark} right={<div className="estateTools"><Button kind="tiny" onClick={()=>form('build',{kind:'org'})}>立宗</Button>
      <Button kind="tiny" onClick={()=>form('join')}>组织事务</Button><Button kind="tiny" onClick={()=>form('build',{kind:'manage'})}>管理产业</Button></div>}>宗门与产业</Title>
    <Tabs active={tab} onChange={k=>{set(k);filter('')}} items={[['plots','地块与营建'],['place','本地产业'],['mine','我的组织'],['org','各方势力']]}/>
    {tab==='plots'?<Estate key={r.look.zone.id}/>:<>
    <SearchBox value={q} set={filter}/>
    {!rows.length?<Empty>暂无对应记录</Empty>:page.items.map((o,i)=>{
      const meta=[o.org_type||o.kind?tr(o.org_type||o.kind):null,(o.members_count??o.members)!=null?fmt(o.members_count??o.members)+' 人':'',
        o.entry_policy?translate(o.entry_policy):null,o.building_rem_min!=null?'在建余 '+o.building_rem_min+' 分钟':'',o.owner_name,
        (o.treasury??o.treasury_stones)!=null?'公库 '+fmt(o.treasury??o.treasury_stones)+' 石':''].filter(Boolean).join(' · ')
      return <Row key={o.id||i} left={<Art n={placeSprite(o)}/>} name={display(o)} meta={meta}
        onClick={()=>tab==='place'?target(o,'place'):open('lookup',{id:o.id||o.org_id})}
        right={tab==='place'?<Button kind="tiny" onClick={()=>form('build',{kind:'manage',name:o.id})}>管理</Button>:<Button kind="tiny" onClick={()=>form('join',{org_id:o.id||o.org_id,action:tab==='mine'?'deposit':'join'})}>{tab==='mine'?'事务':'入门'}</Button>}/>
    })}<Pager state={page} label="宗门翻页"/></>}
  </section></div>
}
export function Market(){
  const {game,r,open,form}=useUI()
  const [tab,set]=useState('board'),[zone,choose]=useState(''),[q,filter]=useState('')
  const [trail,turn]=useState<string[]>([''])
  const [mine,own]=useState(false)
  const [area,areas]=useState(false),[filterBy,kind]=useState('all')
  const {value,busy,error,reload}=useRequest(signal=>tab==='board'?game.read(r.key,'contracts',{zone,mine:mine?1:undefined,cursor:trail.at(-1)},signal):Promise.resolve({} as Data),[r.key,tab,zone,mine,trail,r.logs.length])
  const expires=(o:Data)=>Date.parse(String(o.expires_at||'').replace(' ','T'))
  const due=(o:Data)=>expires(o)>Date.now()&&expires(o)-Date.now()<=3600000
  const orders=list(value?.contracts||value?.items||(!mine&&!zone&&trail.length===1?r.snap.contracts:[])).filter(o=>(filterBy==='all'||o.template===filterBy||filterBy==='soon'&&due(o))&&JSON.stringify(o).toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>(expires(a)||Infinity)-(expires(b)||Infinity))
  const local=usePages(orders,7,[tab,zone,q,mine,filterBy,trail.length].join('-'))
  const pending=proposals(r)
  const shops=list(r.look.here.people).filter(o=>o.kind==='shop')
  const tradePage=usePages(pending,7),shopsPage=usePages(shops,7)
  return <div className="sectionStack"><section className="card pad">
    <Title icon={ShoppingBasket} right={<Button kind="tiny" icon={Eye} onClick={()=>open('plan',{plan:'market'})}>行情核算</Button>}>坊市</Title>
    <div className="buttonRow"><Button kind="primary" icon={Plus} onClick={()=>form('contract',{action:'offer'})}>发布契约</Button><Button onClick={()=>form('trade')}>发起面交</Button><Button onClick={()=>form('give')}>交付</Button><Button onClick={()=>form('contract',{action:'accept'})}>选择契约办理</Button></div>
    <Tabs active={tab} onChange={set} items={[['board','契约集市'],['trade','面交提案 '+pending.length],['shop','本地商号']]}/>
    {tab==='board'?<>
      <div className="marketFilters"><SearchBox value={q} set={filter} placeholder="筛选本页契约"/><Button kind="tiny" aria-pressed={area} onClick={()=>areas(!area)}>{zone?getZone(r,zone):'所有地域'}</Button>
        <label className="check"><input type="checkbox" checked={mine} onChange={e=>{own(e.target.checked);turn([''])}}/>我的</label><IconBtn icon={RefreshCw} label="刷新契约" onClick={reload}/></div>
      <div className="filterButtons">{['all','sell','buy','auction','bounty','deliver','vow','soon'].map(k=><button type="button" key={k} aria-pressed={filterBy===k} onClick={()=>kind(k)}>{k==='all'?'全部':k==='soon'?'一小时内到期':tr(k)}</button>)}</div>
      {area&&<Picker f={{key:'zone',kind:'zone',label:'挂牌地'}} value={zone} set={z=>{choose(z);turn(['']);areas(false)}}/>}
      {busy?<Busy/>:error?<Hint bad>{error}</Hint>:orders.length?local.items.map(ct=>{
        const t=ct.terms||{},price=t.price??t.total_price??t.reward??ct.escrow_stones
        return <Row key={ct.id} left={<Tag tone={ct.template==='buy'?'gold':''}>{tr(ct.template)}</Tag>} name={text(ct.title_ugc?.text||t.display_name_ugc?.text||t.item_key&&describe(t.item_key,namesFor(r))||tr(ct.template)+'契约')+(t.qty?' ×'+t.qty:'')} meta={[getZone(r,ct.delivery_zone||ct.zone_id),ct.status==='open'?'在列':tr(ct.status),ct.expires_at&&(due(ct)?'即将到期 · ':'到期 ')+ct.expires_at].filter(Boolean).join(' · ')} onClick={()=>open('contract',{ct})} right={<button className="textBtn" onClick={()=>open('contract',{ct})}>{fmt(ct.highest_bid||price)} 石 <ChevronRight size={14}/></button>}/>
      }):<Empty>暂无匹配契约</Empty>}
      <Pager state={local} label="契约翻页"/>
      {(trail.length>1||!!value?.next_cursor)&&<div className="pagination"><Button kind="tiny" disabled={busy||trail.length<2} onClick={()=>turn(trail.slice(0,-1))}>上一批</Button>第 {trail.length} 批<Button kind="tiny" disabled={busy||!value?.next_cursor||trail.includes(value.next_cursor)} onClick={()=>turn([...trail,value!.next_cursor])}>下一批</Button></div>}
    </>:tab==='trade'?<>
      {!pending.length&&<Empty>暂无待处理面交提案</Empty>}
      {tradePage.items.map(t=><Row key={t.id} name={t.name} meta={describe(t.from||t.party_a||t.from_id||'对方',namesFor(r))+' → '+describe(t.to||t.party_b||t.to_id||'我',namesFor(r))} onClick={()=>open('lookup',{id:t.id})} right={<Button kind="tiny" onClick={()=>form('trade',{action:(t.from||t.party_a||t.from_id)===r.id?'cancel':'accept',trade_id:t.id,heal:t.heal,inscribe:t.inscribe})}>办理</Button>}/>)}
      <Pager state={tradePage} label="提案翻页"/>
    </>:<>
      {shopsPage.items.map(o=><Row key={o.id} name={display(o)} left={<Art n={9}/>} meta={o.demeanor} onClick={()=>open('shop',{o})}/>)}
      <Pager state={shopsPage} label="商号翻页"/>{!shops.length&&<Empty>本地暂无可见商号</Empty>}
      <Button onClick={()=>form('trade',{action:'npc_buy'})}>选择商号交易</Button>
    </>}
  </section></div>
}
export function Shop({o}:{o:Data}){
  const {game,r,form}=useUI()
  const {value,busy,error}=useRequest(signal=>game.read(r.key,'look',{target:o.id},signal),[r.key,o.id])
  const [q,filter]=useState('')
  const shelf=usePages<Data>(distinguish(shopGoods(r,value||{})).filter(o=>(display(o)+o.id).includes(q)),7,q)
  return <Dialog title={display(o)} wide>
    <div className="buttonRow"><Button kind="primary" onClick={()=>form('trade',{action:'npc_buy',partner_id:o.id})}>购买</Button><Button onClick={()=>form('trade',{action:'npc_sell',partner_id:o.id})}>出售</Button>
      {value?.npc_shop?.can_appoint_steward&&<Button onClick={()=>form('join',{action:'steward',org_id:o.id})}>任命掌柜</Button>}
      {value?.npc_shop?.can_dismiss_steward&&<Button onClick={()=>form('join',{action:'dismiss',org_id:o.id})}>卸任掌柜</Button>}
      {value?.npc_shop?.withdrawable>0&&<Button onClick={()=>form('join',{action:'withdraw',org_id:o.id})}>提取结余</Button>}
    </div>
    {busy?<Busy/>:error?<Hint bad>{error}</Hint>:<>
      <SearchBox value={q} set={filter} placeholder="搜索商号商品"/>
      {shelf.items.map(v=><Row key={v.id} name={v.selectionLabel} left={<Art n={itemSprite(v)} size={34}/>} meta={'单价 '+fmt(v.unit)+' 石 · 余 '+fmt(v.qty)} right={<Button kind="tiny" disabled={v.qty===0} onClick={()=>{rememberLabel(r,v.id,v.selectionLabel);form('trade',{action:'npc_buy',partner_id:o.id,goods:v.id,goodsType:v.goodsType})}}>买入</Button>}/>)}
      <Pager state={shelf} label="商品翻页"/>
      {!shelf.items.length&&<Empty>没有可见的匹配商品</Empty>}
      <Button kind="link" onClick={()=>form('trade',{action:'npc_sell',partner_id:o.id})}>选择行囊物品询价</Button>
      <Raw data={value}/>
    </>}
  </Dialog>
}
export function Contract({ct}:{ct:Data}){
  const {r,form,open}=useUI()
  const mine=ct.creator_id===r.id
  const actions=(mine?['cancel','claim','settle']:ct.template==='auction'?['bid','claim']:['accept','settle','claim'])
  return <Dialog title={'契约 · '+tr(ct.template)} wide>
    <div className="buttonRow">{actions.map(a=><Button key={a} onClick={()=>{rememberLabel(r,ct.id,contractOption(r,ct).name);form('contract',{action:a,contract_id:ct.id,witness:ct.terms?.witness||ct.witness})}}>{tr(a)}</Button>)}<Button onClick={()=>open('plan',{plan:'market',target:ct.id})}>核算</Button><Button onClick={()=>open('lookup',{id:ct.id})}>刷新详情</Button></div>
    <Details data={ct}/>
  </Dialog>
}
export function Chat({compact=false}:{compact?:boolean}){
  const {r,game,go,open,form,notify,opts}=useUI()
  const [channel,set]=useState<string>(!compact&&opts.channel||'room')
  const [to,target]=useState(!compact&&opts.to||''),[draft,type]=useState('')
  const scroll=useRef<HTMLDivElement>(null)
  const fullDM=channel==='dm'&&!compact
  const active=!fullDM&&(channel!=='org'||!!to)
  const {value,busy,error,reload}=useRequest(signal=>active?game.read(r.key,'messages',{channel,limit:compact?6:30,org_id:channel==='org'?to:undefined},signal):Promise.resolve({} as Data),[r.key,channel,channel==='org'?to:'',r.logs.length,r.updated])
  const messages=list(value?.messages)
  const entries=messages.length?messages:channel==='board'?list(r.snap.board):[]
  const letters=usePages([...entries].reverse(),compact?6:10,channel+'|'+to)

  useEffect(()=>{if(scroll.current&&!busy)scroll.current.scrollTop=scroll.current.scrollHeight},[busy,channel,letters.page])
  const submit=(e:React.FormEvent)=>{
    e.preventDefault()
    if(!draft.trim())return
    form('say',{channel,target_id:to,text:draft.trim()})
  }
  const lastSay=r.logs.find(l=>l.ok&&l.title.startsWith('传音'))
  const last=useRef(lastSay)
  useEffect(()=>{if(lastSay&&last.current!==lastSay){type('');last.current=lastSay}},[lastSay])
  return <section className={'card chat'+(compact?' compact':' pad')}>
    <Title icon={MessagesSquare} right={fullDM?null:compact?<div className="inline"><button className="textBtn" onClick={()=>go('chat',{channel:'dm'})}><Mail size={15}/> 私信</button><button className="textBtn" onClick={()=>go('chat',{channel})}>展开 <ChevronRight size={14}/></button></div>:<div className="inline"><IconBtn icon={RefreshCw} label="刷新传音" onClick={reload}/><Button kind="tiny" icon={Feather} onClick={()=>form('say',{channel,target_id:to})}>写信</Button></div>}>传音 {r.look.unread_dms>0&&<Tag tone="red">{r.look.unread_dms} 未读</Tag>}</Title>
    {!compact&&<Tabs active={channel} onChange={k=>{set(k);target('');type('')}} items={[['room','同地'],['dm','私信'],['org','组织'],['board','布告']]}/>}
    {fullDM?<Letters key={opts.visit}/>:<>
    {channel==='org'&&<Picker f={{key:'org',kind:'myOrg',label:'组织'}} value={to} set={target}/>}
    <div className="messages scroll" ref={scroll}>
      {busy?<Busy/>:error?<Hint bad>{error}</Hint>:!entries.length?<Empty>{active?'暂无传音':'请先选择组织'}</Empty>:letters.items.reverse().map((m,i)=>{
        const anonymous=m.anonymous||String(m.channel||'').startsWith('anonymous')
        const id=m.from_id||m.sender_id,name=anonymous?'无名氏':m.outgoing?'我':m.from_name||m.sender_name||id
        const reply=!anonymous&&id&&!m.outgoing
        return <div className="letter" key={m.id||i}><Portrait n={m.face??seedFace(anonymous?'':id||'')} size={compact?29:36}/><div>
          <div className="letterName"><button disabled={!reply} onClick={()=>go('chat',{channel:'dm',to:id,toName:name})}>{text(name)}</button>{m.unread&&<Tag>未读</Tag>}<time>{text(m.at).split(' ').at(-1)?.slice(0,5)}</time></div>
          <p>{text(m.ugc?.text||m.text||m.content)}</p>
          {!compact&&<Raw data={m} label={m.evidence_id?'物证与来源':'来源'}/>}</div></div>
      })}
    </div>
    <Pager state={letters} label="传音记录翻页"/>
    <form className="chatSend" onSubmit={submit}><input type="text" value={draft} autoComplete="off" placeholder={channel==='dm'?'写私信，下一步选收信人':'说点什么…'} aria-label="传音内容" onChange={e=>type(e.target.value)}/><IconBtn icon={Send} label="撰写传音" type="submit" disabled={!draft.trim()}/></form>
    </>}
  </section>
}
