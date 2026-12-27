import {useEffect,useState} from 'react'
import {ArrowRight,BookOpen,ChevronRight,Cloud,Compass,Flame,FlaskConical,Flower2,Footprints,Globe2,Landmark,Layers,Map as MapIcon,MapPin,MessagesSquare,Mountain,Package,PanelTopOpen,RefreshCw,ScrollText,Search,ShieldCheck,Sparkles,Swords,TriangleAlert,Users,Wind,X, type LucideIcon} from 'lucide-react'
import {Art,Button,Dialog,Empty,Hint,IconBtn,Portrait,Row,SearchBox,Tag,Tabs,Title,Pager,usePages,useUI} from './ui'
import {type Data,type Page,type Role,clock,currentZone,display,fmt,getZone,isSafe,itemSprite,list,person,placeSprite,safety,seedFace,statusOf,text,tr} from './model'
import {describe,namesFor} from './names'
import {command} from './commands'
import {land,stones} from './estate'
import {HarvestResult} from './Harvest'
import {HealthBar} from './Health'

export const pages:Record<Page,[string,LucideIcon]>={
  home:['此间',Mountain],map:['山河图',MapIcon],bag:['行囊',Package],make:['造物',FlaskConical],market:['坊市',Landmark],org:['宗门',Cloud],combat:['斗法',Swords],chat:['传音',MessagesSquare],team:['指挥',Users],train:['修行',Flower2],feed:['见闻',ScrollText]
}
export function Meter({label,value,max,other,gold=false}:{label:string;value:number;max?:number;other?:string;gold?:boolean}){
  const pct=max!=null&&max>0?Math.max(0,Math.min(100,100*value/max)):0
  return <div className={'meter'+(gold?' gold':'')}><div><span>{label}</span><strong>{fmt(value)}{max!=null&&<small> / {fmt(max)}</small>}{other&&<small className="rate">{other}</small>}</strong></div>
    {max!=null&&max>0&&<progress className="bar" max={100} value={pct} aria-label={label}/>}
  </div>
}
export function Profile(){
  const {r,open}=useUI(),m=r.look.me
  return <section className="profile">
    <button className="profileHead" onClick={()=>open('me')}>
      <Portrait n={r.face} size={66}/><div><h2>{person(r)}</h2><span>{text(m.realm)}<i/> {statusOf(r)}</span></div><ChevronRight size={17}/>
    </button>
    <div className="meters">
      <Meter label="精力" value={m.stamina} max={m.max_stamina??100}/>
      <Meter label="修为" value={m.qi} max={m.qi_max??m.qi_cap??m.breakthrough_qi} other={m.rate_h!=null?(m.rate_h>=0?'+':'')+fmt(m.rate_h)+'/时':undefined} gold/>
    </div>
    <div className="statGrid">{[['灵石',m.stones],['战力',m.power],['肉身',m.physique],['神识',m.soul_power]].map(([k,v])=><div key={k}><span>{k}</span><strong>{fmt(v)}</strong></div>)}</div>
    <HealthBar compact/>
    <button className="profileFoot" onClick={()=>open('me')}><i/>角色详情<ChevronRight size={14}/><i/></button>
  </section>
}
export function Allies(){
  const {game,go,open,switchTo,r}=useUI()
  const page=usePages(game.allies,5)
  return <section className="card allies"><Title icon={Users} right={<button className="textBtn" onClick={()=>open('roles')}>管理 <ChevronRight size={13}/></button>}>我的角色 <small>{game.allies.length}</small></Title>
    <div className="allyList">{page.items.map(a=><button type="button" key={a.key} className={'ally'+(r===a?' active':'')} onClick={()=>a===r?open('me'):switchTo(a.key)}>
      <Portrait n={a.face} size={38}/><div><strong>{person(a)}{r===a&&<Tag>当前</Tag>}</strong><span>{currentZone(a)} · {statusOf(a)}</span></div><div className="allyRight"><span><Flame size={13}/>{fmt(a.look.me.stamina)}</span></div>
    </button>)}</div>
    <Pager state={page} label="我的角色翻页"/>
    <Button className="full" icon={Users} onClick={()=>go('team')}>多号指挥</Button>
  </section>
}
function shortcut(path:string,body:Data,r:Role,title:string){
  return {...command(path,body,r),title}
}
export function ActionRow(){
  const {r,go,open,form,confirm}=useUI()
  const cult=r.look.me.cult
  const actions:[string,number,()=>void][]=[
    [cult?'收功':'打坐',0,()=>confirm(shortcut('train',{action:cult?'stop':'meditate'},r,cult?'结束打坐':'打坐吐纳'))],
    ['研习',1,()=>form('train',{action:'study'})],
    ['淬体',3,()=>form('train',{action:'temper'})],
    ['造物',2,()=>go('make')],
    ['突破',6,()=>form('train',{action:'breakthrough'})],
    ['推演',15,()=>open('plan',{plan:'train'})]
  ]
  return <div className="actions">{actions.map(([label,n,action])=><button type="button" key={label} onClick={action}><Art n={n} size={42}/><span>{label}</span></button>)}</div>
}
export function Landscape({zone}:{zone:Data}){
  const type=['market','port','town'].includes(zone.biome)?'town':isSafe(zone)||['plaza','ruins','workshop','altar'].includes(zone.biome)?'township':'woods'
  return <div className={'landscape '+type} aria-hidden="true"/>
}
export function Panorama(){
  const {r,go,open,target}=useUI()
  const l=r.look,z=l.zone,h=l.here
  const [clear,hide]=useState(false),[tab,set]=useState('all')
  const records=[...list(h.places).map(o=>({o,kind:'place'})),...list(h.pools).map(o=>({o,kind:o.type==='resource'?'pool':'beast'})),...list(h.people).map(o=>({o,kind:'person'})),...list(h.ground).map(o=>({o,kind:'ground'}))]
  const pages=usePages(records.filter(x=>tab==='all'||x.kind===tab),6,tab+z.id)
  return <Dialog title={currentZone(r)} panorama>
    <div className={'vista'+(clear?' pure':'')}>
      <Landscape zone={{...r.snap.zones[z.id],...z}}/>
      <button className="viewToggle" onClick={()=>hide(!clear)}>{clear?'显示标记':'纯净赏景'}</button>
      {!clear&&<>
        <div className="viewBadge"><Portrait n={r.face} size={40}/><div><b>{person(r)}</b><small>{safety(z)} · 精力 {fmt(l.me.stamina)}</small></div></div>
        {pages.items.map(({o,kind},i)=><button type="button" className={'pin spot s'+i} key={o.id} onClick={()=>target(o,kind)}><span>{display(o)}</span><i/></button>)}
        {!pages.total&&<span className="noSpots">此地暂无可见目标</span>}
      </>}
    </div>
    {!clear&&<div className="viewActions">
      <Tabs items={['all','place','person','pool','beast','ground'].map((k,i)=>[k,['全部','场所','修士','采集','妖兽','散落'][i]])} active={tab} onChange={set}/>
      <Pager state={pages} label="场景翻页"/>
      <div className="buttonRow"><Button icon={MapIcon} onClick={()=>go('map')}>山河图</Button><Button icon={Swords} onClick={()=>go('combat')}>斗法</Button><Button icon={BookOpen} onClick={()=>open('bestiary',{zone:z.id})}>妖兽图鉴</Button><Button icon={MessagesSquare} onClick={()=>go('chat',{channel:'dm'})}>私信</Button></div>
    </div>}
  </Dialog>
}
function Scene(){
  const {r,go,open,target}=useUI(),l=r.look,z=l.zone,zone={...r.snap.zones[z.id],...z}
  const pins=[...list(l.here.places).map(o=>({o,kind:'place'})),...list(l.here.pools).map(o=>({o,kind:o.type==='resource'?'pool':'beast'}))].slice(0,3)
  const count=r.snap.zone_counts?.[z.id]?.population
  return <section className="sceneCard card"><div className="scene">
    <Landscape zone={zone}/>
    <div className="sceneHead">
      <div className="landMeta"><span className={'safe '+(isSafe(z)||z.protected?'':'wild')}>{isSafe(z)||z.protected?<ShieldCheck size={14}/>:<TriangleAlert size={14}/>}{safety(z)}</span>{z.qi_feel&&<span>灵气{text(z.qi_feel)}</span>}</div>
      <button type="button" className="zoneName" onClick={()=>open('details',{title:z.name,data:z})}><h1>{currentZone(r)}</h1><ChevronRight size={17}/></button>
      <div className="zoneDetail">{zone.ring!=null&&<span>{zone.ring===0?'中枢':zone.ring+' 环'}</span>}{count!=null&&<span>此地 {count} 人</span>}</div>
    </div>
    {pins.map(({o,kind},i)=><button type="button" className={'pin p'+i} key={o.id} onClick={()=>target(o,kind)}><span>{display(o)}</span><i/></button>)}
    <button className="sceneMap" onClick={()=>go('map')}><MapIcon size={16}/>山河图 <ChevronRight size={14}/></button>
    <button className="sceneView" title="查看完整风景" aria-label="查看完整风景" onClick={()=>open('scene')}><PanelTopOpen size={17}/><span>全景</span></button>
  </div><ActionRow/></section>
}
export function Tasks(){
  const {r,game,go,form,open,confirm}=useUI(),l=r.look,z=l.zone,m=l.me
  const [now,set]=useState(Date.now())
  const hasTimer=!!(l.gathering||l.combat||l.dismantling||l.preparing_org)
  useEffect(()=>{if(!hasTimer)return;const t=setInterval(()=>set(Date.now()),1000);return()=>clearInterval(t)},[hasTimer])
  const value=(v:any)=>v!=null&&Number.isFinite(+v)?' · 剩余 '+Math.max(Math.ceil(+v-(now-r.updated)/1000),0)+' 秒':''
  const rows:[string,any,string,()=>void][]=[]
  if(l.combat)rows.push(['交锋中 · 第 '+l.combat.round+' 轮'+(r.battleUntil?' · 剩余 '+Math.max(0,Math.ceil((r.battleUntil-now)/1000))+' 秒':value(l.combat.remaining)),l.combat,'应战',()=>go('combat')])
  if(z.inside)rows.push(['室内 · '+(list(l.here.places).find(p=>p.id===z.inside)?.name||text(z.inside)),z,'离开',()=>confirm({path:'move',body:{dest:'out'},title:'离开场所'})])
  if(m.cult)rows.push(['正在打坐 · 移步将收功',m.cult,'收功',()=>confirm({path:'train',title:'结束打坐',body:{action:'stop'}})])
  if(l.gathering)rows.push(['采集中 · 离场会中断'+value(l.gathering.remaining),l.gathering,'查看',()=>open('details',{title:'采集进度',data:l.gathering})])
  if(m.guarding)rows.push(['正在护卫 '+describe(Array.isArray(m.guarding)?m.guarding.join(','):text(m.guarding),namesFor(r,game.allies)),m,'解除',()=>confirm({path:'fight',title:'解除护卫',body:{mode:'guard',target_id:'stop'}})])
  if(m.body_dead)rows.push(['残魂状态 · 请谨慎处理身后事',m,'查看',()=>open('me')])
  if(z.phenomenon)rows.push(['异象 · '+text(z.phenomenon),z,'详情',()=>open('details',{title:'异象',data:z})])
  for(const [k,label] of [['forming','造物定形中'],['preparing_org','立宗中'],['dismantling','拆迁中']]){
    if(l[k]&&(!Array.isArray(l[k])||l[k].length))rows.push([label+value(l[k].remaining),l[k],'详情',()=>open('details',{title:label,data:k==='forming'?{forming:l[k]}:l[k]})])
  }
  if(m.trial)rows.push(['正在冲关',m.trial,'详情',()=>open('details',{title:'冲关',data:m.trial})])
  if(l.intuition)rows.push(['识海 · '+text(l.intuition),l.intuition,'查看',()=>open('details',{title:'识海直觉',data:l.intuition})])
  const page=usePages(rows,5)
  return rows.length?<><div className="tasks">{page.items.map(([message,,label,action])=><button key={message} onClick={action}><Wind size={16}/><span>{message}</span><strong>{label} ›</strong></button>)}</div><Pager state={page} label="当前事务翻页"/></>:null
}
export function Nearby(){
  const {r,form,open,target,confirm,go}=useUI(),l=r.look,h=l.here
  const [tab,setTab]=useState('place'),[q,set]=useState(''),[search,show]=useState(false)
  const pools=list(h.pools)
  const groups:[string,string,Data[]][]=[
    ['place','场所',list(h.places)],['person','修士',list(h.people)],['pool','采集',pools.filter(p=>p.type==='resource')],['beast','妖兽',pools.filter(p=>p.type!=='resource')],['ground','其他',[...list(h.ground).map(o=>({...o,objectType:'物品'})),...list(h.arrays).map(o=>({...o,objectType:'阵法'})),...land(r).sites.map(o=>({...o,objectType:'地块'}))]]
  ]
  const rows=groups.find(g=>g[0]===tab)![2].filter(p=>(display(p)+p.id+(p.kind||'')).toLowerCase().includes(q.trim().toLowerCase()))
  const page=usePages(rows,6,tab+q+r.look.zone.id)
  return <section className="card nearby">
    <Title icon={Compass} right={<div className="inline"><IconBtn icon={search?X:Search} label={search?'收起搜索':'搜索周边'} onClick={()=>{show(!search);set('')}}/><Button kind="tiny" icon={Sparkles} onClick={()=>form('look')}>探查</Button></div>}>此地周遭</Title>
    {search&&<SearchBox value={q} set={set}/>}
    <Tabs active={tab} onChange={setTab} items={groups.map(([id,label,v])=>[id,<>{label}<small>{v.length}</small></>])}/>
    <div className="nearList scroll">{!rows.length&&<Empty extra={!q&&['pool','beast'].includes(tab)?<Button kind="link" onClick={()=>open('plan',{plan:'move'})}>查看可达地域</Button>:undefined}>{q?'没有匹配的结果':({place:'此地暂无可见场所',person:'暂未看见其他修士',pool:'此地未发现可采集资源',beast:'附近暂无可见妖兽',ground:'暂无散落物品、阵法或地块'} as Data)[tab]}</Empty>}
    {page.items.map((o,i)=>{
      const inspect=()=>o.objectType==='地块'?go('org',{plot:o.id}):target(o,tab)
      const isPlace=tab==='place',isPerson=tab==='person'
      const art=isPerson?<Portrait n={o.face??seedFace(o.id)} size={43}/>:<Art n={isPlace?placeSprite(o):tab==='beast'?12:tab==='pool'&&o.stone_yield!=null?5:itemSprite(o)} size={44}/>
      const meta=(
        isPlace?[tr(o.kind),o.entry_policy&&tr(o.entry_policy),o.gate_broken?'门已破':'',o.building_rem_min?'在建 '+o.building_rem_min+' 分':'',o.fee_bps?o.fee_bps/100+'% 费率':'',o.target_zone_id?'通往'+getZone(r,o.target_zone_id):'']:
        isPerson?[o.realm,o.kind==='shop'?'商号':'',o.demeanor||o.aura,o.gathering?'采集中':'']:
        tab==='ground'?[o.objectType,o.qty&&'×'+o.qty,o.objectType==='地块'&&(o.tier==='owned'?'已持契':'契价 '+stones(o.price))]:
        ['余 '+fmt(o.stock)+(o.max!=null?'/'+o.max:''),o.work_sec&&o.work_sec+' 秒/份',o.stamina_cost!=null?o.stamina_cost+' 精/份':'',o.threat,o.disturbs?'可能遇袭':'',o.qi_sign?'灵光隐现':'']
      ).filter(Boolean).map(x=>text(x)).join(' · ')
      let btn=['查看',inspect] as [string,()=>void]
      if(isPlace){
        if(o.kind==='stele')btn=['阅碑',()=>open('lookup',{id:o.id})]
        else if(o.entry_policy!=='private'&&l.zone.inside!==o.id&&o.kind!=='garden')btn=['进入',()=>confirm({title:'进入'+display(o),path:'move',body:{dest:o.id}})]
      }else if(isPerson)btn=o.kind==='shop'?['交易',()=>open('shop',{o})]:['私信',()=>go('chat',{channel:'dm',to:o.id,toName:o.name})]
      else if(o.objectType==='地块')btn=['看地',inspect]
      else if(tab==='pool')btn=['采集',()=>form('take',{target_id:o.id})]
      else if(tab==='beast')btn=['猎妖',()=>form('fight',{mode:'hunt',target_id:o.id})]
      return <Row key={o.id+'-'+i} left={art} name={display(o)} meta={meta} onClick={inspect} right={<><Button kind="tiny" onClick={btn[1]} disabled={['pool','beast'].includes(tab)&&o.stock===0}>{btn[0]}</Button><IconBtn label={'查看'+display(o)} icon={ChevronRight} onClick={inspect}/></>}/>
    })}</div>
    <Pager state={page} label="周遭翻页"/>
    <div className="nearFoot">
      <button onClick={()=>open('lookup',{id:''})}><Layers size={15}/>完整观测</button>
      <button onClick={()=>open('lookup',{manual:true})}><Search size={15}/>查找对象</button>
    </div>
  </section>
}
export function Home(){
  const {r,go}=useUI()
  const realm=r.snap.active_secret_realm
  return <div className="sectionStack"><Scene/><Tasks/><HarvestResult/>
    {realm&&<Hint>秘境「{text(realm.title)}」现于{text(realm.zone_name)}，余约 {fmt(realm.remaining_min)} 分钟。<button className="textBtn" onClick={()=>go('map',{id:realm.zone_id})}>在山河图查看</button></Hint>}
    <Nearby/><div className="mobileOnly"><Allies/></div></div>
}
export function Neighbors(){
  const {r,open,go}=useUI()
  const n=r.look.zone.neighbors
  const rows=Array.isArray(n)?n.map(v=>typeof v==='string'?r.snap.zones[v]||{id:v}:v):Object.entries(n||{}).map(([id,o])=>({id,...(o&&typeof o==='object'?o:{cost:o})}))
  const page=usePages<Data>(rows,5,r.look.zone.id)
  return <section className="card neighbors">
    <Title icon={Footprints} right={<button className="textBtn" onClick={()=>go('map')}>全部 <ChevronRight size={14}/></button>}>附近地域</Title>
    {rows.length?page.items.map((v:Data,i:number)=>{
      const id=v.id||v.zone_id,z={...r.snap.zones[id],...v}
      return <button className="neighbor" onClick={()=>open('travel',{id})} key={id||i}><MapPin size={15} className={isSafe(z)?'ink':'rust'}/><span>{z.name||id}</span>{z.cost!=null?<small>{z.cost} 精</small>:<small>{safety(z)}</small>}<ChevronRight size={14}/></button>
    }):<Button kind="link" onClick={()=>go('map')}>打开山河图 <ArrowRight size={14}/></Button>}
    <Pager state={page} label="附近地域翻页"/>
  </section>
}
export function Feed({full=false}:{full?:boolean}){
  const {r,go,open,opts,form}=useUI()
  const [tab,set]=useState(full?opts.tab||'world':'world')
  const entries=tab==='log'?r.logs:tab==='board'?list(r.snap.board):list(r.snap.events)
  const page=usePages<Data>(entries,full?9:5,tab)
  return <section className={'card feed'+(full?' feedFull':'')}>
    <Title icon={ScrollText} right={full?<Button kind="tiny" onClick={()=>open('chronicle')}>星枢日报</Button>:<button className="textBtn" onClick={()=>go('feed',{tab})}>展开 <ChevronRight size={14}/></button>}>{r.demo?'演练见闻':'仙途见闻'}</Title>
    <Tabs active={tab} small items={[['world','天下'],['board','布告'],['log','回执']]} onChange={set}/>
    {tab==='board'&&full&&<Button kind="tiny" onClick={()=>form('say',{channel:'board'})}>发布布告</Button>}
    <div className="feedList scroll">{!entries.length&&<Empty>{tab==='log'?'行动回执将显示在这里':'暂无可见消息'}</Empty>}
    {page.items.map((o:Data,i:number)=>{
      const words=text(o.message||o.ugc?.text||o.summary)
      const title=tab==='log'?o.title:tab==='board'?(o.anonymous?'无名氏':o.sender_name):(o.where||r.snap.zones?.[o.zone_id]?.name||'全境')
      const k=o.kind||''
      // A public snapshot has only the headline. Match a detailed public push from this role and epoch.
      const field=tab==='world'&&o.id?r.logs.find(log=>log.epoch===r.snap.world_epoch&&log.data?.visibility==='public'&&log.data.id===o.id&&log.data.kind===k)?.data:undefined
      const [tone,Icon]=(/fight|hunt|kill|beast|combat/.test(k)||o.ok===false?['red',Swords]:/trade|market|auction|contract/.test(k)?['ochre',Landmark]:/make|forge|craft/.test(k)?['blue',FlaskConical]:tab==='board'?['blue',MessagesSquare]:['green',Sparkles]) as [string,LucideIcon]
      return <button type="button" className={'event '+tone} key={o.id||i} onClick={()=>open(tab==='log'&&o.receipt?'battleReceipt':'details',{receipt:o.receipt,title:title||'详情',data:field||o.data||o,lead:words,reply:tab==='board'&&!o.anonymous?(o.sender_id||o.from_id):undefined,toName:o.sender_name||o.from_name})}>
        <span className="eventIcon"><Icon size={15}/></span><div><div className="eventHead"><strong>{text(title)}</strong><time>{text(o.at).split(' ').at(-1)?.slice(0,5)}</time></div><p>{words}</p></div>
      </button>
    })}</div><Pager state={page} label="见闻翻页"/>
  </section>
}
export function WorldMeta(){
  const {r,open}=useUI()
  return <button className="worldMeta" onClick={()=>open('world')}><Globe2 size={14}/><span>{r.demo?'本地演练':r.snap.world_time?.split(' ').at(-1)||'正式服'}</span><i/>{r.demo?'查看正式服':r.snap.population!=null?'在世 '+fmt(r.snap.population)+' 人':'世界状态'}<ChevronRight size={13}/></button>
}
