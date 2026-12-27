import {useEffect,useRef,useState} from 'react'
import {AlertTriangle,ArrowRight,Check,CheckCheck,ChevronRight,CircleDot,Eye,Flag,KeyRound,LockKeyhole,LogIn,LogOut,MapPin,Plus,RefreshCw,ShieldCheck,Trash2,UserPlus,Users,WifiOff,X} from 'lucide-react'
import {type Data,type Command,type Role,type Report,clock,currentZone,display,errText,fmt,getZone,isSafe,list,person,statusOf,text,uniqueId} from './model'
import {Button,Busy,Copy,Details,Dialog,Empty,Field,Hint,IconBtn,Line,Portrait,Raw,Row,SearchBox,Tabs,Tag,Title,Choices,Pager,usePages,useRequest,useUI} from './ui'
import {roundKey} from './practice'
import {Picker} from './Forms'
import {command} from './commands'

export function Connect({tab='login'}:{tab?:string}){
  const {r,game,open,switchTo,notify}=useUI()
  const [view,choose]=useState(tab)
  const [token,type]=useState(''),[pass,setPass]=useState(''),[repeat,check]=useState('')
  const [pending,wait]=useState(false),[failure,fail]=useState('')
  const [face,select]=useState(0)
  const [name,setName]=useState(''),[gender,setGender]=useState('unspecified'),[kind,setKind]=useState('human'),[invite,setInvite]=useState('')
  const [created,show]=useState<Data>(),[recorded,ack]=useState(false)
  const [replace,permit]=useState(false)
  const [confirmRemove,forget]=useState(false)
  const ok=useRef(false)
  const tabs:[string,string][]=[['login','凭证接入'],['register','注册'],['vault','本机凭证库']]
  function change(next:string){choose(next);fail('');type('');setPass('');check('');permit(false);forget(false)}
  async function submit(e:React.FormEvent){
    e.preventDefault()
    if(ok.current)return
    ok.current=true;wait(true);fail('')
    try{
      if(created){
        const k=await game.connect(created.play_token,face)
        switchTo(k)
        notify('已连接新角色。')
      }else if(view==='login'){
        const k=await game.connect(token,face)
        type('');switchTo(k);notify('已接入 '+person(game.get(k)))
      }else if(view==='register'){
        if(!name.trim())throw new Error('请输入道号。')
        const d=await game.api.register({name:name.trim(),gender,kind,invite_code:invite.trim()})
        setInvite('');show(d)
      }else if(view==='unlock'||view==='vault'&&game.vaultExists&&!replace){
        const {succeeded,errors}=await game.unlock(pass)
        if(!succeeded.length)throw new Error(errors.join(' / ')||'凭证库没有记录。')
        if(errors.length){fail('已接入 '+succeeded.length+' 个角色。以下未能接入 · '+errors.join(' / '));changeAfterPartial();return}
        switchTo(succeeded[0]);notify('已接入 '+succeeded.length+' 个角色。')
      }else{
        if(pass!==repeat)throw new Error('两次口令不一致。')
        await game.keep(pass);change('vault');notify('已加密保存当前正式角色。')
      }
    }catch(e){fail(errText(e))}
    finally{wait(false);ok.current=false}
  }
  function changeAfterPartial(){setPass('');check('')}
  const saving=!game.vaultExists||replace
  const noBridge=location.protocol==='file:'||location.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  return <Dialog title={created?'请立即备份凭证':'接入星枢仙界'} locked={pending||!!created&&!recorded}>
    {noBridge?<Hint bad>单文件预览仅供离线演练。请使用随包启动程序或官网直连版接入。</Hint>:<form onSubmit={submit}>
      {!created&&<Tabs items={tabs} active={view} onChange={k=>{if(!pending)change(k)}}/>}
      {created?<div className="sectionStack">
        <Hint bad>凭证只在这里展示一次。请存入个人密码管理器，勿交给他人。</Hint>
        <Line label="角色编号">{created.actor_id}</Line>
        {['play_token','owner_token'].filter(k=>created[k]).map(k=><div className="secret" key={k}><b>{k==='play_token'?'游玩凭证':'主人凭证'}</b><Copy value={created[k]}/><code>{created[k]}</code></div>)}
        <label className="check"><input type="checkbox" checked={recorded} onChange={e=>ack(e.target.checked)}/>我已经妥善备份全部凭证</label>
        <Button kind="primary full" type="submit" disabled={!recorded} loading={pending}>使用游玩凭证进入</Button>
      </div>:view==='login'?<>
        <p className="note">使用自己的游戏凭证接入 xian.orzi.me。每次添加一个角色，可随时切换。</p>
        <Field name="游玩凭证" tip="平时请用游玩凭证。管理名下角色时才需要主人凭证，邀请码只供注册。">
          <input required autoCapitalize="none" autoCorrect="off" autoComplete="off" type="password" placeholder="粘贴游玩凭证或主人凭证" value={token} onChange={e=>type(e.target.value)}/>
        </Field>
        <FacePicker face={face} set={select}/>
        <Hint>默认仅保存在本页内存，刷新即断开。连接后可在「本机凭证库」中选择加密保存。仅在信任的设备和服务上接入。</Hint>
        <Button type="submit" kind="primary full" loading={pending} icon={LogIn}>验证并接入角色</Button>
        {game.vaultExists&&<Button className="full" icon={KeyRound} onClick={()=>change('vault')}>解锁已有角色</Button>}
        <button type="button" className="textBtn centered" onClick={()=>open('world')}>先查看正式服公开世界 <ChevronRight size={14}/></button>
      </>:view==='register'?<>
        <Hint>这里会在正式服创建角色。邀请码由官方发放，使用后可能失效。已有角色请用原凭证接入。</Hint>
        <Field name="道号"><input required value={name} onChange={e=>setName(e.target.value)} placeholder="输入新角色道号" autoComplete="off"/></Field>
        <div className="formGrid">
          <Choices label="道籍" active={gender} onChange={setGender} items={[["unspecified","隐匿"],["male","男修"],["female","女修"]]}/>
          <Choices label="持有方式" active={kind} onChange={setKind} items={[["human","自行持有"],["ai","可绑定主人"]]}/>
        </div>
        <Field name="邀请码" tip="若服务器未开启邀请可留空。断线请保留本页，使用相同参数重试。"><input type="password" autoComplete="off" value={invite} onChange={e=>setInvite(e.target.value)}/></Field>
        <label className="check"><input type="checkbox" required/>我确认要在正式服创建角色，并会单独备份凭证</label>
        <Button type="submit" icon={UserPlus} kind="primary full" loading={pending}>正式注册</Button>
      </>:<>
        <p className="note">只在本浏览器加密保存。换设备、清空浏览数据或忘记口令后需用原凭证重新接入。请在别处保留备份。</p>
        {saving?<>
          {!game.live.length?<Empty extra={<Button onClick={()=>change('login')}>添加角色</Button>}>尚未接入正式角色</Empty>:<>
          <Hint>{replace?'将替换旧存档，仅保留以下正式角色。':'将保存以下正式角色。'}{game.live.map(person).join('、')}</Hint>
          {game.live.some(a=>a.look.me.is_owner_token)&&<Hint bad>当前包含主人凭证。建议切换到游玩凭证后再保存。</Hint>}
          <Field name="独立解锁口令"><input type="password" autoComplete="new-password" minLength={8} required placeholder="至少 8 位" value={pass} onChange={e=>setPass(e.target.value)}/></Field>
          <Field name="再次输入口令"><input type="password" autoComplete="new-password" required value={repeat} onChange={e=>check(e.target.value)}/></Field>
          <Button icon={LockKeyhole} kind="primary full" type="submit" loading={pending}>{replace?'确认替换本机存档':'加密保存'}</Button>
          {replace&&<Button onClick={()=>change('vault')}>返回解锁</Button>}</>}
        </>:<>
          <Field name="解锁口令"><input type="password" required autoComplete="off" value={pass} onChange={e=>setPass(e.target.value)}/></Field>
          <Button icon={KeyRound} kind="primary full" loading={pending} type="submit">解锁并接入</Button>
          <div className="buttonRow">{!!game.live.length&&<Button disabled={pending} onClick={()=>{change('vault');permit(true)}}>用当前角色更新存档</Button>}<Button kind="link warn" disabled={pending} onClick={()=>forget(!confirmRemove)}>删除存档</Button></div>
          {confirmRemove&&<><Hint bad>删除存档后无法还原，当前连接仍会保留。</Hint><Button kind="danger" disabled={pending} onClick={()=>{game.forgetVault();change('vault');notify('已移除本机存档。')}}>确认删除本机存档</Button></>}
        </>}
      </>}
      {failure&&<Hint bad>{failure}</Hint>}
    </form>}
  </Dialog>
}

export function FacePicker({face,set}:{face:number;set:(n:number)=>void}){
  return <div className="field"><span>本机头像</span><div className="faces">{Array.from({length:6},(_,i)=><button type="button" aria-label={'头像 '+(i+1)} key={i} aria-pressed={i===face} className={face===i?'chosen':''} onClick={()=>set(i)}><Portrait n={i} size={44}/></button>)}</div></div>
}

export function RoleList(){
  const {r,game,open,close,go,switchTo,notify}=useUI()
  const [remove,setRemove]=useState('')
  const page=usePages(game.live,6)
  return <Dialog title="角色管理" footer={<><Button icon={KeyRound} onClick={()=>open('login',{tab:'vault'})}>本机凭证库</Button><Button kind="primary" icon={Plus} onClick={()=>open('login')}>接入角色</Button></>}>
    <h3>正式角色</h3>
    {!game.live.length&&<p className="note">未接入。每个角色需要自己的游玩凭证。</p>}
    {page.items.map(a=><div key={a.key}><Row name={<>{person(a)} {r===a&&<Tag>当前</Tag>} {a.look.me.is_owner_token&&<Tag tone="gold">主人</Tag>}</>} meta={a.id+' · '+currentZone(a)} left={<Portrait n={a.face}/>} onClick={()=>switchTo(a.key)} right={<IconBtn icon={LogOut} label={'断开'+person(a)} onClick={()=>setRemove(remove===a.key?'':a.key)}/>}/>
      {remove===a.key&&<><Hint>断开会清除本页角色与回执。已另存的凭证库不会自动更新。</Hint><Button kind="danger" onClick={()=>{try{game.remove(a.key);switchTo(game.current)}catch(e){notify(errText(e),true)}}}>确认断开</Button></>}</div>)}
    <Pager label="正式角色翻页" state={page}/>
    {!!game.live.length&&<div className="buttonRow">
      <Button icon={Users} onClick={()=>open('wards')}>名下角色</Button>
      <Button icon={LockKeyhole} onClick={()=>{try{game.lock();switchTo(game.current);notify('已断开全部正式角色。')}catch(e){notify(errText(e),true)}}}>锁定全部</Button>
    </div>}
    <h3>本地演练</h3>
    {game.roles.filter(a=>a.demo).map(a=><Row key={a.key} left={<Portrait n={a.face}/>} name={<>{person(a)} {r===a&&<Tag>当前</Tag>}</>} meta={a.look.me.realm+' · '+statusOf(a)} onClick={()=>switchTo(a.key)}/>)}
    <Button icon={Users} kind="link" onClick={()=>go('team')}>进入多号指挥</Button>
  </Dialog>
}

function WardRow({ward:w,hours}:{ward:Data;hours:number}){
  const {r,open,confirm}=useUI()
  const [editing,edit]=useState(false),[limit,setLimit]=useState(''),[error,fail]=useState('')
  const cap=w.play_daily_limit===-1?'不限':fmt(w.play_daily_limit)+' 石'
  const notes=[w.realm,w.zone_name,w.safety==='safe'?'安全区':w.safety==='wild'?'荒野':'',w.in_combat?'交锋中':'',w.injured_min>0?'负伤余 '+fmt(w.injured_min)+' 分钟':''].filter(Boolean)
  const details=()=>{
    const {letter,highlights,events_count,play_daily_limit,...other}=w
    open('details',{title:text(w.name)+' · 近 '+hours+' 小时',lead:text(letter,''),data:{
      highlights,events_count,play_daily_limit:cap,...other
    }})
  }
  const submit=(e:React.FormEvent)=>{
    e.preventDefault()
    if(!r.look.me.is_owner_token||!w.id)return
    try{
      const cmd=command('account/limit',{target_id:w.id,limit},r)
      fail('')
      confirm({...cmd,title:'调整'+text(w.name)+'的限额 · '+(cmd.body.limit===-1?'不限':fmt(cmd.body.limit)+' 石/日')})
    }catch(e){fail(errText(e))}
  }
  return <Row name={text(w.name)} onClick={details} meta={<>{notes.join(' · ')}<br/>
    今日流转 {fmt(w.play_daily_used)} 石 / {cap} · 查看家书与行迹</>}
    right={r.look.me.is_owner_token&&w.id?<Button kind="tiny" aria-pressed={editing} onClick={()=>{
      setLimit(String(w.play_daily_limit??''));fail('');edit(!editing)
    }}>{editing?'收起':'限额'}</Button>:null}
    bottom={editing&&r.look.me.is_owner_token?<form onSubmit={submit}>
      <Field name={text(w.name)+' · 每日灵石流转限额'} tip="以灵石为单位，填 -1 表示不限。">
        <input type="number" min={-1} step={1} required value={limit} onChange={e=>setLimit(e.target.value)}/>
      </Field>
      <div className="buttonRow"><Button onClick={()=>setLimit('-1')}>不限</Button><Button type="submit" kind="primary">核对操作</Button></div>
      {error&&<Hint bad>{error}</Hint>}
    </form>:null}/>
}

export function Wards(){
  const {game,r,form}=useUI()
  const [hours,set]=useState(24)
  const [code,show]=useState(''),[waiting,wait]=useState(false),[failure,fail]=useState('')
  const {value,busy,error,reload}=useRequest(signal=>r.demo?Promise.resolve(null):game.read(r.key,'account/wards',{hours},signal),[r.key,hours])
  const page=usePages(list(value?.wards),5,r.key+hours)
  async function create(){
    if(waiting||!r.look.me.can_bind_code)return
    wait(true);fail('');show('')
    try{
      const result=await game.execute(r.key,{path:'account/bind-code',title:'生成认主暗号',body:{}})
      const next=result.data?.bind_code||result.data?.code
      if(!result.ok)fail(result.message)
      else if(!next)fail('未收到认主暗号，请核对角色状态。')
      else show(next)
    }
    catch(e){fail(errText(e))}finally{wait(false)}
  }
  return <Dialog title="名下角色" seal={person(r)} wide locked={waiting}>
    <Hint>游玩凭证可查看简报，绑定角色、调整限额需主人凭证。指挥角色时仍需接入各自的凭证。</Hint>
    {r.demo?<p>请先切换到已连接的正式角色。</p>:<>
      <Title right={<IconBtn icon={RefreshCw} label="刷新简报" onClick={reload} disabled={busy}/>}>门下简报</Title>
      <Choices label="统计范围" active={String(hours)} onChange={v=>set(+v)} items={[1,6,12,24,48,72,168].map(n=>[String(n),n===168?'7 天':n+' 小时'])}/>
      {busy?<Busy/>:error?<Hint bad>{error}</Hint>:page.total?<>{page.items.map(w=>
        <WardRow key={w.id} ward={w} hours={value?.window_hours??hours}/>)}
        <Pager label="名下角色翻页" state={page}/></>:<Empty>暂无绑定角色</Empty>}
      {r.look.me.is_owner_token&&<Button onClick={()=>form('account/bind-owner')}>使用认主暗号绑定</Button>}
      {r.look.me.can_bind_code&&<Button loading={waiting} onClick={create}>生成认主暗号</Button>}
      {code&&<><Hint>认主暗号生成后 30 分钟内有效。请仅交给要绑定的主人。</Hint>
        <div className="secret">角色编号 {r.id} <Copy value={r.id}/></div>
        <div className="secret">认主暗号 {code} <Copy value={code}/></div></>}
      {failure&&<Hint bad>{failure}</Hint>}
    </>}
  </Dialog>
}

const options:Record<string,string>={meditate:'集体打坐',stop:'集体收功',guard:'护卫指定角色',release:'解除护卫',move:'一同赶路',study:'观照天地',temper:'淬体',defend:'各自守御',take:'同地采集'}
type Entry={key:string;cmd:Command;zoneId:string;preview?:Data;skip?:string}
export function Team(){
  const {r,game,open,notify,switchTo}=useUI()
  const [action,set]=useState('meditate')
  const [leader,lead]=useState(r.id),[dest,target]=useState(''),[pool,resource]=useState('')
  const [selection,choose]=useState<string[]>(game.allies.filter(a=>!a.invalid&&a!==r).map(a=>a.key))
  const [pending,wait]=useState(false),[plan,review]=useState<Entry[]>(),[reports,collect]=useState<Report[]>([]),[running,send]=useState(false)
  const [done,finish]=useState(false),[ack,agree]=useState(false)
  const ctl=useRef<AbortController|null>(null),gate=useRef(false)
  useEffect(()=>()=>ctl.current?.abort(),[])
  function change(k:string){
    set(k);review(undefined);collect([]);finish(false);agree(false)
  }
  const allies=game.allies
  const leaders=usePages(allies,6)
  const page=usePages(allies,6),previewPage=usePages(plan||[],6,action)
  const allow=(a:Role)=>!a.invalid&&!(action==='guard'&&a.id===leader)
  const selected=allies.filter(a=>allow(a)&&selection.includes(a.key))
  const poolList=list(r.look.here.pools).filter(p=>p.type==='resource')
  async function syncAll(){
    wait(true)
    let errors=0
    for(const a of allies){try{await game.sync(a.key)}catch{errors++}}
    wait(false)
    notify(errors?'有 '+errors+' 个角色未刷新，请检查凭证和网络。':'角色状态已更新。',!!errors)
  }
  async function prepare(){
    if(gate.current||!selected.length)return
    if(action==='move'&&!r.snap.zones[dest]){notify('请先选择目标地域。',true);return}
    if(action==='take'&&!pool){notify('请先选择当前采点。',true);return}
    gate.current=true;wait(true);collect([]);finish(false);agree(false)
    const next:Entry[]=[]
    try{
      for(const a of selected){
        let cmd:Command={path:'train',body:{action},title:options[action]}
        if(['guard','release','defend'].includes(action))cmd={path:'fight',title:options[action],body:{mode:action==='defend'?'defend':'guard',target_id:action==='release'?'stop':action==='defend'?a.id:leader}}
        if(action==='move')cmd={path:'move',title:'前往'+getZone(r,dest),body:{dest},successPage:'home'}
        if(action==='take')cmd={path:'take',title:'采集一份',body:{target_id:pool,qty:1}}
        const e:Entry={key:a.key,zoneId:a.look.zone.id,cmd}
        try{
          if(!a.demo)await game.sync(a.key,'here')
          e.zoneId=a.look.zone.id
          if(cmd.path==='fight'||cmd.path==='move')cmd.roundKey=roundKey(a.look.combat)
          if(action==='defend'&&!a.look.combat)e.skip='未处于交锋中'
          if(action==='release'&&a.look.combat)e.skip='战时请在斗法界面操作'
          if(action==='guard'&&allies.find(b=>b.id===leader)?.look.zone.id!==a.look.zone.id)e.skip='未与保护对象同域'
          if(action==='take'&&!list(a.look.here.pools).some(p=>p.id===pool&&p.stock!==0))e.skip='当前看不到该采点或余量不足'
          if(action==='move'){
            if(a.look.zone.id===dest)e.skip='已经到达'
            else{
              e.preview=await game.preview(a.key,'move',{dest})
              if(!e.preview.ready||!list(e.preview.route).length)e.skip=e.preview.note||'无法直达'
            }
          }
        }catch(err){e.skip=errText(err)}
        next.push(e)
      }
      review(next)
    }finally{wait(false);gate.current=false}
  }
  async function execute(){
    if(!plan||gate.current||done)return
    gate.current=true;send(true)
    ctl.current=new AbortController()
    try{
      await game.dispatch(plan.filter(e=>!e.skip),res=>collect(prev=>[...prev,res]),ctl.current.signal)
      finish(true)
    }catch(e){notify(errText(e),true)}
    finally{send(false);gate.current=false}
  }
  const valid=plan?.filter(e=>!e.skip)||[]
  return <div className="sectionStack">
    <section className="card pad team">
      <Title icon={Users} right={<Button icon={Plus} kind="tiny" onClick={()=>open('login')} disabled={running||pending}>添加角色</Button>}>多号指挥</Title>
      <Hint>{r.demo?'正在演练。三个示例角色只在本页生效。':'仅操作已接入的自有角色。每个角色使用自己的凭证、精力和库存。'} 每次只执行一轮，不自动重复。</Hint>
      {!plan?<fieldset disabled={pending||running}>
        <div className="rowBetween"><h3>选择执行角色</h3><div className="inline">
          <button type="button" className="textBtn" onClick={()=>choose(selected.length===allies.filter(allow).length?[]:allies.filter(allow).map(a=>a.key))}>{selected.length&&selected.length===allies.filter(allow).length?'全不选':'全选'}</button>
          <IconBtn label="刷新全部角色" icon={RefreshCw} onClick={syncAll}/></div></div>
        {page.items.map(a=><div className={'teamRow'+(allow(a)&&selection.includes(a.key)?' selected':'')} key={a.key}><label><input type="checkbox" aria-label={'选择'+person(a)} disabled={!allow(a)} checked={allow(a)&&selection.includes(a.key)} onChange={e=>choose(e.target.checked?[...selection,a.key]:selection.filter(k=>k!==a.key))}/>
          <Portrait n={a.face}/><div><b>{person(a)} {a===r&&<Tag>当前</Tag>}</b><small>{currentZone(a)} · {statusOf(a)} · 精力 {fmt(a.look.me.stamina)}</small></div></label>
          <button type="button" onClick={()=>a===r?open('me'):switchTo(a.key)} className="textBtn">{a===r?'详情':'切换'}</button></div>)}
        <Pager state={page} label="指挥角色翻页"/><h3>下达指令</h3>
        <div className="orderGrid">{Object.entries(options).map(([k,t])=><button className={k===action?'selected':''} key={k} onClick={()=>change(k)}>{t}</button>)}</div>
        {action==='guard'&&<><Choices label="保护对象" tip={'已选 '+(allies.find(a=>a.id===leader)?.look.me.name||'无')+' · 仅同域角色可护卫。跨域随行还受精力和活跃时间限制。'} active={leader} onChange={lead} items={leaders.items.map(a=>[a.id,<><Portrait n={a.face} size={30}/>{person(a)} · {currentZone(a)}</>])}/><Pager state={leaders} label="保护对象翻页"/></>}
        {action==='move'&&<Picker f={{key:'dest',kind:'zone',label:'共同目的地'}} value={dest} set={target}/>}
        {action==='take'&&<Picker f={{key:'pool',kind:'resource',label:'当前采点',hint:'每位角色采一份，以服务器逐次结算为准。'}} value={pool} set={resource}/>}
        <Button kind="primary full" icon={Eye} loading={pending} disabled={!selected.length} onClick={prepare}>预览指令 · {selected.length} 人</Button>
      </fieldset>:<>
        <div className="rowBetween"><h3>{options[action]}</h3><Tag>{valid.length} 人可执行</Tag></div>
        {previewPage.items.map(e=>{
          const a=game.has(e.key)?game.get(e.key):null
          const report=reports.find(o=>o.key===e.key)
          return <div className="dispatch" key={e.key}><Row left={<Portrait n={a?.face}/>} name={a?person(a):'已断开'} meta={[a&&currentZone(a),e.cmd.body.dest&&' → '+getZone(r,e.cmd.body.dest),action==='guard'?allies.find(b=>b.id===leader)?.look.me.name:action==='take'?poolList.find(p=>p.id===pool)?.name:null,e.preview?.note,e.skip,report?.message].filter(Boolean).join(' · ')} right={<Tag tone={report&&!report.ok?'red':e.skip?'gold':''}>{report?(report.pending?'待结算':report.ok?'完成':report.unknown?'待核对':'失败'):e.skip?'跳过':done?'未发送':'待执行'}</Tag>}/>{e.preview&&<Button kind="link" onClick={()=>open('details',{title:'行程与风险',data:e.preview})}>查看行程与风险</Button>}{report?.data&&<Button kind="link" onClick={()=>open('details',{title:'操作回执',data:report.data})}>查看回执</Button>}</div>
        })}
        <Pager state={previewPage} label="指令翻页"/>
        {done?<Hint>已完成 {reports.filter(a=>a.ok&&!a.pending).length} 个，待结算 {reports.filter(a=>a.pending).length} 个，失败或待核对 {reports.filter(a=>!a.ok).length} 个，未执行 {plan.length-reports.length} 个。</Hint>:<>
          <Hint bad>将依次执行。中止仅取消尚未发送的指令，已执行的操作不能回滚。{action==='move'?'移动会收功，荒野可能遇袭。':''}</Hint>
          <label className="check"><input type="checkbox" checked={ack} disabled={running} onChange={e=>agree(e.target.checked)}/>我已核对各角色和操作</label></>}
        <div className="buttonRow end">{running?<Button kind="danger" onClick={()=>ctl.current?.abort()}>停止余下指令</Button>:<Button onClick={()=>change(action)}>{done?'返回指挥':'返回调整'}</Button>}
          {!done&&<Button kind="primary" icon={CheckCheck} disabled={!valid.length||!ack} loading={running} onClick={execute}>{r.demo?'确认演练':'确认下令'} · {valid.length} 人</Button>}</div>
      </>}
    </section>
    <section className="card pad"><Title icon={ShieldCheck}>授权与管理</Title>
      <div className="buttonRow"><Button onClick={()=>open('roles')}>角色管理</Button><Button onClick={()=>open('wards')}>名下角色</Button><Button onClick={()=>open('login',{tab:'vault'})}>本机凭证库</Button></div></section>
  </div>
}
