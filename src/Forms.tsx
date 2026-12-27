import {useEffect,useRef,useState,useId} from 'react'
import {AlertTriangle,ArrowRight,Check,ChevronDown,Eye,FileText,FlaskConical,Minus,Plus,Save,Send,Trash2,X} from 'lucide-react'
import {type Data,type Command,type Report,display,errText,fmt,getQty,getZone,isSafe,itemSprite,placeSprite,list,person,save,stored,text,tr,seedFace,withoutSecrets} from './model'
import {type FieldSpec,verbs,translate,defaults,fields,command,parseMats,suggestions,rights,modeLabel} from './commands'
import {fieldLines} from './receipts'
import {Art,Button,Busy,Copy,Details,Forming,Dialog,Empty,Field,Hint,IconBtn,Line,Portrait,Raw,Row,SearchBox,Tabs,Tag,Title,labels,Choices,Pager,usePages,useRequest,useUI} from './ui'
import {namesFor,fieldText,describe,lotDescription,optionName} from './names'
import {review} from './review'
import {Journey} from './Map'
import {Bill,Ownership} from './EstateDesk'
import {budget,isEstate,land} from './estate'
import {HarvestPreview} from './Harvest'

import {TradeRequest} from './TradeRequest'
import {Picker} from './Picker'
export {Picker}

import {Materials,Medium,PageRange,Proportions} from './Ingredients'
function Control({f,value,set,org,context,path}:{f:FieldSpec;value:any;set:(v:any,option?:Data)=>void;org?:string;context:Data;path:string}){
  const label=f.label+(f.required?' *':'')
  switch(f.kind){
    case 'select':return <Choices label={label} tip={f.hint} items={[...(!f.required?['']:[]),...(f.choices||[])].map(k=>[k,k?translate(k):'不指定'])} active={value??''} onChange={set}/>
    case 'perms':{
      const current=(value||'').split(',').filter(Boolean)
      return <div className="field wide"><span>{label}</span><div className="choices">{Object.entries(rights).map(([k,title])=><button type="button" aria-pressed={current.includes(k)} key={k} onClick={()=>set((current.includes(k)?current.filter((v:string)=>v!==k):[...current,k]).join(','))}>{title}</button>)}</div><small>{f.hint}</small></div>
    }
    case 'check':return <label className="check"><input type="checkbox" checked={!!value} onChange={e=>set(e.target.checked)}/>{f.label}</label>
    case 'area':return <Field name={label} tip={f.hint} wide><textarea rows={3} required={f.required} value={value??''} onChange={e=>set(e.target.value)}/></Field>
    case 'pages':return <PageRange value={value} set={set}/>
    case 'shape':return <Proportions value={value} set={set}/>
    case 'medium':return <Medium value={value} set={set} fight={path==='fight'}/>
    case 'mats':case 'items':return <Materials path={path} context={context} value={value} set={set} label={f.label} allowDeeds={f.kind==='items'}/>
    case 'wanted':return <TradeRequest key={context.partner_id||''} partner={context.partner_id} items={value||{}} set={set}/>
    case 'text':case 'number':case 'password':return <Field name={label} tip={f.hint}><input autoComplete="off" type={['number','password'].includes(f.kind)?f.kind:'text'} min={f.min} max={f.max} value={value??''} required={f.required} onChange={e=>set(e.target.value)}/></Field>
    default:return <Picker f={f} value={value} set={set} org={org} context={context}/>
  }
}
const help:Record<string,string>={
  train:'不投材料也可修行。回到此间可看修行进度。',
  look:'探查可能消耗精力或物件。普通查看请用「查找对象」。',
  take:'在野外采集要守到完工，离场会中断。拾取、提取和撤阵也使用这项操作。',
  give:'面交请核对双方是否同地。也可以将资产存入有权限的库房。',
  make:'开工即投入材料，定形后收取成品。同名材料可按批次选取。',
  use:'按物品本来的用途使用，或改选其他方式。强行吞服可能有害。',
  move:'选取地域时建议先从山河图查看行程。也可以点选场所进出。',
  fight:'选定目标与招式。登记护卫可随行，战时护卫可替同伴挡伤。',
  contract:'交割物、报酬、期限和地点请逐项核对。',
  trade:'面交提案须双方确认。与商号买卖前请先查看当前报价。',
  'account/rename':'新道号 2 至 18 字。首改免费，此后须持主人凭证，每次 200 石，冷却 7 天。旧名永久保留。',
  join:'请先查看组织名册与当前职权，操作结果由服务器判定。',
  say:'传音仅限游戏内交流，请勿发送凭证、联系方式或私人信息。'
}
export function FormBody({path,v,set,craft=false}:{path:string;v:Data;set:(v:Data)=>void;craft?:boolean}){
  const {r}=useUI()
  const [,id,choices]=verbs[path]
  const change=(k:string,x:any,option?:Data)=>{
    if(k===id&&id){
      const keep:Data={}
      if(path==='make')Object.assign(keep,{mats:v.mats,custom_name:v.custom_name})
      if(path==='fight'&&!['defend','guard'].includes(x)&&!['defend','guard'].includes(v.mode))keep.target_id=v.target_id
      if(path==='use'&&list(r.look.bag).some(o=>o.id===v.item_id))keep.item_id=v.item_id
      if(path==='say'){keep.text=v.text;if(['dm','anonymous_dm'].includes(x)&&['dm','anonymous_dm'].includes(v.channel))keep.target_id=v.target_id}
      if(path==='trade'&&v.partner_id&&v.action?.startsWith('npc_')&&x.startsWith('npc_'))keep.partner_id=v.partner_id
      if(path==='join'&&fields(path,{action:x})[0].kind===fields(path,v)[0].kind&&(x==='join')===(v.action==='join'))keep.org_id=v.org_id
      set(defaults(path,{...keep,[id]:x},r))
    }else set(defaults(path,{...v,...(path==='make'&&v.mode==='copy'&&x&&k==='route'?{manual_id:'',pages:''}:{}),
      ...(path==='make'&&v.mode==='copy'&&x&&k==='manual_id'?{route:'',pages:''}:{}),
      ...(path==='contract'&&k==='contract_id'&&x!==v.contract_id?{ruling_winner:'',item_id:'',witness:!!(option?.terms?.witness||option?.witness)}:{}),
      ...(path==='use'&&k==='item_id'&&v.host_id===x?{host_id:''}:{}),
      ...(path==='make'&&k==='mats'&&v.catalyst&&!x[v.catalyst]?{catalyst:''}:{}),
      ...(path==='join'&&k==='org_id'?{target_id:''}:{}),
      ...(path==='trade'&&k==='partner_id'&&x!==v.partner_id?{want_items:{},goods:'',goodsType:'',item_id:''}:{}),
      ...(path==='trade'&&k==='trade_id'&&v.action==='accept'?{heal:!!option?.heal,inscribe:!!option?.inscribe}:{}),
      ...(path==='trade'&&k==='goods'?{goodsType:option?.goodsType}:{}),
      ...(path==='build'&&k==='name'&&v.kind==='manage'?{link_id:'',demolish:false}:{}),[k]:x},r))
  }
  return <>
    {!!id&&path!=='build'&&<Choices label={craft?'造物方式':'操作方式'} items={choices.map(c=>[c,modeLabel(path,c)])} active={v[id]} onChange={value=>change(id,value)}/>}
    {path==='build'&&<Hint>{v.kind==='org'?'立宗耗 20 精，在场筹备 5 分钟，登记时扣 300 石。':'只选场所可耗 16 精修复。修改门禁、收费或拆除前，请核对产权。'}</Hint>}
    {help[path]&&<p className="note">{help[path]}</p>}
    {path==='train'&&v.action==='test_root'&&<Hint>本地测灵费用为 {fmt(r.look.zone.root_test_cost,'未知')} 灵石，实际按场所结算。</Hint>}
    <FieldPages key={[path,v[id],v.template].join('-')} path={path} v={v} change={change}/>
  </>
}
function FieldPages({path,v,change}:{path:string;v:Data;change:(k:string,x:any,option?:Data)=>void}){
  const [section,switchTo]=useState(0)
  const pageGroups:Record<string,[string,string[]][]>={
    make:[['投料与火候',['mats','fire_mode','separate','manual_id','route','pages']],['器具与成品',['target_key','tool_id','custom_name','base','recast','shape','catalyst','counterfeit']]],
    contract:[['契约内容',['template','item_id','qty','item_key','stones','target_id','hunter_id','arbitrator_id','witness','fertile','min_condition']],['交割与期限',['delivery_zone','ttl_hours','title','note']],['挂牌与费用',['place_id','org_id','org_only','fee_bps']]],
    build:[['场所与管理',['name','entry_policy','venue_fee_bps','link_id','demolish']],['药圃换茬',['crop','root_id','cultivar','mats']]],
    trade:[['交易双方',['partner_id','my_stones','my_qi','heal','inscribe']],['给出物品',['my_items']],['希望收到',['want_stones','want_items']]],
  }
  const specs=fields(path,v)
  const grouped=path==='make'&&v.mode!=='copy'||path==='contract'&&v.action==='offer'||path==='trade'&&v.action==='offer'||path==='build'&&specs.length>4
  const groups=grouped?pageGroups[path].filter(([,keys])=>specs.some(f=>keys.includes(f.key))):[]
  const active=groups[section]||groups[0]
  const shown=active?specs.filter(f=>active[1].includes(f.key)):specs
  return <>{groups.length>1&&<Tabs items={groups.map(([title],i)=>[String(i),title])} active={String(section)} onChange={v=>switchTo(+v)}/>}
    <div className="formGrid">{shown.map(f=><Control key={f.key} path={path} f={f} org={v.org_id} context={v} value={v[f.key]} set={(x,option)=>change(f.key,x,option)}/>)}</div>
  </>
}
function useEditor(path:string,values:Data){
  const {r,confirm,open}=useUI()
  const [v,set]=useState(()=>defaults(path,values,r))
  const [error,fail]=useState('')
  const submit=(e?:React.FormEvent)=>{
    e?.preventDefault()
    try{
      const cmd=command(path,v,r)
      fail('')
      if(path==='train'&&cmd.body.action==='breakthrough')return open('break',{cmd})
      if(path==='move'&&r.snap.zones[cmd.body.dest]&&!cmd.body.sneak&&!cmd.body.focus&&!cmd.body.manual_id)return open('travel',{id:cmd.body.dest})
      confirm(cmd)
    }catch(e){fail(errText(e))}
  }
  return {v,set,error,fail,submit}
}
export function ActionForm({path,values}:{path:string;values:Data}){
  if(path==='build'&&isEstate(values.kind))return <BuildPreview initial={values}/>
  return <CommonForm path={path} values={values}/>
}
function CommonForm({path,values}:{path:string;values:Data}){
  const {r,open}=useUI()
  const {v,set,error,submit}=useEditor(path,values)
  const formId=useId()
  const p=path==='train'&&v.action==='breakthrough'
  return <Dialog title={path==='build'?(v.kind==='org'?'筹备组织':'管理产业'):verbs[path][0]} seal={person(r)} wide footer={<>
    {path==='trade'&&v.partner_id&&<Button onClick={()=>open('lookup',{id:v.partner_id})}>查看对方</Button>}
    {path==='trade'&&v.trade_id&&<Button onClick={()=>open('lookup',{id:v.trade_id})}>核对提案</Button>}
    {path==='join'&&v.org_id&&<Button onClick={()=>open('lookup',{id:v.org_id})}>查看组织</Button>}
    {path==='move'&&r.snap.zones[v.dest]&&<Button onClick={()=>open('travel',{id:v.dest})}>推演行程</Button>}
    <Button type="submit" form={formId} kind="primary" icon={p?Eye:ArrowRight}>{p?'突破预演':'核对操作'}</Button>
  </>}>
    <form onSubmit={submit} id={formId}><FormBody path={path} v={v} set={set}/>{error&&<Hint bad>{error}</Hint>}</form>
  </Dialog>
}

function BuildPreview({initial}:{initial:Data}){
  const {r,back}=useUI()
  const {v,set,error,submit,fail}=useEditor('build',initial)
  const [advanced,show]=useState(false)
  const [zone]=useState(r.look.zone.id)
  const q=budget(r,v),view=land(r),formId=useId()
  const outdated=zone!==r.look.zone.id||v.plot_id&&!q.site||q.extra&&!view.extension
  const blocked=outdated||!!q.problem||q.buy&&(q.total==null||!q.site)||!q.buy&&v.kind!=='stele'&&!q.extra&&(!q.site||q.site.vacant===false)
  const title=q.buy?'购买地契':(q.extra?(v.kind==='garden'?'接建温室药圃':'接建静室'):tr(v.kind))+'预览'
  const change=(key:string,value:any)=>{set({...v,...(key==='crop'&&value!==v.crop?{root_id:''}:{}),[key]:value});fail('')}
  const specs=fields('build',v)
  const controls=(keys:string[])=>specs.filter(f=>keys.includes(f.key)).map(f=>
    <Control key={f.key} path="build" f={f} context={v} value={v[f.key]} set={x=>change(f.key,x)}/>)
  return <Dialog title={title} wide seal={person(r)} footer={<>
    {error&&<span role="alert" className="rust">{error}</span>}
    <Button onClick={back}>返回选址</Button>
    <Button type="submit" kind="primary" form={formId} disabled={!!blocked} icon={ArrowRight}>{q.buy?'核对购地':'核对建造'}</Button>
  </>}>
    {outdated?<Hint bad>位置或地块已变化，请返回分布图重新选址。</Hint>:<form id={formId} onSubmit={e=>{e.preventDefault();if(!blocked)submit()}}>
      <Bill values={v} preview/>
      {!q.site&&!q.extra&&v.kind!=='stele'&&<Hint bad>暂未选定可用地块，请先在分布图选址。</Hint>}
      <Ownership values={v} set={v=>{fail('');set(v)}}/>
      {!q.buy&&<>
        <div className="formGrid">{controls(['name','target_zone'])}</div>
        {v.kind==='garden'&&<><CropPicker v={v} change={change}/><div className="formGrid">{controls(['root_id','cultivar'])}</div></>}
        <Button kind="link" aria-pressed={advanced} onClick={()=>show(!advanced)}>{advanced?'收起营建设置':'门禁、铭文与自选用料'}</Button>
        {advanced&&<>
          <p className="note">留空按工料表自动取材。手选时请配齐全部建材，支持的替代品以服务器为准。</p>
          <div className="formGrid">{controls(['entry_policy','venue_fee_bps','route','charter','mats'])}</div>
        </>}
      </>}
    </form>}
  </Dialog>
}
function CropPicker({v,change}:{v:Data;change:(k:string,x:any)=>void}){
  const {r}=useUI(),crops=land(r).crops
  const page=usePages(Object.entries(crops),6)
  return page.total?<><Choices label="药圃根苗" items={page.items.map(([k,name])=>[k,text(name,tr(k))])}
    active={v.crop||'spirit_herb'} onChange={v=>change('crop',v)} tip="默认种两株同种根苗，自选用料可换一株异种。"/>
    <Pager state={page} label="根苗翻页"/></>:<Picker f={{key:'crop',kind:'key',label:'药圃根苗'}} value={v.crop} set={x=>change('crop',x)}/>
}

function Checklist({field,value,label,names}:{field:string;value:any;label:string;names:Map<string,string>}){
  const rows=field==='target_id'?String(value).split(',').map(id=>describe(id,names)):
    (Array.isArray(value)?value.map(o=>[o.item_id,o.qty]):Object.entries(value)).map(([id,n])=>fieldText('mats',{[id]:n},names))
  const page=usePages(rows,6)
  return <Line label={label}>{page.items.join('、')}<Pager state={page} label={label+'核对翻页'}/></Line>
}
export function Confirm({cmd}:{cmd:Command}){
  const {game,r,back,go,close,notify}=useUI()
  const [pending,wait]=useState(false),[out,set]=useState<Report>(),[ack,agree]=useState(false)
  const guard=useRef(false)
  const zone=useRef(r.look.zone.id)
  const isDanger=!!cmd.risk
  const npc=cmd.path==='trade'&&['npc_buy','npc_sell'].includes(cmd.body.action)
  const check=useRequest(signal=>review(game,r,cmd,signal),[r.key,cmd])
  const quote=useRequest(async signal=>{
    const b=cmd.body
    if(!npc||r.demo)return null
    const shop=await game.read(r.key,'look',{target:b.partner_id},signal)
    const buying=b.action==='npc_buy'
    const key=buying?b.item_key:list(r.look.bag).find(i=>i.id===b.item_id)?.key
    const lot=list(shop.npc_lots).find(o=>(o.id||o.item_id)===b.item_id)
    const bid=shop.npc_lot_bids?.[b.item_id]??shop.npc_bids?.[key]
    const unit=buying?(lot?.unit??shop.npc_shop?.sell_prices?.[key]):bid?.unit
    const limit=buying?(lot?.qty??shop.npc_stock?.[key]):bid?.demand
    if(limit!=null&&b.qty>limit)throw new Error('数量超出商号当前可交易的 '+limit+' 份，请返回调整。')
    if(!Number.isSafeInteger(unit)||unit<=0)throw new Error('商号未对该货报价，请检查商号、货种或原件。')
    return {unit,total:unit*b.qty,limit}
  },[r.key,cmd])
  const send=async()=>{
    if(guard.current||out||check.busy||check.error)return
    guard.current=true;wait(true)
    try{
      if(zone.current!==r.look.zone.id)throw new Error('位置已改变，请重新核对操作。')
      if(npc&&!r.demo&&!quote.value)throw new Error('未取得正式报价。')
      const res=await game.execute(r.key,quote.value?{...cmd,body:{...cmd.body,expected_unit:quote.value.unit}}:cmd)
      if(res.data?.forming||fieldLines(res.data).length){set(res);return}
      if(res.ok&&(res.battleReceipt||r.look.combat||res.data?.round_report||res.data?.beast_ambush?.combat)&&['fight','move','use'].includes(cmd.path)){go('combat');if(!res.battleReceipt)notify(res.message);return}
      if(res.ok&&cmd.successPage){go(cmd.successPage);notify(res.message);return}
      if(res.ok&&cmd.path==='say'){close();notify(res.message);return}
      set(res)
    }catch(e){set({key:r.key,ok:false,message:errText(e)})}
    finally{wait(false);guard.current=false}
  }
  const clean=withoutSecrets(cmd.body)
  const names=namesFor(r,game.allies)
  const specs=fields(cmd.path,cmd.body)
  const more=Object.keys(clean).filter(k=>!['action','mode','channel','kind','preview'].includes(k)&&!(cmd.estimate&&k==='mats')&&!(k==='mats'&&!Object.keys(clean[k]).length)&&!(Array.isArray(clean[k])&&!clean[k].length&&k!=='perms'))
  return <Dialog title={out?(out.ok?'操作回执':out.unknown?'回执待核对':'操作未完成'):'确认操作'} locked={pending} footer={out?<>
    {r.look.combat&&<Button onClick={()=>go('combat')}>查看战场</Button>}
    {!out.ok&&<Button onClick={back}>返回检查</Button>}<Button kind="primary" onClick={close}>完成</Button>
  </>:<><Button disabled={pending} onClick={back}>取消</Button><Button kind={isDanger?'danger':'primary'} loading={pending} disabled={check.busy||!!check.error||isDanger&&!ack||npc&&!r.demo&&!quote.value} onClick={send} icon={Check}>{r.demo?'确认演练':'确认执行'}</Button></>}>
    <div className="author"><Portrait n={r.face} size={46}/><div><strong>{person(r)} · {cmd.title}</strong><small>{r.look.me.realm} · {r.look.zone.name}</small></div><Tag tone={r.demo?'gold':''}>{r.demo?'演练':'正式服'}</Tag></div>
    {out?<><Hint bad={!out.ok}>{out.message}</Hint>{out.data&&<Details data={out.data}/>}</>:<>
      {r.demo&&<p className="note">演练只作用于本页示例，不向正式服发送操作。</p>}
      {more.map(k=>{
        const v=clean[k]
        const label=specs.find(f=>f.key===k)?.label||labels[k]||'补充信息'
        if(['mats','my_items','want_items'].includes(k)||k==='target_id'&&v.includes(','))return <Checklist key={k} field={k} label={label} value={v} names={names}/>
        const human=k==='limit'&&v===-1?'不限':k==='name'&&cmd.body.kind==='manage'?describe(v,names):fieldText(k,v,names)
        return <Line label={label} key={k}>{human}</Line>
      })}
      {cmd.path==='say'&&<Line label="频道">{translate(cmd.body.channel)}</Line>}
      {cmd.estimate&&<Bill values={cmd.body}/>}
      {cmd.path==='take'&&<HarvestPreview body={cmd.body}/>}
      {check.busy?<Busy label="正在核对…"/>:check.error?<><Hint bad>{check.error}</Hint><Button onClick={check.reload}>重新核对</Button></>:check.value&&<Details raw={false} data={check.value}/>}
      {npc&&!r.demo&&(quote.busy?<Busy label="正在向商号询价…"/>:quote.error?<><Hint bad>{quote.error}</Hint><Button onClick={quote.reload}>重新询价</Button></>:quote.value&&<Hint>单价 {quote.value.unit} 石，共 {quote.value.total} 石。当前可交易 {fmt(quote.value.limit)} 份。价格变化将中止交易。</Hint>)}
      {cmd.path==='move'&&(r.look.gathering||r.look.me.cult)&&<Hint bad>移步会中断当前活动。</Hint>}
      {isDanger&&<><Hint bad>{cmd.risk}</Hint><label className="check caution"><input type="checkbox" checked={ack} onChange={e=>agree(e.target.checked)}/>已核对执行角色、目标及后果</label></>}
      <Raw data={clean} label="查看指令参数"/>
    </>}
  </Dialog>
}
export function BreakPreview({cmd}:{cmd:Command}){
  const {r,game,confirm}=useUI()
  const {value,busy,error}=useRequest(()=>game.preview(r.key,'train',cmd.body),[r.key])
  const prep=value?.prep
  const risks=[prep?.lethal_risk&&'可能殒命',prep?.expiry_risk&&'可能寿尽'].filter(Boolean).join('、')
  const reason=!value||r.demo?'':!prep?'未取得完整冲关预演。':prep.at_max?'已达境界上限。':
    prep.trial?Object.keys(cmd.body.mats||{}).length?'':'追加灵髓请先投料。':
    !value.at_bottleneck?'修为圆满后方可冲关。':(prep.requires_essence??prep.reference>0)&&!prep.essence?'请先投入灵髓。':''
  return <Dialog title="突破预演" wide footer={<Button kind="primary" onClick={()=>confirm(risks?{...cmd,risk:risks+'。'+text(prep.line,'')}:cmd)} disabled={!value||!!reason}>继续核对</Button>}>
    {busy?<Busy/>:error?<Hint bad>{error}</Hint>:<>
      {prep?.line&&<Hint bad={!!risks}>{risks&&risks+' · '}{text(prep.line)}</Hint>}
      {reason&&<Hint bad>{reason}</Hint>}<Details data={value}/>
    </>}
  </Dialog>
}

export function Planner({initial}:{initial:Data}){
  const {r,game,open}=useUI()
  const [plan,choose]=useState(initial.plan||'train')
  const [input,set]=useState<string>(initial.target||'')
  const [result,show]=useState<Data>(),[busy,wait]=useState(false),[error,fail]=useState('')
  const [mats,pick]=useState<Data>(initial.mats||{})
  const spec:Record<string,[string,string,string]>={
    move:['行程','zone','留空查询可达范围'],train:['修炼','training','可多选功法与装备，留空按当前配置估算'],fight:['猎妖','beast','可选择当地兽群'],make:['造物','key','选取品种或在下方配料'],market:['坊市','market','选择一个品种，或点选一至两张契约']
  }
  async function run(){
    wait(true);show(undefined);fail('')
    try{
      const target=input.trim().replaceAll('，',',')
      if(plan==='market'&&!target)throw new Error('请先指定商品或契约。')
      if(plan==='move'&&target&&r.snap.zones[target]){open('travel',{id:target});return}
      const facts=await game.read(r.key,'look',{plan,...(['train','move','market'].includes(plan)&&target?{target}:{})})
      if(facts.plan!==plan)throw new Error('当前服务器没有返回这项推演。')
      if(plan==='make'){
        const counts=Object.keys(mats).length?mats:target.includes(':')?parseMats(target):{}
        const names=namesFor(r)
        const check=Object.entries(counts).map(([id,n])=>id.startsWith('@')?{引灵:describe(id+':'+n,names)}:{材料:describe(id,names),需要:n,随身可见:getQty(r.look,id),缺口:Math.max(0,Number(n)-getQty(r.look,id))})
        show({...check.length?{所选材料库存核对:check}:target?{选定目标:target}:{},...facts})
      }else if(plan==='fight'&&target){
        const pool=list(r.look.here.pools).find(o=>o.id===target)
        show({所选兽群:pool||target,...facts})
      }else show(facts)
    }catch(e){fail(errText(e))}
    finally{wait(false)}
  }
  return <Dialog title="行动推演" wide footer={<Button icon={Eye} kind="primary" loading={busy} onClick={run}>开始推演</Button>}>
    <p className="note">只读查询。修炼、行程与行情使用服务端结果。造物附加可见库存核对，猎妖结合本地兽群观察。</p>
    <fieldset disabled={busy}><Tabs items={Object.entries(spec).map(([k,v])=>[k,v[0]])} active={plan} onChange={k=>{choose(k);set('');show(undefined);fail('')}}/>
    <Picker f={{key:'target',kind:spec[plan][1],label:spec[plan][0]+'目标',hint:spec[plan][2]}} value={input} set={v=>{set(v);show(undefined)}}/>
    {plan==='make'&&<Materials path="make" value={mats} set={v=>{pick(v);show(undefined)}}/>}</fieldset>
    {error&&<Hint bad>{error}</Hint>}{result&&<Details data={result}/>}
  </Dialog>
}

export function Craft(){
  const {r,opts,open,notify}=useUI()
  const {v,set,error,submit}=useEditor('make',opts.mats?{mats:opts.mats}:{})
  const storageKey='recipes.'+(r.demo?'demo':r.snap.world_epoch)+'.'+r.id
  const [saved,update]=useState<Data[]>(()=>{try{return list(JSON.parse(stored(storageKey,'[]')))}catch{return []}})
  const receipts=r.logs.filter(log=>log.data?.experiment)
  const recipePage=usePages(saved,5),receiptPage=usePages(receipts,5)
  function keep(rows:Data[]){
    if(!save(storageKey,JSON.stringify(rows))){notify('设备存储不可用。',true);return}
    update(rows)
  }
  return <div className="sectionStack">
    <section className="card pad">
      <Title icon={FlaskConical} right={<Button kind="tiny" icon={FileText} onClick={()=>open('details',{title:'造物工料',data:r.snap.costs||r.look.recipes||{说明:'请查看完整观测获取当地工料。'}})}>工料表</Button>}>造物坊</Title>
      <Forming data={r.look.forming}/>
      <form onSubmit={submit}><FormBody path="make" v={v} set={set} craft/>
        {error&&<Hint bad>{error}</Hint>}
        <div className="buttonRow end"><Button icon={Save} onClick={()=>{keep([{...v,savedAt:Date.now()},...saved].slice(0,24))}}>存方</Button>
          <Button icon={Eye} onClick={()=>open('plan',{plan:'make',mats:v.mats,target:v.target_key})}>推演</Button>
          <Button type="submit" kind="primary" icon={FlaskConical}>核对开工</Button></div>
      </form>
    </section>
    <section className="card pad"><Title>方笺与实验簿</Title>
      <p className="note">方笺分角色保存在本设备。实验回执仅在本次连接期间保留。</p>
      {!saved.length&&!receipts.length&&<Empty>尚未保存方笺或收到实验记录</Empty>}
      {recipePage.items.map((s,i)=><Row key={s.savedAt} name={s.custom_name||s.target_key&&describe(s.target_key,namesFor(r))||translate(s.mode)} meta={Object.keys(s.mats||{}).length+' 批 · '+new Date(s.savedAt).toLocaleDateString()} right={<><Button kind="tiny" onClick={()=>{set(s);notify('方笺已载入，请核对当前库存。')}}>载入</Button><IconBtn label="删除这份方笺" icon={Trash2} onClick={()=>keep(saved.filter(v=>v!==s))}/></>}/>)}
      <Pager state={recipePage} label="方笺翻页"/>
      {receiptPage.items.map((o,i)=><Row key={i} name={o.title} meta={o.at+' · '+o.message} onClick={()=>open('details',{title:'实验回执',data:o.data})}/>)}<Pager state={receiptPage} label="实验翻页"/>
    </section>
  </div>
}
