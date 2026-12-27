// Only synthetic identities. The loopback server receives an in-memory API stub.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {createServer} from '../tools/server.mjs'

const errors=[]
const button=(where,name)=>where.getByRole('button',{name,exact:true})
const ok=data=>Response.json({ok:true,data})
const browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
  headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--no-proxy-server']
})

async function check(owner,width){
  const token=owner?'wards-owner-synthetic':'wards-player-synthetic'
  const me={id:'p_guide',name:'试客',realm:'炼气二层',stamina:81,stones:302,is_owner_token:owner}
  const zone={id:'central_plaza',name:'星枢广场',safety:'safe',x:50,y:50,ring:0}
  const windows=[],writes=[]
  const wards=Array.from({length:6},(_,i)=>({
    id:'p_ward_'+(i+1),name:'门人'+(i+1),zone_name:zone.name,safety:'safe',realm:'炼气一层',
    play_daily_limit:i===0?-1:120,play_daily_used:8,in_combat:i===0,injured_min:i===0?6:0,
    letter:'家书第'+(i+1)+'封 <b>见字平安</b>',events_count:2,
    highlights:[{at:'10:02',summary:'于林中休整'},{at:'11:12',summary:'已返回星枢广场'}]
  }))
  const server=await createServer({request:async(input,init)=>{
    const url=new URL(input),op=init.method+' '+url.pathname
    if(new Headers(init.headers).get('authorization')!=='Bearer '+token||url.href.includes(token))errors.push('模拟身份异常')
    if(init.method==='POST')writes.push({op,body:JSON.parse(init.body)})
    switch(op){
      case 'GET /api/stream':return new Response(': ping\n\n',{headers:{'Content-Type':'text/event-stream'}})
      case 'GET /api/snapshot':return ok({revision:'demo',snapshot:{world_epoch:'test',zones:{[zone.id]:zone}},
        look:{me,zone,bag:[],unread_dms:0},here:{people:[],pools:[],places:[]}})
      case 'GET /api/messages':return ok({messages:[]})
      case 'GET /api/look':return ok({active_effects:{},manuals:[]})
      case 'GET /api/account/wards':{
        const hours=Number(url.searchParams.get('hours'))
        windows.push(hours)
        return ok({window_hours:hours,wards})
      }
      case 'POST /api/account/limit':{
        const {target_id,limit}=writes.at(-1).body
        const ward=wards.find(w=>w.id===target_id)
        if(!owner||!ward||!Number.isInteger(limit)||limit< -1)break
        ward.play_daily_limit=limit
        return ok({note:'已调整每日限额'})
      }
    }
    errors.push('未预期的请求 '+op)
    return Response.json({ok:false,error:{reason:'本地拒绝',error_code:'DENIED'}},{status:400})
  }})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const page=await browser.newPage({viewport:{width,height:width<500?700:900},locale:'zh-CN',reducedMotion:'reduce',
    hasTouch:width<500,isMobile:width<500,serviceWorkers:'block'})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.message))
  try{
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===origin)return route.continue()
      errors.push('阻止了外部请求')
      return route.abort()
    })
    await page.goto(origin)
    const connect=page.locator('.connectBtn')
    await connect.click()
    await page.locator('.dialog input[type=password]').fill(token)
    await page.locator('.dialog button[type=submit]').click()
    await page.locator('.connectBtn.online').click()
    const dialog=page.getByRole('dialog')
    await button(dialog,'名下角色').click()
    const rows=dialog.locator('.rowFrame')
    await rows.first().waitFor()
    assert.deepEqual(windows,[24])
    assert.equal(await rows.count(),5)
    assert.match(await rows.first().innerText(),/交锋中.*负伤余 6 分钟/)
    assert.match(await rows.first().innerText(),/今日流转 8 石 \/ 不限/)
    assert.equal(await button(dialog,'限额').count(),owner?5:0)
    assert.equal(await button(dialog,'使用认主暗号绑定').count(),owner?1:0)
    assert.equal(await dialog.locator('select').count(),0)
    assert.equal(await dialog.evaluate(el=>[el,el.querySelector('.dialogBody')].some(o=>o.scrollWidth>o.clientWidth+2)),false)
    await rows.first().locator('.rowMain').click()
    assert.match(await dialog.innerText(),/家书第1封 <b>见字平安<\/b>/)
    assert.match(await dialog.innerText(),/于林中休整/)
    assert.match(await dialog.innerText(),/已返回星枢广场/)
    await button(dialog,'返回上一步').click()
    await Promise.all([page.waitForResponse(r=>r.url()===origin+'/api/account/wards?hours=168'),button(dialog,'7 天').click()])
    await rows.first().waitFor()
    assert.deepEqual(windows,[24,168])
    await button(dialog,'下一页').click()
    await dialog.getByText('门人6',{exact:true}).waitFor()
    assert.equal(await rows.count(),1)
    assert.equal(writes.length,0)
    if(owner){
      await button(dialog,'限额').click()
      const field=dialog.getByRole('spinbutton')
      assert.equal(await field.inputValue(),'120')
      for(const value of ['-2','','0.5']){
        await field.fill(value)
        assert.equal(await field.evaluate(i=>i.validity.valid),false)
        await button(dialog,'核对操作').click()
        assert.equal(await button(dialog,'确认执行').count(),0)
      }
      await button(dialog,'不限').click()
      assert.equal(await field.inputValue(),'-1')
      await button(dialog,'核对操作').click()
      assert.match(await dialog.innerText(),/调整门人6的限额 · 不限/)
      assert.ok(await button(dialog,'确认执行').isDisabled())
      await button(dialog,'取消').click()
      await button(dialog,'核对操作').click()
      await dialog.getByRole('checkbox').check()
      assert.equal(writes.length,0)
      await button(dialog,'确认执行').click()
      await button(dialog,'完成').waitFor()
      assert.match(await dialog.innerText(),/已调整每日限额/)
      assert.deepEqual(writes,[{op:'POST /api/account/limit',body:{target_id:'p_ward_6',limit:-1}}])
      await button(dialog,'完成').click()
      await connect.click()
      await button(dialog,'名下角色').click()
      await button(dialog,'下一页').click()
      assert.match(await rows.first().innerText(),/今日流转 8 石 \/ 不限/)
    }
    assert.equal(writes.length,owner?1:0)
    assert.deepEqual(errors,[])
    console.log('门下简报通过',width,owner?'主人凭证 · 校验、取消、确认与限额回读':'游玩凭证 · 只读、家书、行迹与分页')
  }finally{
    await page.close()
    server.close()
    server.closeAllConnections()
  }
}

try{
  for(const width of [320,1366])for(const owner of [false,true])await check(owner,width)
}finally{
  await browser.close()
}
