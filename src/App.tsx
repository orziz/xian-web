import React,{useEffect,useState,useRef,useSyncExternalStore} from 'react'
import {AlertCircle,ArrowLeft,ArrowRight,BookOpen,Check,ChevronLeft,ChevronRight,CircleHelp,Command as Cmd,Compass,Eye,Feather,Flag,Globe2,KeyRound,Layers,LockKeyhole,LogIn,Menu,MessagesSquare,MoreHorizontal,RefreshCw,ScrollText,Search,Settings2,ShieldCheck,Sparkles,UserRound,Users,X} from 'lucide-react'
import {game} from './store'
import {Welcome,Resources,protocol} from './Official'
import {CatalogNotice} from './ui'
import {type Page,type Data,panels,clock,currentZone,errText,fmt,person,statusOf,text,stored,save,list} from './model'
import {type UI,type Layer,Button,Busy,Copy,Ctx,Details,Dialog,Empty,Field,Hint,IconBtn,Line,Mark,Portrait,Raw,Row,Tag,Tabs,Title,Hours,Choices,Pager,usePages,useRequest,useUI} from './ui'
import {Allies,Feed,Home,Panorama,Neighbors,Profile,WorldMeta,pages} from './Home'
import {Atlas,Travel} from './Map'
import {ActionForm,BreakPreview,Confirm,Craft,Planner,Picker} from './Forms'
import {Team,RoleList,Connect,FacePicker,Wards} from './Team'
import {Bag,Training,Organizations,Market,Shop,Contract,Chat,ObjectInfo} from './Pages'
import {Bestiary} from './Bestiary'
import {Combat,ResultCard} from './Battle'
import {HealthBar,HealthDetails} from './Health'
import {Vacancies} from './EstateDesk'
import {roundKey} from './practice'

const nav:Page[]=['home','map','train','bag','make','market','org','combat']
const mobile:Page[]=['home','map','bag','chat']
function Nav({items}:{items:Page[]}){
  const {page,go,r}=useUI()
  return <>{items.map(p=>{
    const [label,Icon]=pages[p]
    return <button type="button" className={'navItem'+(page===p?' active':'')} aria-current={page===p?'page':undefined} key={p} onClick={()=>go(p)}><Icon size={18}/><span>{label}</span>{p==='chat'&&r.look.unread_dms>0&&<i/>}</button>
  })}</>
}
function Header({refresh,syncing}:{refresh:()=>void;syncing:boolean}){
  const {r,page,go,open}=useUI()
  return <><header className="appBar"><div className="headerIn">
    <button className="brand" onClick={()=>go('home')} title="回到此间"><Mark/><span>星枢仙界</span><b>云游</b></button>
    <nav className="mainNav" aria-label="主导航"><Nav items={nav}/></nav>
    <div className="headTools">
      <button className={'connectBtn'+(!r.demo?' online':'')} onClick={()=>open(r.demo?'login':'roles')}><i/>{r.demo?<><span>演练</span><em/>接入角色</>:<>已连接<ChevronRight size={14}/></>}</button>
      <IconBtn label="刷新" icon={RefreshCw} className={syncing?'rotating':''} onClick={refresh} disabled={syncing}/>
      <IconBtn label="官方资源" icon={BookOpen} onClick={()=>open('resources')}/>
      <IconBtn label="设置与帮助" icon={Settings2} onClick={()=>open('settings')}/>
      <IconBtn label="全部功能" className="headMenu" icon={Menu} onClick={()=>open('menu')}/>
    </div>
  </div></header>
  <div className="mobileBar">
    <button onClick={()=>open('me')} className="pocket"><Portrait n={r.face} size={40}/><div><b>{person(r)}</b><span>{r.demo?'演练 · ':''}{text(r.look.me.realm)}</span></div></button>
    <button className="pocketStat" onClick={()=>open('me')}><span>精力 <b>{fmt(r.look.me.stamina)}/{fmt(r.look.me.max_stamina??100)}</b></span><span>灵石 <b>{fmt(r.look.me.stones)}</b></span></button>
    <IconBtn icon={Users} label="角色管理" onClick={()=>open('roles')}/>
  </div>
  <nav className="mobileNav" aria-label="手机导航"><Nav items={mobile}/><button type="button" className={'navItem'+(mobile.includes(page)?'':' active')} onClick={()=>open('menu')}><MoreHorizontal size={20}/><span>更多</span></button></nav>
  </>
}
function MenuSheet(){
  const {r,open}=useUI()
  return <Dialog title="全部功能"><div className="menuNav"><Nav items={Object.keys(pages) as Page[]}/></div>
    <div className="buttonRow"><Button icon={Users} onClick={()=>open('roles')}>角色管理</Button>
      <Button icon={Eye} onClick={()=>open('plan')}>行动推演</Button><Button icon={Globe2} onClick={()=>open('world')}>世界状态</Button>
      <Button icon={BookOpen} onClick={()=>open('bestiary')}>妖兽图鉴</Button><Button icon={ScrollText} onClick={()=>open('chronicle')}>星枢日报</Button><Button icon={Settings2} onClick={()=>open('settings')}>设置与帮助</Button></div>
    <Hint>当前为{r.demo?'本地演练':'正式服'} · {person(r)} · {currentZone(r)}</Hint>
  </Dialog>
}
function Me(){
  const {r,game,open,form,go}=useUI()
  const m=r.look.me
  return <Dialog title="修士道籍" wide>
    <div className="author"><Portrait n={r.face} size={58}/><div><strong>{person(r)} · {text(m.realm)}</strong><small>{statusOf(r)}</small></div><Copy label="复制编号" value={r.id}/></div>
    <div className="buttonRow"><Button kind="primary" onClick={()=>go('train')}>修行</Button><Button onClick={()=>open('health')}>伤势与状态</Button><Button onClick={()=>open('roles')}>切换角色</Button><Button onClick={()=>open('lookup',{id:r.id})}>查看完整资料</Button><Button onClick={()=>form('account/profile')}>编辑道籍</Button><Button onClick={()=>form('account/rename')}>更名</Button></div>
    <FacePicker face={r.face} set={n=>game.avatar(r.key,n)}/>
    <Title>当前状态</Title><Details data={m}/><Raw data={r.look} label="角色与现场快照"/>
  </Dialog>
}
function Settings(){
  const {game,open,r,notify,switchTo}=useUI()
  const [dense,set]=useState(stored('large')==='1')
  const [quiet,reduce]=useState(stored('quiet')==='1')
  const [reset,ask]=useState(false)
  const direct=location.hostname==='xian.orzi.me'||location.protocol.endsWith('extension:')
  return <Dialog title="设置与帮助">
    <div className="rowBetween"><h3>《星枢仙界》官方开源网页客户端 · 云游录</h3><Tag>1.2.0</Tag></div>
    <p className="note">协议 v{protocol} · {direct?'官网直连':location.protocol==='file:'?'单文件演练':'同源接入'} · {r.demo?'本地示例':r.snap.version}</p>
    <label className="setting"><span>前台自动刷新<small>当前正式角色接收实时推送，断线时轮询。隐藏页面即暂停。</small></span><input type="checkbox" checked={game.auto} onChange={()=>game.toggle()}/></label>
    <label className="setting"><span>技术模式<small>显示原始数据，允许为未列出的对象手填编号。</small></span><input type="checkbox" checked={game.technical} onChange={()=>{game.technical=!game.technical;save('technical',game.technical?'1':'0');game.changed()}}/></label>
    <label className="setting"><span>加大正文字号</span><input type="checkbox" checked={dense} onChange={()=>{save('large',!dense?'1':'0');set(!dense);game.changed()}}/></label>
    <label className="setting"><span>减少动效</span><input type="checkbox" checked={quiet} onChange={()=>{save('quiet',!quiet?'1':'0');reduce(!quiet);game.changed()}}/></label>
    <div className="buttonRow"><Button onClick={()=>open('roles')}>角色管理</Button><Button onClick={()=>open('login',{tab:'vault'})}>本机凭证库</Button><Button onClick={()=>open('world')}>连接诊断</Button>
      {r.demo&&<Button onClick={()=>ask(!reset)}>重置演练</Button>}</div>
    {reset&&<><Hint>清空示例角色的活动和回执，已接入的正式角色不受影响。</Hint><Button kind="danger" onClick={()=>{game.reset();switchTo(game.current)}}>确认重置</Button></>}
    <h3>常用操作</h3>
    <p className="note">在「此间」点场景标记或周遭列表查看对象。点头像可看角色完整数据。在「指挥」中选择自己的其他角色，预览后统一下令。</p>
    <Line label="键盘">1–8 切换主栏 · M 地图 · Q 妖兽图鉴 · F 全景 · C 私信 · I 行囊 · T 指挥 · R 刷新 · Esc 返回</Line>
    <Line label="连接">上次更新 {clock(r.updated)} · {r.demo?'演练数据':r.invalid?'凭证失效':r.warning?'待检查':'正常'}</Line>
    <Resources/>
    <p className="note">感谢原版云游录与星枢观景台的创作者。</p>
    <small className="muted">画面为原创场景示意。游戏规则、资源、交易和战斗由星枢仙界服务器结算。</small>
  </Dialog>
}
function World(){
  const {game,open}=useUI()
  const {busy,snap:value,error}=game.publicView
  useEffect(()=>{void game.publicSnapshot()},[game])
  const reload=()=>void game.publicSnapshot(true)
  const events=usePages(list(value?.events),8)
  return <Dialog title="正式服公开世界" wide footer={<><Button onClick={reload} icon={RefreshCw}>重新连接</Button><Button kind="primary" icon={LogIn} onClick={()=>open('login')}>接入角色</Button></>}>
    {busy||(!value&&!error)?<Busy label="正在连接 xian.orzi.me…"/>:error?<Hint bad>{error}</Hint>:<>
      <Hint>已连接 · v{value?.version} · {value?.world_time} · 在世 {value?.population} 人</Hint>
      <Atlas publicSnap={value}/>
      <Raw data={value?.conservation} label="世界账本"/>
      <Title>天下动态</Title>{events.items.map(o=><Line key={o.id} label={text(o.at)}>{text(o.summary)}</Line>)}<Pager state={events} label="天下动态翻页"/>
    </>}
  </Dialog>
}
function Chronicle(){
  const {game,r}=useUI()
  const [hours,set]=useState(24)
  const {busy,value,error}=useRequest(signal=>game.read(r.key,'chronicle',{hours},signal),[hours])
  return <Dialog title="星枢日报" wide>
    <Hours value={hours} set={set}/>
    {busy?<Busy/>:error?<Hint bad>{error}</Hint>:<Details data={value}/>}
  </Dialog>
}
function Lookup({id='',manual=false}:{id?:string;manual?:boolean}){
  const {r,game,form}=useUI()
  const [draft,set]=useState(id),[target,choose]=useState<string|undefined>(manual?undefined:id),[page,turn]=useState(1)
  const {value,busy,error,reload}=useRequest(signal=>target==null?Promise.resolve(null):game.read(r.key,'look',{all:1,target,page},signal),[r.key,target,page])
  const pages=Number(value?.vault_items_pages||value?.vault_pages||(!target&&value?.pages)||1)
  const more=pages>page||value?.vault_items_more||Object.values(value?.more||{}).some(n=>Number(n)>0)
  return <Dialog title={!manual&&!id?'完整观测':'查看对象'} wide>
    {target===undefined?<Picker f={{key:"target",kind:"lookup",label:"查找对象",hint:"可找同地修士、场所、物品、契约或功法。"}} value={draft} set={id=>{set(id);if(id){choose(id);turn(1)}}}/>:<div className="buttonRow"><Button kind="tiny" icon={Search} onClick={()=>{set('');choose(undefined)}}>查找对象</Button>{!!target&&<Button kind="tiny" onClick={()=>{choose('');turn(1)}}>完整观测</Button>}</div>}
    {busy?<Busy/>:error?<><Hint bad>{error}</Hint><Button onClick={reload}>重新读取</Button>{page>1&&<Button onClick={()=>turn(page-1)}>上一页</Button>}</>:value&&<>
      {!!target&&<Button icon={Eye} kind="tiny" onClick={()=>form('look',{target})}>进一步探查</Button>}
      <Details data={value}/>
      {(more||page>1)&&<div className="pagination"><Button kind="tiny" disabled={page===1} onClick={()=>turn(page-1)}>上一页</Button>第 {page}{pages>1?' / '+pages:''} 页<Button kind="tiny" disabled={!more} onClick={()=>turn(page+1)}>下一页</Button></div>}
    </>}
  </Dialog>
}
function Overlay({layer}:{layer:Layer}){
  const p=layer.props
  const {r,form,go}=useUI()
  switch(layer.kind){
    case 'menu':return <MenuSheet/>
    case 'resources':return <Dialog title="官方资源"><Resources/></Dialog>
    case 'settings':return <Settings/>
    case 'login':return <Connect tab={p.tab}/>
    case 'world':return <World/>
    case 'me':return <Me/>
    case 'vacancies':return <Vacancies/>
    case 'bestiary':return <Bestiary id={p.id} zone={p.zone}/>
    case 'health':return <HealthDetails/>
    case 'roles':return <RoleList/>
    case 'wards':return <Wards/>
    case 'chronicle':return <Chronicle/>
    case 'scene':return <Panorama/>
    case 'battleReceipt':return <Dialog title="战斗回执" wide><ResultCard saved={p.receipt}/><Raw data={p.data}/></Dialog>
    case 'details':return <Dialog title={String(p.title||'详情')} wide>{p.lead&&<p className="lead">{p.lead}</p>}{p.reply&&<Button onClick={()=>go('chat',{channel:'dm',to:p.reply,toName:p.toName})}>私信回应</Button>}<Details data={p.data}/></Dialog>
    case 'travel':return <Travel id={p.id}/>
    case 'form':return <ActionForm path={p.path} values={p.values}/>
    case 'plan':return <Planner initial={p}/>
    case 'confirm':return <Confirm cmd={p.cmd}/>
    case 'break':return <BreakPreview cmd={p.cmd}/>
    case 'lookup':return <Lookup {...p}/>
    case 'target':return <ObjectInfo o={p.o} type={p.type}/>
    case 'contract':return <Contract ct={p.ct}/>
    case 'shop':return <Shop o={p.o}/>
    default:return null
  }
}
const screens:Record<Page,React.ComponentType>={home:Home,map:Atlas,train:Training,bag:Bag,make:Craft,market:Market,org:Organizations,combat:Combat,chat:Chat,team:Team,feed:()=> <Feed full/>}
export class Guard extends React.Component<React.PropsWithChildren,{error:boolean}>{
  state={error:false}
  static getDerivedStateFromError(){return {error:true}}
  render(){return this.state.error?<div className="card pad"><Hint bad>这部分数据暂时无法显示。可刷新当前角色后再试。</Hint><Button onClick={()=>this.setState({error:false})}>重新显示</Button></div>:this.props.children}
}
export function App(){
  useSyncExternalStore(game.subscribe,game.version,game.version)
  const [page,setPage]=useState<Page>('home'),[opts,setOpts]=useState<Data>({})
  const [stack,layers]=useState<Layer[]>([])
  const [toast,show]=useState<{message:string;error:boolean}>()
  const [syncing,wait]=useState(false)
  const uid=useRef(0),timer=useRef(0)
  const r=game.role,key=r.key,panel=panels[page]
  const notify=(message:string,error=false)=>{clearTimeout(timer.current);show({message,error});timer.current=window.setTimeout(()=>show(undefined),error?6200:3400)}
  const close=()=>layers([])
  const back=()=>layers(s=>s.slice(0,-1))
  const open:UI['open']=(kind,props={})=>{
    if(key!==game.current)return
    const layer={kind,props,key,uid:++uid.current}
    layers(s=>[...s,layer])
  }
  function go(p:Page,options:Data={}){
    if(game.sending){notify('请先等待本轮下令完成或停止余下指令。',true);return}
    close();setPage(p);setOpts({...options,visit:++uid.current})
    window.scrollTo({top:0,behavior:'instant'})
    const host=document.getElementById('yunyou')
    if(host?.shadowRoot)host.scrollTop=0
  }
  function switchTo(k:string){
    if(game.sending||game.busy.size){notify('指令正在执行，请等候回执。',true);return}
    if(!game.has(k)){notify('该角色已经断开。',true);return}
    game.choose(k);go('home')
  }
  const refresh=async()=>{
    if(syncing)return
    wait(true)
    try{
      const updated=await game.sync(key,panel)
      if(updated&&key===game.current)notify(r.demo?'演练视图已更新。接入角色可同步正式服。':'角色状态已更新。')
    }catch(e){if(key===game.current)notify(errText(e),true)}
    finally{wait(false)}
  }
  useEffect(()=>{
    if(r.demo||r.invalid)return
    const sync=(delta=true)=>game.sync(key,panel,delta).catch(()=>{})
    if(r.panel!==panel||Date.now()-r.updated>5000)sync(false)
    const visible=()=>{if(!document.hidden&&game.auto&&Date.now()-r.updated>5000)sync()}
    const ticker=setInterval(()=>{if(!document.hidden&&game.auto&&!game.sending)sync()},r.look.combat?5000:18000)
    document.addEventListener('visibilitychange',visible)
    return ()=>{clearInterval(ticker);document.removeEventListener('visibilitychange',visible)}
  },[key,panel,!!r.look.combat,game.auto,!!r.invalid])
  useEffect(()=>{
    if(r.demo||r.invalid||!game.auto)return
    let stop:(()=>void)|undefined
    const leave=()=>{stop?.();stop=undefined}
    const visible=()=>{if(document.hidden)leave();else stop??=game.listen(key)}
    visible()
    document.addEventListener('visibilitychange',visible)
    window.addEventListener('pagehide',leave)
    window.addEventListener('pageshow',visible)
    return ()=>{
      leave()
      document.removeEventListener('visibilitychange',visible)
      window.removeEventListener('pagehide',leave)
      window.removeEventListener('pageshow',visible)
    }
  },[key,game.auto,!!r.invalid])
  useEffect(()=>{
    const locked=stack.length>0
    if(!locked)return
    document.body.classList.add('yy-modal-open')
    return ()=>{document.body.classList.remove('yy-modal-open')}
  },[stack.length>0])
  useEffect(()=>{
    const fn=(e:KeyboardEvent)=>{
      if(e.ctrlKey||e.altKey||e.metaKey||stack.length||e.repeat||game.sending)return
      const target=e.composedPath()[0] as HTMLElement
      if(target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target?.tagName))return
      const k=e.key.toLowerCase()
      if(k==='q')open('bestiary')
      if(k==='f')open('scene')
      if(k==='c')go('chat',{channel:'dm'})
      if(k==='r')refresh()
      if(k==='m')go('map')
      if(k==='i')go('bag')
      if(k==='t')go('team')
      if(k==='?')open('settings')
      if(/^[1-8]$/.test(k))go(nav[Number(k)-1])
    }
    window.addEventListener('keydown',fn)
    return ()=>window.removeEventListener('keydown',fn)
  })
  const ctx:UI={game,r,page,opts,stack,go,open,back,close,notify,switchTo,confirm:cmd=>open('confirm',{cmd:['fight','move','use'].includes(cmd.path)?{...cmd,roundKey:cmd.roundKey??roundKey(r.look.combat)}:cmd}),form:(path,values={})=>open('form',{path,values}),target:(o,type)=>open('target',{o,type})}
  const Screen=screens[page]
  const expanded=page==='map'||page==='team'
  return <Ctx.Provider value={ctx}>
    <div className={'app'+(stored('quiet')==='1'?' quiet':'')+(stored('large')==='1'?' large':'')} data-page={page}>
      <Header refresh={refresh} syncing={syncing}/>
      <div className={'frame'+(expanded?' expanded':'')}>
        <aside className="side left"><Profile/><Allies/><WorldMeta/></aside>
        <main>
          {page==='home'&&r.demo&&<Welcome/>}
          <div className="mobileOnly"><HealthBar/></div>
          {r.look.combat&&page!=='combat'&&page!=='home'&&<div className="warning"><Flag size={15}/><span>正在交锋 · 第 {r.look.combat.round} 轮</span><Button kind="tiny" onClick={()=>go('combat')}>回到战场</Button></div>}
          {r.warning&&<div className="warning"><AlertCircle size={17}/><span>{r.warning}</span><Button kind="tiny" onClick={r.invalid?()=>open('login'):refresh}>{r.invalid?'重新接入':'刷新'}</Button></div>}
          {page!=='home'&&<div className="backHome"><button onClick={()=>go('home')}><ChevronLeft size={16}/>{currentZone(r)}</button><button onClick={()=>open('menu')}>全部功能 <ChevronRight size={14}/></button></div>}
          {!stack.length&&<CatalogNotice/>}
          <Guard key={key+page}><Screen key={page==='chat'||page==='org'?opts.visit:page}/></Guard>
        </main>
        {!expanded&&page!=='org'&&<aside className="side right"><Guard key={key+'side'}>{page==='feed'?<Neighbors/>:<Feed/>}{page==='chat'?<Neighbors/>:<Chat compact/>}</Guard></aside>}
        {expanded&&<aside className="side right"><Guard key={key+'side2'}><Neighbors/><Feed/></Guard></aside>}
      </div>
      {stack.filter(l=>l.key===key).map(layer=><Guard key={layer.uid}><Overlay layer={layer}/></Guard>)}
      {toast&&<button role="status" className={'toast'+(toast.error?' error':'')} onClick={()=>show(undefined)}>{toast.error?<AlertCircle size={18}/>:<Check size={18}/>}<span>{toast.message}</span><X size={15}/></button>}
    </div>
  </Ctx.Provider>
}
