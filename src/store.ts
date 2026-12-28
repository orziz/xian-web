import { rememberMessageSources, rememberPlaces } from './options'
import { expandVisible } from './catalog'
import { recordSightings } from './sightings'
import { Api, ApiError, mergeSnapshot, seal, unseal } from './api'
import { captureBattle, beginBattle, recordBattle } from './battleHistory'
import { demoRead, demoWrite } from './demoActions'
import { examples } from './demo'
import { fieldLines } from './receipts'
import { follow, type Resume } from './stream'
import { roundKey } from './practice'
import { estateReceipt, estimateKey, survey, rememberDeed } from './estate'
import { type Snapshot, type Role, type Data, type Panel, type Log, type Report, type Command, uniqueId, stored, save, msg, errText, withoutSecrets, clock, seedFace } from './model'

export class Game {
  api=new Api()
  roles=examples()
  current=this.roles[0].key
  private resume=new WeakMap<Role,Resume>()
  private stopStream?:()=>void
  private secrets=new Map<string,string>()
  private viewVersion=0
  private listeners=new Set<()=>void>()
  private inFlight=new Map<string,AbortController>()
  readonly publicView:{busy:boolean;snap?:Snapshot;error?:string}={busy:false}
  async publicSnapshot(force=false){
    const view=this.publicView
    if(view.busy||(!force&&(view.snap||view.error)))return
    view.busy=true
    delete view.error
    this.changed()
    try{
      const {snapshot}=await this.api.call('public','','snapshot',{params:{panel:'here'}})
      if(!snapshot?.zones||!Object.keys(snapshot.zones).length)throw new Error('未收到公开世界数据。')
      view.snap=snapshot
    }catch(e){
      delete view.snap
      view.error=errText(e)
    }finally{view.busy=false;this.changed()}
  }
  private pendingLogins=0
  private generation=0
  private serial=0
  busy=new Set<string>()
  private orders=new Set<string>()
  vaultExists=!!stored('vault')
  technical=stored('technical')==='1'
  auto=stored('auto','1')!=='0'
  get role(){return this.get(this.current)}
  get allies(){return this.roles.filter(a=>a.demo===this.role.demo)}
  get live(){return this.roles.filter(a=>!a.demo)}
  get sending(){return this.orders.size>0}
  get connecting(){return this.pendingLogins>0}
  get=(key:string)=>{
    const r=this.roles.find(a=>a.key===key)
    if(!r)throw new Error('该角色已断开。')
    return r
  }
  has=(key:string)=>this.roles.some(a=>a.key===key)
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn)}}
  version=()=>this.viewVersion
  changed=()=>{this.viewVersion++;this.listeners.forEach(fn=>fn())}
  listen(key:string){
    const r=this.get(key)
    if(r.demo||r.invalid||!this.auto||key!==this.current||document.hidden)return
    this.stopStream?.()
    const resume=this.resume.get(r)??{epoch:r.snap.world_epoch}
    this.resume.set(r,resume)
    let timer:ReturnType<typeof setTimeout>|undefined
    const current=()=>this.current===key&&this.has(key)&&!document.hidden&&this.auto&&!r.invalid
    const queue=()=>{
      if(timer||!current())return
      timer=setTimeout(()=>{
        timer=undefined
        if(!current())return
        if(this.sending||this.busy.has(key)||this.inFlight.has(key))return queue()
        void this.sync(key,undefined,true).catch(()=>{})
      },1200)
    }
    const stop=follow(this.secret(key),r.id,resume,event=>{
      if(!current())return
      queue()
      const lines=fieldLines(event)
      if(event&&lines.length){
        this.log(r,{title:'荒野警讯',epoch:resume.epoch,ok:true,message:typeof event.summary==='string'&&event.summary||lines[0],data:withoutSecrets(event)})
      }
    })
    const cancel=()=>{
      stop()
      clearTimeout(timer)
      if(this.stopStream===cancel)this.stopStream=undefined
    }
    this.stopStream=cancel
    return cancel
  }
  choose(key:string){
    this.get(key)
    if(key!==this.current)this.stopStream?.()
    this.current=key
    this.changed()
  }
  avatar(key:string,n:number){
    this.get(key).face=n
    this.changed()
  }
  toggle(){this.auto=!this.auto;save('auto',this.auto?'1':'0');this.changed()}
  async connect(raw:string,face?:number,expected?:string){
    const token=raw.trim()
    if(!token||!/^[!-~]+$/.test(token)||token.length>4096)throw new Error('请粘贴单个有效凭证，不要附带引号或其他文字。')
    const known=Array.from(this.secrets.entries()).find(([,t])=>token===t)
    if(known&&!this.get(known[0]).invalid){
      if(expected&&this.get(known[0]).id!==expected)throw new Error('角色与保存的记录不符。')
      return known[0]
    }
    const generation=this.generation
    this.pendingLogins++;this.changed()
    try{
      const d=await this.api.call('connection',''+token,'snapshot',{params:{panel:'here'}})
      if(generation!==this.generation)throw new Error('会话已锁定。')
      const snap=mergeSnapshot(undefined,d,'here'),id=String(snap.look.me.id)
      if(expected&&id!==expected)throw new Error('旧凭证对应的身份已变化，请手动重新接入。')
      const old=this.live.find(a=>a.id===id)
      if(old&&this.busy.has(old.key))throw new Error('该角色仍在执行指令，请稍后重新接入。')
      const key='role'+(++this.serial)+'-'+uniqueId().slice(0,8)
      const next:Role={...snap,key,id,demo:false,face:face??old?.face??(snap.look.me.gender==='female'?1:seedFace(id)),logs:[]}
      if(old){
        this.disconnect(old.key,false)
        if(this.current===old.key)this.current=key
      }
      if(snap.look.combat)next.battleUntil=Date.now()+Number(snap.look.combat.remaining??0)*1000
      this.secrets.set(key,token)
      this.roles.push(next)
      recordBattle(next,next.look)
      recordSightings(next)
      rememberPlaces(next)
      void this.status(key)
      this.changed()
      return key
    }finally{this.pendingLogins--;this.changed()}
  }
  private disconnect(key:string,notify=true){
    const role=this.get(key)
    if(role.demo)return
    if(this.busy.has(key))throw new Error('指令执行期间无法移除这个角色。')
    if(this.current===key)this.stopStream?.()
    this.inFlight.get(key)?.abort()
    this.inFlight.delete(key)
    this.secrets.delete(key)
    this.api.forget(key)
    this.roles=this.roles.filter(r=>r.key!==key)
    if(notify){
      if(this.current===key)this.current=(this.live[0]??this.roles[0]).key
      this.changed()
    }
  }
  remove(key:string){this.disconnect(key)}
  lock(){
    if(this.sending||this.busy.size)throw new Error('请等待本批操作完成。')
    this.generation++
    this.live.forEach(r=>this.disconnect(r.key,false))
    this.current=this.roles[0].key
    this.api.clear()
    this.changed()
  }
  reset(){
    if(this.busy.size||this.sending)throw new Error('请等待操作完成。')
    this.stopStream?.()
    this.roles=[...examples(),...this.live]
    this.current=this.roles[0].key
    this.changed()
  }
  async keep(pass:string){
    if(!this.live.length)throw new Error('请先接入至少一个正式角色。')
    const generation=this.generation
    const data=this.live.map(({key,id,face})=>({id,face,token:this.secret(key)}))
    const encrypted=await seal(pass,data)
    if(generation!==this.generation)throw new Error('会话已锁定。')
    if(!save('vault',encrypted))throw new Error('浏览器未允许保存，请检查存储权限。')
    this.vaultExists=true;this.changed()
  }
  async unlock(pass:string){
    const generation=this.generation
    const records=await unseal(pass,stored('vault'))
    const succeeded:string[]=[],errors:string[]=[]
    for(const {token,face,id} of records){
      if(generation!==this.generation)throw new Error('会话已锁定。')
      try{succeeded.push(await this.connect(token,face,id))}
      catch(e){errors.push(id+' · '+errText(e))}
    }
    return {succeeded,errors}
  }
  forgetVault(){
    if(!save('vault'))throw new Error('未能移除本机存档。')
    this.vaultExists=false;this.changed()
  }
  private secret(key:string){
    const token=this.secrets.get(key)
    if(!token)throw new Error('请先重新接入角色。')
    return token
  }
  private fail(r:Role,e:unknown){
    if(e instanceof ApiError&&e.status===401){
      r.invalid=true
      if(this.current===r.key)this.stopStream?.()
    }
    r.warning=errText(e)
    this.changed()
  }
  async sync(key:string,panel?:Panel,incremental=false,afterWrite=false):Promise<boolean>{
    const r=this.get(key)
    if(r.demo){r.updated=Date.now();if(panel)r.panel=panel;this.changed();return true}
    if(r.invalid)throw new Error('凭证已失效，请重新接入。')
    const old=this.inFlight.get(key)
    if((this.busy.has(key)&&!afterWrite)||(old&&incremental))return false
    old?.abort()
    const ctl=new AbortController()
    this.inFlight.set(key,ctl)
    const tab=panel??r.panel
    try{
      const d=await this.api.call(key,this.secret(key),'snapshot',{params:{panel:tab,since:incremental&&r.panel===tab?r.revision:undefined},signal:ctl.signal})
      if(ctl.signal.aborted||!this.has(key))return false
      const merged=mergeSnapshot(r,d,tab)
      delete merged.look.estateError
      if(tab==='org'&&(!merged.look.here.plots?.plans||!Array.isArray(merged.look.bag)||merged.look.more?.bag>0)){
        try{
          const full=await survey({...r,...merged},page=>this.read(key,'look',{all:1,page},ctl.signal))
          if(full.look.here.plots)merged.look.here.plots=full.look.here.plots
          merged.look.bag=full.look.bag
          merged.look.more=full.look.more
        }catch(e){
          if(!ctl.signal.aborted)merged.look.estateError=errText(e)
        }
        if(ctl.signal.aborted||!this.has(key))return false
      }
      const previous=r.look.combat
      if(merged.snap.world_epoch!==r.snap.world_epoch)delete r.deedReceipts
      if(previous||d.look?.last_round)captureBattle(r)
      if(!merged.look.combat)delete r.battleUntil
      else if(d.look?.combat)r.battleUntil=Date.now()+Number(d.look.combat.remaining??0)*1000
      Object.assign(r,merged,{warning:undefined,invalid:false})
      rememberPlaces(r)
      if(r.look.combat&&(!previous||previous.id!==r.look.combat.id))beginBattle(r)
      const receipt=recordBattle(r,d.look||{})
      if(receipt)this.log(r,{title:receipt.title,ok:true,message:receipt.message,receipt})
      if(d.here?.pools||d.look?.here?.pools)recordSightings(r)
      if(afterWrite||!incremental||!r.effectsAt||Date.now()-r.effectsAt>60000)void this.status(key)
      this.changed()
      return true
    }catch(e){
      if(ctl.signal.aborted||!this.has(key))return false
      this.fail(r,e)
      throw e
    }finally{if(this.inFlight.get(key)===ctl)this.inFlight.delete(key)}
  }
  private statusReads=new WeakMap<Role,number>()
  loadingCatalog=new Set<string>()
  async expandCatalog(r:Role){
    if(r.demo||r.invalid||this.busy.has(r.key)||this.loadingCatalog.has(r.key))return
    const before=r.look
    this.loadingCatalog.add(r.key)
    this.changed()
    try{
      const next=await expandVisible(r,page=>this.read(r.key,'look',{all:1,page}))
      if(this.has(r.key)&&before===r.look&&!this.busy.has(r.key)){
        r.look={...next,manuals:r.look.manuals}
        rememberPlaces(r)
        recordSightings(r)
      }
    }catch(e){
      if(this.has(r.key)&&before===r.look)before.catalogError=errText(e)
    }finally{
      this.loadingCatalog.delete(r.key)
      this.changed()
    }
  }
  async status(key:string){
    const r=this.get(key)
    if(r.demo){r.effectsAt=Date.now();this.changed();return}
    const order=(this.statusReads.get(r)||0)+1
    this.statusReads.set(r,order)
    try{
      const d=await this.read(key,'look',{target:r.id})
      if(!this.has(key)||this.statusReads.get(r)!==order)return
      r.effects=d.active_effects
      if(Array.isArray(d.manuals))r.look.manuals=d.manuals
      r.effectsAt=Date.now();r.effectsError=false
    }catch{if(this.has(key)&&this.statusReads.get(r)===order)r.effectsError=true}
    this.changed()
  }
  async read(key:string,path='look',params:Data={},signal?:AbortSignal):Promise<Data>{
    const r=this.get(key)
    const data=r.demo?structuredClone(demoRead(r,path,params)):await this.api.call(key,this.secret(key),path,{params,signal})
    if(!this.has(key))throw new Error('该角色已断开。')
    if(path==='messages'&&!signal?.aborted)rememberMessageSources(r,Array.isArray(data.messages)?data.messages:[])
    return data
  }
  async preview(key:string,path:'move'|'train',body:Data):Promise<Data>{
    const r=this.get(key)
    const p={...body,preview:true}
    if(path==='train' && body.action!=='breakthrough')throw new Error('仅支持突破预演。')
    return r.demo?demoWrite(r,path,p):this.api.call(key,this.secret(key),path,{body:p})
  }
  log(r:Role,event:Omit<Log,'at'>){
    r.logs=[{at:clock(),...event},...r.logs].slice(0,80)
    this.changed()
  }
  async execute(key:string,cmd:Command,reserved=false):Promise<Report>{
    const r=this.get(key)
    if(cmd.estimate&&estimateKey(r,cmd.body)!==cmd.estimate)throw new Error('地块或预算已变化，请返回后重新核对。')
    if(cmd.roundKey!==undefined&&cmd.roundKey!==roundKey(r.look.combat))throw new Error('交锋轮次已变，请重新查看战场。')
    if(cmd.roundKey&&cmd.path!=='move'&&r.look.combat?.submitted)throw new Error('本轮已经表态，请等待结算。')
    if(cmd.roundKey&&!r.demo&&r.battleUntil&&r.battleUntil<Date.now())throw new Error('倒计时结束，请刷新战场。')
    if(this.busy.has(key)||(!reserved&&this.orders.has(key)))throw new Error('正在执行上一条指令。')
    if(r.invalid)throw new Error('凭证失效，请重新接入。')
    this.busy.add(key)
    this.inFlight.get(key)?.abort()
    this.changed()
    try{
      const combatAction=['fight','move','use'].includes(cmd.path)
      if(combatAction)captureBattle(r)
      const data=r.demo?demoWrite(r,cmd.path,cmd.body,this.allies):await this.api.call(key,this.secret(key),cmd.path,{body:cmd.body})
      if(cmd.path==='build'&&!r.demo)rememberDeed(r,cmd.body,data)
      const receipt=combatAction||data.combat||data.beast_ambush||data.round_report?recordBattle(r,data,cmd):undefined
      const ok=!!receipt||!(data.failed||data.trial_interrupted||data.botched||data.interrupted||data.busted||data.won===false)
      const pending=ok&&!!(data.pending||data.under_construction||data.gathering||data.forming)
      const message=receipt?.message||(cmd.path==='build'&&estateReceipt(data))||
        (!ok&&!data.note?'操作未完成，请查看回执。':pending&&!data.note?'已受理，等待结算。':msg(data))
      this.log(r,{title:receipt?.title||cmd.title,ok,message,receipt,data:withoutSecrets(data)})
      if(!r.demo){
        // A failed read after a successful write must never invite another write.
        try{await this.sync(key,undefined,false,true)}catch{r.warning='已收到操作回执，但刷新失败。请单独刷新。'}
      }
      return {key,ok,message,data,...(pending?{pending}:{}),...(receipt?{battleReceipt:true}:{})}
    }catch(e){
      const unknown=e instanceof ApiError&&e.uncertain
      const message=errText(e)+(unknown?' 结果未定，请先刷新核对。':'')
      this.log(r,{title:cmd.title,ok:false,message})
      if(e instanceof ApiError&&e.status===401)this.fail(r,e)
      return {key,ok:false,message,unknown}
    }finally{this.busy.delete(key);this.changed()}
  }
  async dispatch(entries:{key:string;cmd:Command;zoneId?:string}[],onReceipt:(result:Report)=>void,signal:AbortSignal){
    if(this.sending||!entries.length)throw new Error('请选择可操作的角色。')
    const keys=new Set(entries.map(e=>e.key))
    if(keys.size!==entries.length||entries.some(e=>this.busy.has(e.key)||this.get(e.key).demo!==this.role.demo))throw new Error('角色列表变化，请重新确认。')
    this.orders=keys;this.changed()
    try{
      for(const {key,cmd,zoneId} of entries){
        if(signal.aborted)break
        try{
          if(!this.has(key))throw new Error('角色已断开，跳过。')
          if(zoneId && this.get(key).look.zone.id!==zoneId)throw new Error('位置已改变，跳过。')
          onReceipt(await this.execute(key,cmd,true))
        }catch(e){onReceipt({key,ok:false,message:errText(e)})}
      }
    }finally{this.orders.clear();this.changed()}
  }
}
export const game=new Game()
