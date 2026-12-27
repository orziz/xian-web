// Exercise the real local stream proxy. All upstream traffic stays in this fixture.
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import {chromium} from 'playwright-core'
import {createServer} from '../tools/server.mjs'

await mkdir('test-results',{recursive:true})
const failures=[],streams=[],calls=[],enc=new TextEncoder()
const time='2026-12-27 21:42'
const zone={id:'green_woods',name:'翠山林',safety:'wild',biome:'woods',x:2,y:3,ring:1}
const snapshot={world_epoch:'epoch-1',version:'0.10.2612.2704',zones:{[zone.id]:zone},world_time:time,population:254,
  events:[{id:5,at:'21:40',summary:'松涛阵起，海上云生。'},{id:4,at:'21:31',summary:'山门开坛，邀四方同道赴会。'}]}
const me={id:'p_test',name:'商羽',realm:'炼气六层',stamina:80,max_stamina:100,qi:1,stones:251}
const forming=['parent','recast','repair'].map((role,i)=>({id:'batch'+i,role,item_key:['fox','blade','robe'][i],
  state:['亲兽育种中','旧器重铸中','旧器修补中'][i],ready_at:1800000000+i,remaining:245}))
const intercept={kind:'array',load:1.13,ward:0,killed:true,charges_left:0}
const ok=data=>Response.json({ok:true,data})
const token='synthetic-stream-key'
const server=await createServer({publicPreview:true,request:async(input,init)=>{
  const url=new URL(input),headers=new Headers(init.headers),auth=headers.get('authorization')
  if(url.origin!=='https://xian.orzi.me'||url.href.includes(token)||headers.has('cookie'))failures.push('上游地址或凭证错误')
  calls.push({url,auth})
  if(url.pathname==='/api/snapshot'&&!auth)return ok({snapshot,revision:'anon'})
  if(auth!=='Bearer '+token)failures.push('错误的角色凭证')
  switch(url.pathname){
    case '/api/snapshot':
      if(url.searchParams.has('since'))return ok({revision:'after',snapshot:{},look:{unread_dms:1},here:{}})
      return ok({snapshot,revision:'before',look:{me,zone,bag:[],forming},here:{people:[],places:[],pools:[
        {id:'pool_c',type:'resource',name:'清露草',stock:2,max_stock:4}]}})
    case '/api/look':return ok({me,zone,active_effects:{},bag:[],manuals:[]})
    case '/api/messages':return ok({messages:[]})
    case '/api/take':return ok({beast_ambush:{beast_id:'wolf',beast_name:'灰狼',intercept,ground_stones:8,won:true}})
    case '/api/stream':{
      if(headers.get('accept')!=='text/event-stream')failures.push('请求并非推送流')
      return new Response(new ReadableStream({start(c){
        const send=(event,data)=>c.enqueue(enc.encode('event: '+event+'\r\ndata: '+JSON.stringify(data)+'\r\n\r\n'))
        streams.push({send,url,signal:init.signal,finish:()=>c.close()})
        send('hello',{actor_id:me.id,latest_id:5,world_epoch:snapshot.world_epoch})
      }}),{headers:{'Content-Type':'text/event-stream; charset=utf-8'}})
    }
    default:failures.push(url.pathname);return new Response(null,{status:404})
  }
}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
  headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--no-proxy-server']})
const p=await browser.newPage({viewport:{width:320,height:750}})
p.setDefaultTimeout(5000)
p.on('pageerror',e=>failures.push(e.message))
p.on('console',msg=>{if(msg.type()==='error')failures.push(msg.text())})
await p.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin===origin&&!url.href.includes(token))return route.continue()
  failures.push('出现外发或凭证泄漏')
  return route.abort()
})
const until=async(fn,label)=>{
  for(let i=0;i<120;i++){if(fn())return;await pause(40)}
  assert.fail(label)
}
const click=(el,name)=>el.getByRole('button',{name,exact:true}).click()
const main=p.locator('main'),dialog=p.getByRole('dialog')
const visible=show=>p.evaluate(hidden=>{
  Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
},!show)
try{
  const auth={Authorization:'Bearer '+token}
  for(const [query,status] of [['',401],['?token=bad',400],['?since_id=-1',400],['?world_epoch=abc%20x',400]]){
    const result=await fetch(origin+'/api/stream'+query,{headers:query?auth:{}})
    assert.equal(result.status,status)
  }
  assert.equal(calls.length,0)
  await p.goto(origin)
  await p.locator('.worldNews').getByText(/松涛阵起/).waitFor()
  const banner=await p.locator('.welcome').innerText()
  for(const name of [time,'在世 254 人','v0.10.2612.2704','离线演练','示例角色'])assert.ok(banner.includes(name),name)
  await p.evaluate(()=>document.fonts.ready)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320)
  await p.screenshot({path:'test-results/official-320.png'})
  await click(p.locator('.headTools'),'官方资源')
  assert.deepEqual(await dialog.locator('a').evaluateAll(arr=>arr.map(a=>new URL(a.href).pathname)),
    ['/skill.md','/physics.md','/changelog.md','/client/xian_v8.py','/client/xian_v8_mcp.py','/orziz/xian-web','/classic'])
  await click(dialog,'关闭')
  await click(p,'公开世界山河图')
  await dialog.getByText(/已连接 · v0.10/).waitFor()
  await click(dialog,'关闭')
  assert.equal(calls.length,1)
  assert.equal(calls[0].auth,null)
  assert.equal(calls[0].url.pathname,'/api/snapshot')
  await p.setViewportSize({width:1366,height:920})
  await p.screenshot({path:'test-results/official-1366.png'})
  await click(p.locator('.guestSteps'),'接入 / 注册角色')
  await dialog.locator('input[type=password]').fill(token)
  await dialog.locator('button[type=submit]').click()
  await p.locator('.connectBtn.online').waitFor()
  await until(()=>streams[0],'未接入实时流')
  const initial=streams[0]
  initial.send('world',{id:6,kind:'beast_siege_repelled',summary:'护山阵前退妖',ref:{place_id:'hall',beast_id:'wolf',intercept,loot_stones:22}})
  initial.send('world',{id:6,kind:'beast_siege_repelled',summary:'重复事件',ref:{intercept}})
  initial.send('dm',{id:7})
  initial.send('combat',{id:8})
  initial.send('cursor',{scanned_id:9})
  const deltas=()=>calls.filter(c=>c.url.searchParams.has('since'))
  await until(()=>deltas().length>0,'没有收到增量刷新')
  assert.equal(deltas()[0].url.searchParams.get('since'),'before')
  assert.equal(deltas().length,1)
  const feed=p.locator('.side.right .feed')
  await click(feed,'回执')
  await feed.getByText('护山阵前退妖').click()
  assert.match(await dialog.innerText(),/杀阵.*击毙.*余 0 次.*地上遗落 22/)
  await click(dialog,'关闭')
  assert.equal(await feed.getByText('重复事件').count(),0)
  assert.equal(initial.signal.aborted,false,'增量刷新不应中断推送')
  initial.finish()
  await until(()=>streams[1],'未断线重连')
  assert.equal(streams[1].url.searchParams.get('since_id'),'9')
  assert.equal(streams[1].url.searchParams.get('world_epoch'),'epoch-1')
  await visible(false)
  await until(()=>streams[1].signal.aborted,'隐藏页面未断开上游')
  await pause(1200)
  assert.equal(streams.length,2)
  await visible(true)
  await until(()=>streams[2],'恢复可见未重连')
  const nav=p.locator('.mainNav')
  for(const name of ['行囊','造物']){
    await click(nav,name)
    const card=main.locator('.custody')
    await card.waitFor()
    assert.match(await card.innerText(),/亲兽育种中 · 留养.*北京时间.*旧器重铸中 · 退火.*旧器修补中 · 退火/s)
  }
  await click(nav,'此间')
  await main.locator('.nearby .tabs').getByText(/采集/).click()
  await click(main.locator('.nearList'),'采集')
  await click(dialog,'核对操作')
  await click(dialog,'确认执行')
  await dialog.getByText(/地上遗落 8 灵石/).waitFor()
  await click(dialog,'完成')
  await p.locator('.connectBtn').click()
  await dialog.getByText('沈清辞',{exact:true}).click()
  await until(()=>streams[2].signal.aborted,'切回演练未停止推送')
  await p.locator('.connectBtn:not(.online)').waitFor()
  await p.setViewportSize({width:320,height:750})
  await click(p.locator('.mobileBar'),'角色管理')
  await dialog.getByText(me.name,{exact:true}).click()
  await until(()=>streams[3],'切回正式角色未恢复推送')
  await p.locator('.connectBtn.online').click()
  await click(dialog,'锁定全部')
  await until(()=>streams[3].signal.aborted,'锁定未停止推送')
  assert.equal(calls.filter(c=>!c.auth).length,1)
  assert.deepEqual(failures,[])
  console.log('官网访客、320px、流式转发与重连、节流、隐藏与切换、在制留养、遇袭及守门回执通过')
}catch(e){
  console.error(failures,(await p.locator('body').innerText()).slice(-460))
  throw e
}finally{
  await browser.close()
  server.closeAllConnections()
  server.close()
}
