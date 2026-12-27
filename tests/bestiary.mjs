import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createServer} from '../tools/server.mjs'

// Entirely synthetic accounts. First observation, leaving the area, reconnecting,
// changing identity and clearing history all run against an in-process fake server.
let seen=true,epoch='test-one'
const unexpected=[]
const server=await createServer({request:async(url,init)=>{
  const id=new Headers(init.headers).get('authorization')?.endsWith('test-b')?'p_b':'p_a'
  const field=seen&&id==='p_a'
  const zones={field:{id:'field',name:'溪山',safety:'wild'},market:{id:'market',name:'玉市',safety:'safe'}}
  const me={id,name:id==='p_a'?'临溪':'闻雨',realm:'炼气',stamina:90}
  const pools=field?['松鼠','花豹','苍龙','雾狐','水龙','石灵'].map((name,i)=>({
    id:'pool_'+i,name,type:'beast',stock:i,max:8,threat:'相持',element:'water'
  })):[]
  pools.push({id:'pool_ore',name:'玄铁矿',type:'resource'})
  const ok=data=>Response.json({ok:true,data})
  const endpoint=new URL(url).pathname
  if(endpoint==='/api/stream')return new Response(': ping\n\n',{headers:{'Content-Type':'text/event-stream'}})
  if(init.method!=='GET'||!['/api/look','/api/snapshot','/api/messages'].includes(endpoint))unexpected.push(init.method+' '+endpoint)
  if(endpoint==='/api/snapshot')return ok({snapshot:{zones,world_epoch:epoch},look:{zone:field?zones.field:zones.market,me},here:{pools}})
  return ok({})
}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),headless:true})
await mkdir('test-results',{recursive:true})
const button=(p,name)=>p.getByRole('button',{name,exact:true})
const tap=(p,name)=>button(p,name).click()
async function pageFor(width,height){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<620,isMobile:width<620,locale:'zh-CN',serviceWorkers:'block',reducedMotion:'reduce'})
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>unexpected.push(e.message))
  await p.route('**/*',route=>{
    if(new URL(route.request().url()).origin===origin)return route.continue()
    unexpected.push('non-local request')
    return route.abort()
  })
  await p.goto(origin)
  await p.locator('.scene').waitFor()
  return p
}
try{
  for(const [width,height] of [[1366,900],[390,844],[320,640]]){
    const p=await pageFor(width,height)
    const book=p.getByRole('dialog',{name:'妖兽图鉴'})
    const shot=async(name)=>{
      assert.ok(await book.evaluate(e=>[e,e.querySelector('.dialogBody'),e.querySelector('.beastBook')].every(n=>n.scrollWidth<=n.clientWidth+1)))
      await p.screenshot({path:'test-results/bestiary-'+name+'-'+width+'.png'})
    }
    if(width<620)await tap(p.locator('.mobileNav'),'更多')
    else await tap(p.locator('.mainNav'),'斗法')
    await tap(p,'妖兽图鉴')
    assert.match(await book.innerText(),/演练示例/)
    await shot('list')
    await tap(book,'查看赤尾灵狐')
    await tap(book,'添加星标')
    await shot('entry')
    await tap(book.getByRole('navigation',{name:'出没地点翻页'}),'下一页')
    assert.equal(await book.locator('.beastSpot').count(),1)
    if(width<620){
      await tap(book,'上一种妖兽')
      await book.locator('.beastHero h2').getByText('霜牙狼').waitFor()
      await tap(book,'下一种妖兽')
      await book.locator('.beastHero h2').getByText('赤尾灵狐').waitFor()
      await tap(book,'返回名录')
    }
    await book.locator('.tabs button').filter({hasText:'星标'}).click()
    assert.equal(await book.locator('.beastEntry').count(),1)
    await book.getByRole('searchbox').fill('虚构姓名')
    await book.getByText('没有匹配的记录').waitFor()
    await tap(book,'查看全部')
    await book.getByRole('searchbox').fill('翠竹雾坡')
    await tap(book,'查看霜牙狼')
    await tap(book,'在山河图查看翠竹雾坡')
    await p.locator('.mapChoice').getByText('翠竹雾坡').waitFor()
    assert.ok(!await p.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('yunyou.bestiary.'))))
    await p.close()
    console.log('图鉴演练 · '+width+' px · 名录、星标、位置翻页、搜索、地图定位、本机隔离')
  }
  const p=await pageFor(1366,900)
  const book=p.getByRole('dialog',{name:'妖兽图鉴'})
  const login=async token=>{
    await p.reload()
    await p.locator('.connectBtn').click()
    await p.locator('.dialog input[type=password]').fill(token)
    await p.locator('.dialog button[type=submit]').click()
    await p.locator('.connectBtn.online').waitFor()
    await p.keyboard.press('q')
    await book.waitFor()
  }
  await login('test-a')
  assert.match(await book.innerText(),/6 种/)
  assert.doesNotMatch(await book.innerText(),/玄铁矿|pool_|演练示例/)
  await tap(book,'添加星标')
  await tap(book.getByRole('navigation',{name:'妖兽名录翻页'}),'下一页')
  await book.getByText('石灵').first().waitFor()
  assert.match(await book.innerText(),/现余 5/)
  seen=false
  await login('test-b')
  await book.getByText('尚未遇见妖兽').waitFor()
  epoch='test-two'
  await login('test-a')
  await book.getByText('尚未遇见妖兽').waitFor()
  epoch='test-one'
  await login('test-a')
  await book.locator('.tabs button').filter({hasText:'星标'}).click()
  assert.equal(await book.locator('.beastEntry').count(),1)
  assert.match(await book.innerText(),/历史所见/)
  assert.doesNotMatch(await book.innerText(),/现余|同地可见|推演风险/)
  await tap(book,'清除记录')
  await tap(book,'取消')
  assert.equal(await book.locator('.beastEntry').count(),1)
  await tap(book,'清除记录')
  await tap(book,'确认清除')
  await login('test-a')
  await book.getByText('尚未遇见妖兽').waitFor()
  await p.close()
  assert.deepEqual(unexpected,[])
  console.log('模拟正式接入 · 仅同地妖兽、名录翻页、离开与重连、角色和世界隔离、确认后清除')
}finally{
  await browser.close()
  server.close()
  server.closeAllConnections()
}
