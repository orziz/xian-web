// Node + Playwright delivery checks. All characters, keys and API responses are synthetic.
// No external fetch is allowed: every non-loopback URL is fulfilled locally or aborted.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdir,readFile,readdir} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import vm from 'node:vm'
import {chromium} from 'playwright-core'
import {createServer} from '../tools/server.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
  headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--no-proxy-server']
})
const official='https://xian.orzi.me'
const gameCSP="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'"
const pretendKey='integration-only-fake-key'
const failed=[]
const fixture=()=>{
  const calls=[]
  let cultivating=false,settled=false,battle=false
  const me={id:'p_integration',name:'青竹试客',realm:'炼气二层',stamina:85,max_stamina:100,power:6,stones:12,qi:31,rate_h:1,physique:5,soul_power:7}
  const zone={id:'green_woods',name:'翠山林',safety:'wild',biome:'woods',x:2,y:3,ring:1}
  const wolf={id:'pool_wolf',name:'青山狼',stock:2,type:'beast'}
  const letters=[
    {id:70,from_id:'p_test_2',from_name:'杉客',unread:true,at:'2026-01-01 07:12',ugc:{text:'明日再约'}},
    {id:71,from_id:'p_test_3',from_name:'小松',unread:true,at:'2026-01-01 07:13',ugc:{text:'<b>同往</b>'}}
  ]
  const fight={id:'test-fight',round:2,range:'near',momentum:3,remaining:55,source:'hunt',submitted:false,
    members:[{id:me.id,ward:.82},{id:wolf.id,beast:true,ward:.7}],
    manuals:[{id:'test-move',name:'碧霞剑诀',attack:5,guard:3,stride:4,slots:3,charge:1,effort:2,elements:{wood:1}}]}
  const last={round:2,range:'near',finished:true,actions:[{id:me.id,mode:'hunt',targets:[wolf.id],dice:[true,false,true],successes:2,ward:.82,hits:[{target:wolf.id,impact:.3}]},{id:wolf.id,mode:'pounce',targets:[me.id],ward:0,body_dead:true}]}
  const ok=data=>Response.json({ok:true,data})
  const reject=reason=>{failed.push(reason);return Response.json({ok:false,error:{error_code:'UNEXPECTED',reason}},{status:400})}
  return {calls,request:async(input,init)=>{
    const url=new URL(input),params=url.searchParams,route=init.method+' '+url.pathname
    const headers=new Headers(init.headers),body=init.body?JSON.parse(init.body):undefined
    calls.push({route,params,body})
    if(url.origin!==official||url.href.includes(pretendKey)||headers.has('cookie'))return reject('非预期地址、查询串或 Cookie')
    if(headers.get('authorization')!=='Bearer '+pretendKey)return reject('请求未使用演示凭证')
    switch(route){
      case 'GET /api/stream':return new Response(': ping\n\n',{headers:{'Content-Type':'text/event-stream'}})
      case 'GET /api/snapshot': {
        const panel=params.get('panel')
        if(!['here','fight','bag','deal','org','say'].includes(panel))return reject('未知面板')
        if(panel==='fight'&&!settled)battle=true
        const revision='mock-'+calls.length
        if(params.get('since'))return ok({revision,snapshot:{population:2},look:{},here:{}})
        return ok({revision,snapshot:{world_epoch:'test',version:'test',population:1,zones:{[zone.id]:zone},world_time:'2026-01-01 08:00',zone_counts:{[zone.id]:{population:1}}},
          look:{me:{...me,cult:cultivating},zone,bag:[],combat:battle&&!settled?fight:null,last_round:settled?last:null,
            unread_dms:letters.filter(o=>o.unread).length},here:{pools:settled?[]:[wolf],people:[],places:[]}})
      }
      case 'GET /api/look':
        if(params.get('target')!==me.id)return reject('查看了其他对象')
        return ok({active_effects:{injured_min_left:settled?27:16,body_strain:4,meridians:'灵脉受阻',veil_min_left:3,demon_taint:2},manuals:[]})
      case 'GET /api/messages': {
        const unread=params.get('unread')==='1'
        const rows=params.get('channel')==='dm'?letters.filter(m=>!unread||m.unread):[]
        return ok({messages:rows,unread_only:unread,world_epoch:'test'})
      }
      case 'POST /api/messages/read':
        for(const letter of letters)if(body.ids.includes(letter.id))letter.unread=false
        return ok({marked:body.ids.length})
      case 'POST /api/say':
        letters.push({id:72,to_id:body.target_id,outgoing:true,at:'2026-01-01 08:00',ugc:{text:body.text}})
        return ok({message_id:72,to:body.target_id,channel:body.channel})
      case 'POST /api/train':
        cultivating=body.action==='meditate'
        return ok({note:'吐纳已开始',cultivating})
      case 'POST /api/fight':
        settled=true
        return ok({note:'战斗已结束',won:true,beast:wolf.id,loot_stones:17,body_gained:3,
          drops:[{id:'it_wolf_hide',display_name:'青狼皮',gained_qty:2,qty:14},{display_name:'狼牙',qty:1}],round_report:last})
      default:return reject('未模拟的请求 '+route)
    }
  }}
}
const fresh=async(phone=false)=>{
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:940},locale:'zh-CN',
    isMobile:phone,hasTouch:phone,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'})
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>failed.push('页面错误 '+e.message.slice(0,150)))
  page.on('console',m=>{if(m.type()==='error')failed.push(m.text().slice(0,170))})
  return page
}
function deny(route){
  failed.push('阻止了非预期网络请求 '+route.request().url().slice(0,110))
  return route.abort()
}
const button=(page,name)=>page.getByRole('button',{name,exact:true})
async function checkScene(page){
  await page.locator('.scene').waitFor()
  const view=await page.locator('.scene').evaluate(scene=>{
    const root=scene.getRootNode(),host=root.host||document.documentElement
    return {overflow:host.scrollWidth-host.clientWidth,image:getComputedStyle(scene.querySelector('.landscape')).backgroundImage.slice(0,4),
      height:scene.clientHeight,brand:getComputedStyle(root.querySelector('.appBar')).display}
  })
  assert.equal(view.overflow,0,'画面横向溢出')
  assert.equal(view.image,'url(')
  assert.ok(view.height>=170)
  assert.notEqual(view.brand,'none')
}
async function connect(page){
  await page.locator('.connectBtn').click()
  await page.locator('.dialog input[type=password]').fill(pretendKey)
  await page.locator('.dialog button[type=submit]').click()
  await page.locator('.connectBtn.online').waitFor()
  await page.locator('.healthBar:visible').first().click()
  const dialog=page.getByRole('dialog')
  for(const tag of ['16 分钟','劳损','灵脉受阻','魔障','敛息'])assert.ok((await dialog.innerText()).includes(tag),tag)
  await button(dialog,'关闭').click()
  assert.equal((await page.locator('.app').innerText()).includes(pretendKey),false)
  assert.equal(await page.evaluate(key=>[localStorage,sessionStorage].some(o=>JSON.stringify(o).includes(key)),pretendKey),false)
}
async function train(page,api){
  await page.locator('.actions').getByText('打坐',{exact:true}).click()
  const writes=()=>api.calls.filter(o=>o.route.startsWith('POST'))
  assert.equal(writes().length,0,'确认前不写入')
  await button(page,'确认执行').click()
  await button(page,'完成').click()
  await page.locator('.actions').getByText('收功',{exact:true}).waitFor()
  assert.equal(writes().length,1)
  assert.equal(writes()[0].route,'POST /api/train')
  assert.equal(writes()[0].body.action,'meditate')
  assert.match(writes()[0].body.idem_key,/^[a-f0-9]{32}$/)
}
async function letters(page,api){
  const writes=()=>api.calls.filter(o=>o.route.startsWith('POST'))
  const start=writes().length
  await button(page.locator('.mobileNav'),'传音').click()
  await button(page.locator('main .chat .tabs'),'私信').click()
  await page.locator('.contactList button').filter({hasText:'小松'}).click()
  assert.equal(await page.locator('.threadBody .bubble').innerText(),'<b>同往</b>')
  assert.equal(await page.locator('.bubble b').count(),0)
  assert.equal(writes().length,start,'查看历史不写入')
  const mark=button(page,'本次对话标为已读')
  await mark.click()
  await mark.waitFor({state:'detached'})
  assert.equal(writes()[start].route,'POST /api/messages/read')
  assert.deepEqual(writes()[start].body,{ids:[71],world_epoch:'test'})
  assert.match(await page.locator('main .chat .title').innerText(),/1 未读/)
  const box=page.getByRole('textbox',{name:'私信正文'})
  await box.fill('等我到渡口。')
  await button(page,'发送私信').click()
  await page.locator('.mine .bubble').filter({hasText:'等我到渡口。'}).waitFor()
  assert.equal(await box.inputValue(),'')
  assert.equal(writes().length,start+2)
  const sent=writes()[start+1]
  assert.equal(sent.route,'POST /api/say')
  const {idem_key,...message}=sent.body
  assert.match(idem_key,/^[a-f0-9]{32}$/)
  assert.deepEqual(message,{channel:'dm',target_id:'p_test_3',text:'等我到渡口。'})
}
async function offline(){
  const page=await fresh(true)
  await page.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():deny(route))
  await page.goto(pathToFileURL(path.resolve('release/云游录-离线演练.html')).href)
  await checkScene(page)
  await page.locator('.connectBtn').click()
  assert.match(await page.getByRole('dialog').innerText(),/离线演练/)
  assert.equal(await page.locator('input[type=password]').count(),0)
  await page.close()
  console.log('离线 HTML · 单文件运行，登录入口不收凭证，无 HTTP 请求')
}
async function userscript(){
  const script=await readFile('release/Yunyou.user.js','utf8')
  assert.match(script,/^\/\/ @match +https:\/\/xian\.orzi\.me\/\*$/m)
  assert.match(script,/^\/\/ @grant +none$/m)
  const page=await fresh(true),api=fixture()
  // Serve a local synthetic shell under the reference CSP. Loading the script at
  // the end of body models document-end; no userscript manager is installed.
  const shell='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body><main id="shell">本地模拟站点</main><script src="/Yunyou.user.js"></script></body></html>'
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin!==official)return deny(route)
    if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':gameCSP},body:shell})
    if(url.pathname==='/Yunyou.user.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:script})
    if(url.pathname.startsWith('/api/')){
      const res=await api.request(url,{method:req.method(),headers:await req.allHeaders(),body:req.postData()})
      return route.fulfill({status:res.status,contentType:'application/json',body:await res.text()})
    }
    return deny(route)
  })
  await page.goto(official+'/')
  assert.ok(await page.locator('#shell').isVisible())
  assert.equal(await page.locator('.app').count(),0)
  await page.getByRole('link',{name:'进入云游录'}).click()
  await page.waitForURL('**/?yunyou=1')
  await checkScene(page)
  assert.ok(await page.locator('#shell').isHidden())
  assert.equal(api.calls.length,0)
  await page.screenshot({path:'test-results/userscript-phone.png'})
  await connect(page)
  await train(page,api)
  await letters(page,api)
  await page.close()
  console.log('官网脚本 · 手机入口、模拟站点 CSP、凭证接入、伤势、动作、私信收发与已读范围')
}
async function extension(){
  const dir='release/云游录-浏览器扩展/'
  const manifest=JSON.parse(await readFile(dir+'manifest.json','utf8'))
  assert.equal(manifest.manifest_version,3)
  assert.deepEqual(manifest.host_permissions,[official+'/*'])
  const files=await readdir(dir)
  for(const icon of Object.values(manifest.icons))assert.ok(files.includes(icon))
  const entry='https://extension.invalid/'
  let onClick,target
  const chrome={action:{onClicked:{addListener:fn=>onClick=fn}},tabs:{create:opts=>target=opts.url},runtime:{getURL:p=>new URL(p,entry).href}}
  vm.runInNewContext(await readFile(dir+manifest.background.service_worker,'utf8'),{chrome},{timeout:1500})
  assert.equal(target,undefined)
  onClick()
  assert.equal(target,entry+'index.html')
  const page=await fresh()
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),file=url.pathname.slice(1)
    if(url.origin+'/'!==entry||!files.includes(file))return deny(route)
    return route.fulfill({path:dir+file,headers:{'Content-Security-Policy':manifest.content_security_policy.extension_pages}})
  })
  await page.goto(target)
  await checkScene(page)
  await page.locator('.mainNav').getByText('行囊').click()
  await page.locator('.app[data-page=bag]').waitFor()
  await page.close()
  console.log('浏览器扩展 · 静态清单、模拟工具栏入口、内置资源与扩展 CSP')
}
async function local(){
  const api=fixture()
  const server=await createServer({request:api.request})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  try{
    const page=await fresh()
    await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():deny(route))
    await page.goto(origin)
    await checkScene(page)
    await connect(page)
    assert.equal(api.calls[0].route,'GET /api/snapshot')
    assert.equal(api.calls[0].params.get('panel'),'here')
    await train(page,api)
    await page.locator('.mainNav').getByText('斗法').click()
    const timer=page.getByRole('timer').locator('b')
    const sec=Number(await timer.innerText())
    assert.ok(sec>0&&sec<=55)
    await page.waitForFunction(start=>Number(document.querySelector('[role=timer] b')?.textContent)<start,sec,{timeout:3000})
    await page.locator('.artChoices').getByText(/碧霞剑诀/).click()
    await button(page.locator('.focusSlots'),'1').click()
    await button(page,'猎妖').click()
    await button(page,'确认执行').click()
    await page.locator('.battleLog').getByText(/成功 2\/3 槽/).waitFor()
    await page.locator('.healthBar:visible').filter({hasText:'27 分钟'}).first().waitFor()
    const checkVictory=async()=>{
      const summary=await page.locator('main').innerText()
      assert.doesNotMatch(summary,/pool_wolf|it_wolf_hide/)
      assert.match(summary,/猎妖胜利/)
      assert.match(summary,/青狼皮\s*×\s*2\b/)
      assert.match(summary,/狼牙\s*×\s*1\b/)
      assert.match(summary,/灵石\s*\+17/)
      assert.match(summary,/炼体历练\s*\+3/)
      const report=page.locator('.battleLog')
      assert.equal(await report.count(),1)
      assert.ok((await report.innerText()).split('青山狼').length>=4)
    }
    await checkVictory()
    await page.locator('.mainNav').getByText('行囊').click()
    await page.locator('.bagGrid').waitFor({state:'attached'})
    await page.locator('.mainNav').getByText('斗法').click()
    await page.locator('.battleLog').waitFor()
    await checkVictory()
    await page.locator('main .battleReceipt').screenshot({path:'test-results/hunt-receipt.png'})
    const writes=api.calls.filter(o=>o.route.startsWith('POST'))
    assert.deepEqual(writes.map(o=>o.route),['POST /api/train','POST /api/fight'])
    const {idem_key,...action}=writes[1].body
    assert.match(idem_key,/^[a-f0-9]{32}$/)
    assert.notEqual(writes[0].body.idem_key,idem_key)
    assert.deepEqual(action,{mode:'hunt',target_id:'pool_wolf',manual_id:'test-move',focus:1})
    await page.locator('.connectBtn').click()
    await button(page,'锁定全部').click()
    await page.locator('.connectBtn:not(.online)').waitFor()
    assert.ok(!(await page.locator('.app').innerText()).includes('青竹试客'))
    await page.close()
    console.log('本机代理 · 模拟角色接入、打坐、战斗计时、功法与专注、战报、伤势同步、锁定')
  }finally{
    server.close()
    server.closeAllConnections()
  }
}
try{
  for(const check of [offline,userscript,extension,local]){
    await check()
    assert.deepEqual(failed,[])
  }
}finally{
  if(failed.length)console.error(failed)
  await browser.close()
}
