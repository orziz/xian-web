import { type Data, type Panel, type Snapshot, type Look, type Credential, uniqueId } from './model'

export type RequestOptions = {params?:Data;body?:Data;signal?:AbortSignal;timeout?:number}
const readRoutes = new Set(['health','snapshot','look','contracts','messages','chronicle','account/wards'])
const actions = new Set(['look','move','train','use','make','build','join','give','take','trade','contract','say','fight'])
const extra = new Set(['messages/read','account/profile','account/register','account/rename','account/bind-owner','account/bind-code','account/limit'])

export class ApiError extends Error {
  constructor(message:string, readonly status=0, readonly code='', readonly uncertain=false) { super(message) }
}
export function apiBase() {
  if(location.protocol==='chrome-extension:'||location.protocol==='moz-extension:')return 'https://xian.orzi.me/api/'
  if(location.protocol==='https:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname))return location.origin+'/api/'
  throw new ApiError('此环境只能演练。请使用本机启动程序、HTTPS 版或官网直连版。')
}
function canonical(o:any):string {
  if(Array.isArray(o))return '['+o.map(canonical).join(',')+']'
  if(o && typeof o==='object')return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}'
  return JSON.stringify(o)
}
export class Api {
  private pending=new Map<string,string>()
  private registration=new Map<string,string>()
  forget(key:string) {
    for(const k of this.pending.keys())if(k.startsWith(key+'|'))this.pending.delete(k)
  }
  clear(){this.pending.clear();this.registration.clear()}
  async call(key:string, token:string, path:string, options:RequestOptions={}):Promise<Data> {
    const {params,signal}=options
    let {body}=options
    const post=body!==undefined
    if(post ? (!actions.has(path)&&!extra.has(path)) : !readRoutes.has(path))throw new ApiError('不支持的请求。')
    const url=new URL(apiBase()+path)
    if(!post)for(const [k,v] of Object.entries(params||{})) {
      if(v!==undefined&&v!==null&&v!==''&&!/token|secret|auth/i.test(k))url.searchParams.set(k,String(v))
    }
    const headers:Record<string,string>={Accept:'application/json'}
    if(token)headers.Authorization='Bearer '+token
    let intent=''
    if(post){
      headers['Content-Type']='application/json'
      if(actions.has(path)&&!(body?.preview && (path==='train'||path==='move'))){
        intent=key+'|'+path+'|'+canonical(body)
        const idem_key=this.pending.get(intent)||uniqueId()
        this.pending.set(intent,idem_key)
        body={...body,idem_key}
      }
    }
    const ctl=new AbortController()
    const cancel=()=>ctl.abort()
    if(signal?.aborted)cancel()
    signal?.addEventListener('abort',cancel,{once:true})
    const timer=setTimeout(cancel,options.timeout??22000)
    let response:Response, envelope:Data
    try{
      response=await fetch(url,{method:post?'POST':'GET',headers,body:post?JSON.stringify(body):undefined,
        signal:ctl.signal,credentials:'omit',mode:'cors',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'})
      envelope=await response.json()
      if(typeof envelope?.ok!=='boolean')throw new Error()
    }catch{
      if(signal?.aborted)throw new DOMException('请求已取消','AbortError')
      const why=ctl.signal.aborted?'等待超时':'连接中断或响应无效'
      throw new ApiError(why+'。请检查网络与客户端接入方式。',0,'NETWORK',post&&!body?.preview)
    }finally{
      signal?.removeEventListener('abort',cancel)
      clearTimeout(timer)
    }
    const uncertain=response.status>=500||[408,429].includes(response.status)||(!envelope.ok&&!envelope.error?.error_code)
    if(intent&&!uncertain && this.pending.get(intent)===body?.idem_key)this.pending.delete(intent)
    if(!response.ok||!envelope.ok){
      const e=envelope.error||{}
      let message=String(e.reason||'请求失败（'+response.status+'）')
      if(e.action_hint)message+=' '+String(e.action_hint)
      if(token)message=message.replaceAll(token,'[已隐去]')
      throw new ApiError(message,response.status,e.error_code||'',uncertain&&post&&!body?.preview)
    }
    return envelope.data??{}
  }
  async register(input:Data){
    const payload={...input}
    const fingerprint=canonical(input)
    if(input.invite_code){
      const secret=this.registration.get(fingerprint)||uniqueId()+uniqueId()
      this.registration.set(fingerprint,secret)
      payload.registration_secret=secret
    }
    const d=await this.call('register','','account/register',{body:payload})
    this.registration.delete(fingerprint)
    if(!d.play_token)throw new ApiError('未收到游玩凭证，请查看官方注册指引。')
    return d
  }
}

export function mergeSnapshot(before:{snap:Snapshot;look:Look}|undefined, d:Data, panel:Panel) {
  const delta=d.snapshot||{}
  const reset=!!delta.zones || (!!before?.snap?.world_epoch && !!delta.world_epoch && before.snap.world_epoch!==delta.world_epoch)
  const previous=reset?undefined:before
  const snap={...previous?.snap,...delta}
  if (!d.look) throw new ApiError('未取得角色。请检查凭证是否有效。',401,'AUTH_REQUIRED')
  const moved=d.look.zone?.id&&d.look.zone.id!==previous?.look?.zone?.id
  const look={...previous?.look,...d.look,here:{...(!moved&&previous?.look?.here),...d.look.here,...d.here}}
  if(moved||d.look.more||d.look.bag){
    delete look.catalogPage
    delete look.catalogError
    look.more=d.look.more||{}
  }
  if(!look.me?.id||!look.zone?.id||!snap.zones)throw new ApiError('角色快照缺少必要字段，请刷新。')
  if(before && before.look.me.id!==look.me.id)throw new ApiError('角色身份已变化，请重新连接。',401,'AUTH_CHANGED')
  return {look,snap,panel,revision:d.revision as string|undefined,updated:Date.now()}
}

// Optional device vault. No master password or active secret is persisted in plaintext.
const to64=(bytes:Uint8Array)=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))
const from64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const enc=new TextEncoder()
async function vaultKey(pass:string,salt:Uint8Array<ArrayBuffer>){
  if(!crypto.subtle)throw new Error('该环境不支持本机加密，请使用 HTTPS 或本机版。')
  const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function seal(pass:string,roles:Credential[]){
  if(pass.length<8)throw new Error('请设置至少 8 位独立解锁口令。')
  const salt=crypto.getRandomValues(new Uint8Array(16))
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const key=await vaultKey(pass,salt)
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(roles)))
  return JSON.stringify({v:1,salt:to64(salt),iv:to64(iv),data:to64(new Uint8Array(bytes))})
}
export async function unseal(pass:string,blob:string):Promise<Credential[]>{
  try{
    const o=JSON.parse(blob)
    if(o.v!==1)throw 0
    const key=await vaultKey(pass,from64(o.salt))
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(o.iv)},key,from64(o.data))
    const r=JSON.parse(new TextDecoder().decode(bytes))
    if(!Array.isArray(r)||r.some(o=>typeof o?.token!=='string'||typeof o?.id!=='string'))throw 0
    return r
  }catch{throw new Error('解锁失败，请检查口令及本机凭证库。')}
}
