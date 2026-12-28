import type { Data } from './model'
import { apiBase } from './api'

type Frame=(name:string,data:Data,id?:string)=>void

// UTF-8 and CRLF can both straddle chunks. Dispatch only complete SSE records.
export async function readStream(body:ReadableStream<Uint8Array>,frame:Frame,heartbeat:()=>void){
  const reader=body.getReader(),decoder=new TextDecoder()
  let pending='',event='',data='',id:string|undefined,cr=false
  const line=(s:string)=>{
    if(!s){
      if(data){
        const value=JSON.parse(data)
        if(value&&typeof value==='object')frame(event||'message',value,id)
      }
      event=data='';id=undefined
      return
    }
    if(s.startsWith(':'))return
    const split=s.indexOf(':'),field=split<0?s:s.slice(0,split)
    const value=split<0?'':s.slice(split+1).replace(/^ /,'')
    if(field==='event')event=value
    if(field==='id'&&/^\d+$/.test(value))id=value
    if(field==='data')data+=(data?'\n':'')+value
    if(data.length>524288)throw new Error('推送记录过长')
  }
  try{
    for(;;){
      const part=await reader.read()
      if(part.done)return
      heartbeat()
      const chunk=decoder.decode(part.value,{stream:true})
      if(!chunk)continue
      const lines=(pending+(cr&&chunk.startsWith('\n')?chunk.slice(1):chunk)).split(/\r\n|\r|\n/)
      cr=chunk.endsWith('\r')
      pending=lines.pop()!
      if(pending.length>524288)throw new Error('推送行过长')
      for(const s of lines)line(s)
    }
  }finally{
    await reader.cancel().catch(()=>{})
    reader.releaseLock()
  }
}

export type Resume={epoch?:string;cursor?:string}
export const retryDelay=(failures:number)=>Math.min(30000,1000*2**Math.min(5,failures))
export function follow(token:string,actor:string,resume:Resume,onChange:(data?:Data)=>void){
  let stopped=false,failures=0,retry:ReturnType<typeof setTimeout>|undefined,active:AbortController|undefined
  const connect=async()=>{
    const ctl=active=new AbortController(),start=Date.now()
    let idle:ReturnType<typeof setTimeout>|undefined
    const heartbeat=()=>{clearTimeout(idle);idle=setTimeout(()=>ctl.abort(),40000)}
    try{
      const url=new URL(apiBase()+'stream')
      if(resume.epoch)url.searchParams.set('world_epoch',resume.epoch)
      if(resume.cursor)url.searchParams.set('since_id',resume.cursor)
      idle=setTimeout(()=>ctl.abort(),19000)
      const res=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'text/event-stream'},
        signal:ctl.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'})
      if(!res.ok||!res.body||!/^text\/event-stream(?:;|$)/i.test(res.headers.get('content-type')||'')){
        await res.body?.cancel()
        return
      }
      heartbeat()
      await readStream(res.body,(name,d,id)=>{
        if(stopped||ctl.signal.aborted)return
        if(name==='hello'){
          if(d.actor_id&&d.actor_id!==actor)throw new Error('推送身份不符')
          // On reconnect latest_id is the head, not the last record consumed.
          if(resume.epoch!==d.world_epoch||d.resume_id!=null)delete resume.cursor
          resume.epoch=d.world_epoch
          resume.cursor??=String(d.resume_id??d.latest_id??'')
          onChange()
        }else if(name==='cursor'){
          if(Number.isSafeInteger(d.scanned_id))resume.cursor=String(d.scanned_id)
        }else if(['world','dm','combat','message'].includes(name)){
          const next=id??(Number.isSafeInteger(d.id)?String(d.id):undefined)
          if(next&&name==='world'){
            if(resume.cursor&&BigInt(next)<=BigInt(resume.cursor))return
            resume.cursor=next
          }
          onChange(d)
        }
      },heartbeat)
    }catch{
      // Keep the independent snapshot poll alive through transport errors.
    }finally{
      clearTimeout(idle)
      ctl.abort()
      if(!stopped){
        if(Date.now()-start>=15000)failures=0
        retry=setTimeout(connect,retryDelay(failures++))
      }
    }
  }
  void connect()
  return ()=>{stopped=true;clearTimeout(retry);active?.abort()}
}
