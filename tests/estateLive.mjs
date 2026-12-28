import assert from 'node:assert/strict'
import {once} from 'node:events'
import {launchBrowser} from './browserSupport.mjs'
import {createServer} from '../tools/server.mjs'

// Exercise the normal client connection against a loopback-only fake world.
const token='estate-synthetic',writes=[],errors=[]
const zone={id:'central_plaza',name:'星枢广场',safety:'safe',x:50,y:50,ring:0}
const me={id:'p_guide',name:'试客',realm:'炼气二层',stamina:81,stones:530,starter_stones:30}
const plans={cave:{build_stones:150,build_items:{spirit_ore:6},daily_upkeep:5,build_sec:120}}
const plot={id:'plot_a_p9',price:302,daily_tax:4,qi:3,def:4}
let price=302,wildcard=false,bought=false
const surveyPages=[]
const home={id:'pl_cave',name:'听雨洞',kind:'cave',owner:'actor:'+me.id,entry_policy:'private'}
const soul={id:'p_visitor',name:'寒烟客',kind:'cultivator',body_dead:true}
const vessel={id:'it_jade',name:'暖玉佩',key:'mystery_relic',qty:1,eq:true}
const invitation={id:'trd_soul',soul:true,party_a:'p_carrier',party_b:me.id,status:'open',
  a_items:[{item_id:'it_urn',qty:1,display_name:'寒玉壶'}],b_items:[],a_stones:0,b_stones:0,
  manifest_hash:'soul:test',carrier_id:'p_carrier',vessel_id:'it_urn',free_slots:2,soul_capacity:3,residents:1}
const plots=()=>({total:8,free_std_count:2,free_std_first:'plot_a_s231',std_deed_price:168,std_daily_tax:2,std_land_fee:0,
  free_prime:wildcard?[]:[{...plot,price}],plans,
  ...(zone.inside?{extension:{parent_id:zone.inside,owner:'actor:'+me.id,build_stones:60,build_items:{spirit_ore:1},daily_upkeep:2,build_sec:45},
    crops:{tea_leaf:'灵茶叶',spirit_herb:'聚灵草'}}:{})})
const ok=data=>Response.json({ok:true,data})
const server=await createServer({request:async(input,init)=>{
  const url=new URL(input),op=init.method+' '+url.pathname
  if(op==='GET /api/health'){
    if(new Headers(init.headers).has('authorization'))errors.push('能力检查不应带凭证')
    return ok({production_2701:true,trade_soul:true,place_allow:true})
  }
  if(new Headers(init.headers).get('authorization')!=='Bearer '+token||url.href.includes(token))errors.push('模拟身份异常')
  if(init.method==='POST')writes.push({op,body:JSON.parse(init.body)})
  switch(op){
    case 'GET /api/stream':return new Response(': ping\n\n',{headers:{'Content-Type':'text/event-stream'}})
    case 'GET /api/snapshot':return ok({revision:'test',snapshot:{world_epoch:'estate',zones:{[zone.id]:zone}},look:{me,zone,bag:[vessel],pending:{trades:[{id:invitation.id,soul:true,from:invitation.party_a,to:me.id}]}},here:{people:[soul],pools:[],places:[home]}})
    case 'GET /api/messages':return ok({messages:[]})
    case 'GET /api/look':{
      if(url.searchParams.get('target')===home.id)return ok({...home,allow_list:['p_friend'],allow_count:1,allow_limit:3})
      if(url.searchParams.get('target')===invitation.id)return ok(invitation)
      if(url.searchParams.has('target'))return ok({active_effects:{},manuals:[]})
      const page=Number(url.searchParams.get('page')||1)
      if(url.searchParams.get('all')!=='1')errors.push('工料需要完整观测')
      surveyPages.push(page)
      return ok({zone,me,here:{plots:plots()},bag:[{name:'灵矿石',id:'it_'+page,key:'spirit_ore',qty:page===1?2:5},...(zone.inside&&page===2?[{name:'灵茶叶',id:'it_leaf',key:'tea_leaf',qty:2}]:[]),...(bought&&page===2?[{id:'it_x',key:'land_deed',name:'九号地契',qty:1,kind:'deed'}]:[])],more:{bag:page===1?1:0}})
    }
    case 'GET /api/contracts':return ok({contracts:[]})
    case 'POST /api/trade':return ok({soul:true,note:writes.at(-1).body.action==='accept'?'已寄入随身寒玉壶。':'已发出接引邀请。'})
    case 'POST /api/build':{
      if(writes.length===4)return ok({place_id:home.id,allow_list:[],allow_count:0,allow_limit:3})
      if(writes.length===5)return ok({place_id:home.id,allow_list:['p_remote'],allow_count:1,allow_limit:3})
      if(writes.length===1)return ok({failed:true,note:'动土失稳，未建成。'})
      if(writes.length===3)return ok({type:'place',kind:'garden',name:'听雨园',place_id:'pl_garden',built:true,under_construction:true,build_sec:135})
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
const browser=await launchBrowser()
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
  await hit('返回选址')
  zone.inside='pl_cave'
  plans.garden={build_stones:120,build_items:{spirit_ore:4,spirit_herb:2},daily_upkeep:4,build_sec:90}
  await main.locator('.estateTop button').click()
  await main.locator('.planTile').filter({hasText:'接建温室药圃'}).click()
  assert.match(await d.innerText(),/共用地契 0 石/)
  assert.match(await d.innerText(),/工费 180 石/)
  await hit('灵茶叶')
  await d.getByRole('textbox').first().fill('听雨园')
  await d.locator('.picker .pickTiles button').filter({hasText:'灵茶叶'}).first().click()
  await d.getByRole('textbox').last().fill('雨前')
  await hit('核对建造')
  await hit('确认执行')
  await d.getByText(/已开工/).first().waitFor()
  assert.equal(writes.length,3)
  const {idem_key:requestId,...garden}=writes[2].body
  assert.ok(requestId)
  assert.deepEqual(garden,{kind:'garden',name:'听雨园',parent_id:'pl_cave',crop:'tea_leaf',root_id:'it_leaf',cultivar:'雨前',
    mats:{spirit_ore:5,tea_leaf:1,it_leaf:1}})
  await hit('完成')
  await btn(main,'管理产业').click()
  await d.locator('.pickTiles button').filter({hasText:home.name}).first().click()
  await hit('通行名单')
  await d.getByLabel('清空本处通行名单').check()
  await hit('核对操作')
  await d.getByText('1/3',{exact:true}).first().waitFor()
  assert.equal(writes.length,3)
  assert.ok(await btn(d,'确认执行').isDisabled())
  await d.getByRole('checkbox').check()
  await hit('确认执行')
  await hit('完成')
  const {idem_key:manageKey,...manage}=writes[3].body
  assert.ok(manageKey)
  assert.deepEqual(manage,{kind:'manage',name:home.id,allow_clear:true})
  await btn(main,'管理产业').click()
  await d.locator('.pickTiles button').filter({hasText:home.name}).first().click()
  await hit('通行名单')
  const add=d.locator('.picker').filter({hasText:'允许一人通行'})
  await btn(add,'填编号').click()
  await add.getByRole('textbox').fill('p_remote')
  await btn(add,'使用').click()
  await hit('核对操作')
  await d.getByRole('checkbox').check()
  await hit('确认执行')
  await hit('完成')
  const {idem_key:grantKey,...grant}=writes[4].body
  assert.ok(grantKey)
  assert.deepEqual(grant,{kind:'manage',name:home.id,allow_add:'p_remote'})
  await btn(p.locator('.mainNav'),'坊市').click()
  await btn(main,'面交提案 1').click()
  await btn(main,'办理').click()
  await hit('核对操作')
  await d.getByText('2/3',{exact:true}).first().waitFor()
  assert.match(await d.innerText(),/寒玉壶/)
  assert.equal(writes.length,5)
  assert.ok(await btn(d,'确认执行').isDisabled())
  await d.getByRole('checkbox').check()
  await hit('确认执行')
  await hit('完成')
  const {idem_key:consentKey,...consent}=writes[5].body
  assert.ok(consentKey)
  assert.deepEqual(consent,{action:'accept',trade_id:invitation.id,soul:true})
  await btn(main,'接引残魂').click()
  await d.locator('.pickTiles button').filter({hasText:soul.name}).first().click()
  await d.locator('.pickTiles button').filter({hasText:vessel.name}).first().click()
  await hit('核对操作')
  await d.getByRole('checkbox').check()
  await hit('确认执行')
  await hit('完成')
  const {idem_key:offerKey,...offer}=writes[6].body
  assert.ok(offerKey)
  assert.deepEqual(offer,{action:'offer',partner_id:soul.id,item_id:vessel.id,soul:true})
  assert.deepEqual(errors,[])
  console.log('合成接口通过：跨页行囊合计、未成回执、变价与被占拦截、选地免填编号、温室接建与母本投料、开工回执、通行名额复核、接引双签')
} finally{await browser.close();server.close()}
