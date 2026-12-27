import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {createServer} from '../tools/server.mjs'

// Exercise the normal client connection against a loopback-only fake world.
const token='estate-synthetic',writes=[],errors=[]
const zone={id:'central_plaza',name:'星枢广场',safety:'safe',x:50,y:50,ring:0}
const me={id:'p_guide',name:'试客',realm:'炼气二层',stamina:81,stones:530,starter_stones:30}
const plans={cave:{build_stones:150,build_items:{spirit_ore:6},daily_upkeep:5,build_sec:120}}
const plot={id:'plot_a_p9',price:302,daily_tax:4,qi:3,def:4}
let price=302,wildcard=false,bought=false
const surveyPages=[]
const plots=()=>({total:8,free_std_count:2,free_std_first:'plot_a_s231',std_deed_price:168,std_daily_tax:2,std_land_fee:0,
  free_prime:wildcard?[]:[{...plot,price}],plans})
const ok=data=>Response.json({ok:true,data})
const server=await createServer({request:async(input,init)=>{
  const url=new URL(input),op=init.method+' '+url.pathname
  if(new Headers(init.headers).get('authorization')!=='Bearer '+token||url.href.includes(token))errors.push('模拟身份异常')
  if(init.method==='POST')writes.push({op,body:JSON.parse(init.body)})
  switch(op){
    case 'GET /api/snapshot':return ok({revision:'test',snapshot:{world_epoch:'estate',zones:{[zone.id]:zone}},look:{me,zone},here:{people:[],pools:[],places:[]}})
    case 'GET /api/messages':return ok({messages:[]})
    case 'GET /api/look':{
      if(url.searchParams.has('target'))return ok({active_effects:{},manuals:[]})
      const page=Number(url.searchParams.get('page')||1)
      if(url.searchParams.get('all')!=='1')errors.push('工料需要完整观测')
      surveyPages.push(page)
      return ok({zone,me,here:{plots:plots()},bag:[{name:'灵矿石',id:'it_'+page,key:'spirit_ore',qty:page===1?2:5},...(bought&&page===2?[{id:'it_x',key:'land_deed',name:'九号地契',qty:1,kind:'deed'}]:[])],more:{bag:page===1?1:0}})
    }
    case 'POST /api/build':{
      if(writes.length===1)return ok({failed:true,note:'动土失稳，未建成。'})
      wildcard=true
      bought=true
      return ok({type:'plot',plot_id:plot.id,deed_id:'it_x',name:'九号地',price,daily_tax:4})
    }
    default:errors.push(op);return Response.json({ok:false,error:{reason:'模拟拒绝',error_code:'DENIED'}},{status:400})
  }
}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)})
const p=await browser.newPage({viewport:{width:1366,height:896},locale:'zh-CN',reducedMotion:'reduce',serviceWorkers:'block'})
const main=p.locator('main'),d=p.getByRole('dialog')
const btn=(el,name)=>el.getByRole('button',{name,exact:true})
const hit=name=>btn(d,name).click()
p.setDefaultTimeout(5000)
p.on('pageerror',e=>errors.push(e.message))
try{
  await p.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
  await p.goto(origin)
  await p.locator('.connectBtn').click()
  await d.locator('input[type=password]').fill(token)
  await d.locator('button[type=submit]').click()
  await p.locator('.connectBtn.online').waitFor()
  await btn(p.locator('.mainNav'),'宗门').click()
  const lot=main.locator('.sitePin.prime')
  await lot.click()
  await main.locator('.planTile').first().click()
  assert.match(await d.innerText(),/452 石/)
  assert.match(await d.locator('.costTable').innerText(),/灵矿石\s+6\s+7\s+已齐/)
  await d.getByRole('textbox').fill('新居')
  await hit('核对建造')
  await hit('确认执行')
  await d.getByText('动土失稳，未建成。',{exact:true}).first().waitFor()
  await d.getByText('操作未完成',{exact:true}).waitFor()
  assert.equal(writes.length,1)
  const {idem_key,...payload}=writes[0].body
  assert.ok(idem_key)
  assert.deepEqual(payload,{kind:'cave',name:'新居',plot_id:plot.id})
  await hit('完成')
  for(const mode of ['price','sold','ready']){
    await lot.click()
    await btn(main,'购买地契').click()
    assert.equal(await d.locator('input').count(),0)
    assert.doesNotMatch(await d.innerText(),/编号|plot_|_p9/)
    if(mode==='price')price+=1
    if(mode==='sold')wildcard=true
    await hit('核对购地')
    if(mode!=='ready'){
      await d.getByText(/库存已改变/).waitFor()
      assert.ok(await btn(d,'确认执行').isDisabled())
      assert.equal(writes.length,1)
      price=302
      wildcard=false
      await hit('关闭')
    }
  }
  assert.equal(writes.length,1)
  await hit('确认执行')
  await d.getByText(/购地立契/).first().waitFor()
  assert.doesNotMatch(await d.innerText(),/plot_a_p9|it_x|地块编号/)
  assert.equal(writes.length,2)
  assert.deepEqual(Object.keys(writes[1].body).sort(),['idem_key','kind','plot_id'])
  assert.equal(writes[1].body.plot_id,plot.id)
  assert.equal(writes[1].body.kind,'plot')
  assert.equal(await lot.count(),0)
  await hit('完成')
  await main.locator('.sitePin.owned').click()
  await main.locator('.planTile').first().click()
  assert.match(await d.innerText(),/地价 0 石/)
  assert.match(await d.innerText(),/150 石/)
  assert.doesNotMatch(await d.innerText(),/it_x|plot_a_p9/)
  assert.ok(surveyPages.includes(2))
  assert.deepEqual(errors,[])
  console.log('合成接口通过：跨页行囊合计、未成回执、变价与被占拦截、选地免填编号、提交与刷新')
} finally{await browser.close();server.close()}
