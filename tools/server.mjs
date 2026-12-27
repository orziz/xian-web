import http from 'node:http'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFile,readdir} from 'node:fs/promises'
import {spawn} from 'node:child_process'

const root=fileURLToPath(new URL('../dist/',import.meta.url))
const official='https://xian.orzi.me'
const READ=new Set(['stream','health','snapshot','look','messages','contracts','chronicle','account/wards'])
const WRITE=new Set(['look','move','train','make','use','take','give','fight','trade','contract','build','join','say','messages/read','account/register','account/profile','account/rename','account/limit','account/bind-code','account/bind-owner'])
const PARAMS=new Set(['panel','since','cursor','zone','place','mine','page','all','target','plan','channel','org_id','limit','hours','unread'])
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'}
const baseHeaders={
  'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
  'Permissions-Policy':'geolocation=(), camera=(), microphone=()',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'Cache-Control':'no-store'
}
export async function createServer({request=fetch,publicOrigin='',dir=root,publicPreview=false}={}){
  const files=new Set((await readdir(dir,{withFileTypes:true})).filter(ent=>ent.isFile()&&Object.hasOwn(mime,path.extname(ent.name))).map(ent=>ent.name))
  const trusted=publicOrigin?new URL(publicOrigin):null
  if(trusted&&(trusted.protocol!=='https:'||trusted.origin!==publicOrigin))throw new Error('PUBLIC_ORIGIN must be an exact HTTPS origin without a trailing slash')
  const server=http.createServer({maxHeaderSize:16384,requestTimeout:30000,headersTimeout:10000},async(req,res)=>{
    const finish=(status,type,body,extra={})=>{
      if(!res.writableEnded&&!res.destroyed){
        res.writeHead(status,{...baseHeaders,'Content-Type':type,...extra})
        res.end(req.method==='HEAD'?undefined:body)
      }
    }
    const failure=(status,reason)=>finish(status,'application/json; charset=utf-8',JSON.stringify({ok:false,error:{error_code:'CLIENT_'+status,reason}}))
    const host=req.headers.host||''
    const port=req.socket.localPort
    const loopback=host==='127.0.0.1:'+port||host==='localhost:'+port||host==='[::1]:'+port
    const origin=trusted?.origin||'http://'+host
    if(trusted?host!==trusted.host:!loopback)return failure(403,'请求地址不匹配。')
    if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\')||req.url.length>10000)return failure(400,'无效路径。')
    if(req.url==='/healthz')return finish(200,'text/plain','Yunyou/1')
    try{
      const url=new URL(req.url,origin)
      if(url.origin!==origin)return failure(403,'无效来源。')
      if(!url.pathname.startsWith('/api/')){
        if(!['GET','HEAD'].includes(req.method))return failure(405,'不支持这种请求方式。')
        const name=url.pathname==='/'?'index.html':url.pathname.slice(1)
        if(!files.has(name))return failure(404,'文件不存在。')
        let file=await readFile(path.join(dir,name))
        if(publicPreview&&name==='index.html'){
          file=file.toString('utf8').replace('</head>','<meta name="xian-preview" content="same-origin"></head>')
        }
        return finish(200,mime[path.extname(name)],file,{'Cache-Control':'no-cache'})
      }
      const method=req.method,verb=url.pathname.slice(5)
      if(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'&&req.headers['sec-fetch-site']!=='none')return failure(403,'不接受其他网站的请求。')
      if((req.headers.origin&&req.headers.origin!==origin)||(method==='POST'&&req.headers.origin!==origin))return failure(403,'需要同源客户端。')
      if(!((method==='GET'&&READ.has(verb))||(method==='POST'&&WRITE.has(verb))))return failure(404,'未开放此接口。')
      if(method==='POST'&&url.search)return failure(400,'提交不接受查询参数。')
      const stream=verb==='stream'
      for(const [key,value] of url.searchParams)if(stream?
        !(key==='since_id'&&/^\d{1,19}$/.test(value)||key==='world_epoch'&&/^[\w.-]{1,128}$/.test(value)):
        !PARAMS.has(key))return failure(400,'不支持的查询参数。')
      const headers={Accept:'application/json'}
      const auth=req.headers.authorization
      if(auth){
        if(!/^Bearer [!-~]{1,4096}$/.test(auth))return failure(400,'凭证格式有误。')
        headers.Authorization=auth
      }
      if(stream){
        if(!auth)return failure(401,'请先接入角色。')
        const ctl=new AbortController()
        const close=()=>ctl.abort()
        res.once('close',close)
        const timeout=setTimeout(close,19000)
        try{
          headers.Accept='text/event-stream'
          const reply=await request(official+'/api/stream'+url.search,{method,headers,redirect:'error',signal:ctl.signal})
          clearTimeout(timeout)
          if(!reply.ok||!reply.body||!/^text\/event-stream(?:;|$)/i.test(reply.headers.get('content-type')||'')){
            await reply.body?.cancel()
            return failure(reply.status>=400?reply.status:502,'实时连接暂不可用。')
          }
          res.writeHead(200,{...baseHeaders,'Content-Type':'text/event-stream; charset=utf-8','X-Accel-Buffering':'no'})
          res.flushHeaders()
          await pipeline(Readable.fromWeb(reply.body),res,{signal:ctl.signal})
        }catch{
          if(res.headersSent)res.destroy()
          else failure(502,'实时连接中断。')
        }finally{
          clearTimeout(timeout)
          res.off('close',close)
          close()
        }
        return
      }
      let body
      if(method==='POST'){
        if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return failure(415,'需要 JSON 请求。')
        if(Number(req.headers['content-length'])>131072)return failure(413,'内容过长。')
        const chunks=[]
        let size=0
        for await(const chunk of req){
          size+=chunk.length
          if(size>131072)return failure(413,'内容过长。')
          chunks.push(chunk)
        }
        try{
          body=JSON.parse(Buffer.concat(chunks).toString('utf8'))
          if(!body||typeof body!=='object'||Array.isArray(body))throw 0
        }catch{return failure(400,'参数格式错误。')}
        headers['Content-Type']='application/json'
      }
      const reply=await request(official+'/api/'+verb+url.search,{
        method,headers,body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(19000)
      })
      if(reply.status>=300&&reply.status<400)return failure(502,'正式服重定向未跟随。')
      const data=await reply.json()
      if(typeof data?.ok!=='boolean')return failure(502,'正式服响应无效。')
      return finish(reply.status,'application/json; charset=utf-8',JSON.stringify(data))
    }catch{return failure(502,'未能连接星枢仙界。请检查网络或稍后重试。')}
  })
  return server
}
const direct=process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)
if(direct){
  const port=Number(process.env.PORT||37127)
  const publicOrigin=process.env.PUBLIC_ORIGIN||''
  const address=publicOrigin?'0.0.0.0':'127.0.0.1'
  const server=await createServer({publicOrigin,publicPreview:true})
  server.on('error',e=>{
    if(e.code==='EADDRINUSE'&&!publicOrigin&&process.argv.includes('--open')){
      server.listen(0,address)
    }else{
      console.error('启动失败 · '+e.code)
      process.exitCode=1
    }
  })
  server.once('listening',()=>{
    const url=publicOrigin||'http://127.0.0.1:'+server.address().port+'/'
    console.log('\n  云游录 · 星枢仙界\n  '+url+'\n  关闭此窗口或按 Ctrl+C 停止本机服务。\n')
    if(process.argv.includes('--open')&&!publicOrigin&&process.platform==='win32'){
      const op=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,detached:true,stdio:'ignore'})
      op.on('error',()=>console.log('请手动在浏览器中打开上面的本机地址。'))
      op.unref()
    }
  })
  server.listen(port,address)
}
