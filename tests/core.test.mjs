import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {build} from 'esbuild'
import {createServer} from '../tools/server.mjs'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'

const pack=await build({stdin:{contents:"export * from './src/api';export * from './src/store';export * from './src/model';export * from './src/commands';export * from './src/demo';export * from './src/battleHistory'",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'})
const core=await import('data:text/javascript;base64,'+Buffer.from(pack.outputFiles[0].text).toString('base64'))
const {Game,Api,ApiError,parseMats,command,fields,defaults,examples,mergeSnapshot,seal,unseal,withoutSecrets,verbs}=core
const snap=(id='p_1')=>({revision:'old',snapshot:{zones:{zone:{id:'zone'}},world_epoch:'w1',events:[1]},look:{me:{id,name:'云川'},zone:{id:'zone'}},here:{people:[1],pools:[2]}})
const fake=async(t)=>{
  const orig=global.fetch
  global.location=new URL('http://127.0.0.1:37127/')
  t.after(()=>{global.fetch=orig;delete global.location})
}
const ok=data=>Response.json({ok:true,data})
const fail=(status=409)=>Response.json({ok:false,error:{error_code:'STOPPED',reason:'未通过'}},{status})
test('66 个地域坐标无重复，演练角色数据隔离',async()=>{
 const [a,b]=examples()
 assert.equal(Object.keys(a.snap.zones).length,66)
 assert.equal(new Set(Object.values(a.snap.zones).map(z=>z.x+'/'+z.y)).size,66)
 a.look.bag[0].qty=0
 assert.ok(b.look.bag[0].qty>0)
})
test('增量快照只覆盖返回字段，重置清掉旧记录，拒绝身份变化',()=>{
 const a=mergeSnapshot(undefined,snap(),'here')
 const b=mergeSnapshot(a,{snapshot:{population:17},look:{},here:{people:[]}},'here')
 assert.equal(b.snap.events.length,1);assert.deepEqual(b.look.here,{people:[],pools:[2]})
 const c=mergeSnapshot(b,{...snap(),here:{places:[]}},'bag')
 assert.deepEqual(c.look.here,{places:[]})
 assert.throws(()=>mergeSnapshot(b,snap('another'),'bag'),/身份/)
 assert.throws(()=>mergeSnapshot(b,{snapshot:{}},'bag'),/凭证/)
})
test('材料合并、中文标点、非法用量与可见库存检查',()=>{
 assert.deepEqual({...parseMats('abc:2，abc：2,ore')},{abc:4,ore:1})
 for(const s of ['x:0','x:-1','x:2.4','x:1:2',':2','x:9007199254740992'])assert.throws(()=>parseMats(s))
 const r=examples()[0]
 assert.throws(()=>command('make',{mode:'forge',mats:{it_jade:4}},r),/不足/)
 assert.throws(()=>command('give',{target_id:'p_2'},r),/请选择/)
 const c=command('trade',{action:'offer',partner_id:'p_2',want_items:'it_a:3',my_items:{it_jade:1}},r)
 assert.deepEqual(c.body.want_items,[{item_id:'it_a',qty:3}])
 assert.deepEqual(c.body.my_items,[{item_id:'it_jade',qty:1}])
 assert.equal(command('account/profile',{intuition:'off'},r).body.intuition,false)
})
test('每种指令都可以构造合法字段，不转发未知参数',()=>{
 const r=examples()[0]
 for(const [path,[,id,modes]] of Object.entries(verbs))for(const mode of modes.length?modes:['']){
   const v=defaults(path,id?{[id]:mode}:{},r)
   if(path==='contract')v.template='buy'
   for(const f of fields(path,v))if(f.required&&!v[f.key])v[f.key]='example'
   if(path==='give')v.stones=5
   if(path==='account/profile')v.gender='male'
   if(path==='account/limit')v.limit=100
   if(path==='join'&&mode==='retract'){r.snap.orgs[1].pending='request_a';v.target_id='request_a'}
   if(path==='make')v.mats={it_jade:1}
   if(mode==='copy')v.manual_id='a'
   v.unknown_attribute='ignored'
   const result=command(path,v,r)
   assert.equal(result.body.unknown_attribute,undefined)
   if(mode==='retract')assert.deepEqual(result.body,{action:'leave',org_id:r.snap.orgs[1].id,target_id:'request_a'})
   else if(mode==='unelect')assert.deepEqual(result.body,{action:'elect',org_id:v.org_id})
   else if(id)assert.equal(result.body[id],mode)
 }
})
test('无意中超时不重发，手动重试复用同角色同请求键，明确回复后换键',async t=>{
 await fake(t)
 const api=new Api(),requests=[]
 global.fetch=async(url,init)=>{
   requests.push({url:String(url),body:JSON.parse(init.body),headers:init.headers})
   if(requests.length===1)throw new Error('lost')
   if(requests.length===2)return fail(502)
   if(requests.length===3)return fail(409)
   return ok({})
 }
 const post=(k,b)=>api.call(k,'dummy','train',{body:b})
 await assert.rejects(post('a',{action:'meditate',mats:{}}),e=>e.uncertain)
 assert.equal(requests.length,1)
 await assert.rejects(post('a',{mats:{},action:'meditate'}),e=>e.uncertain)
 await assert.rejects(post('a',{action:'meditate',mats:{}}),e=>!e.uncertain)
 await post('a',{action:'meditate',mats:{}})
 await post('b',{action:'meditate',mats:{}})
 const ks=requests.map(r=>r.body.idem_key)
 assert.equal(ks[0],ks[1]);assert.equal(ks[1],ks[2]);assert.notEqual(ks[2],ks[3]);assert.notEqual(ks[3],ks[4])
 assert.ok(requests.every(r=>!r.url.includes('dummy')&&r.headers.Authorization==='Bearer dummy'))
 await assert.rejects(api.call('a','dummy','admin/bless',{body:{}}))
})
test('注册回执丢失时在本次会话沿用注册秘密，不混用不同申请',async t=>{
 await fake(t)
 const api=new Api(),keys=[]
 global.fetch=async(_,init)=>{keys.push(JSON.parse(init.body).registration_secret);return keys.length<2?fail(502):ok({play_token:'sample'})}
 await assert.rejects(api.register({name:'甲',invite_code:'test'}))
 await api.register({name:'甲',invite_code:'test'})
 await api.register({name:'甲',invite_code:'test'})
 assert.equal(keys[0].length,64);assert.equal(keys[0],keys[1]);assert.notEqual(keys[1],keys[2])
})
test('密文不包含令牌，错误口令失败，回执过滤凭证',async()=>{
 const rows=[{token:'only-for-unit-testing',face:3,id:'p_3'}]
 const a=await seal('a-long-example',rows),b=await seal('a-long-example',rows)
 assert.notEqual(a,b);assert.ok(!a.includes(rows[0].token))
 assert.deepEqual(await unseal('a-long-example',a),rows)
 await assert.rejects(unseal('incorrect',b))
 assert.deepEqual(withoutSecrets({nest:{play_token:'p',owner_token:'o',bind_code:'c',registration_secret:'s',invite_code:'i',note:'ok'}}),{nest:{note:'ok'}})
})
test('多号操作按角色隔离、保持次序、失败隔离并允许中途停止',async t=>{
 await fake(t)
 const g=new Game(),bindings=[]
 global.fetch=async(u,init)=>{
   const id=init.headers.Authorization.slice(7)
   if(init.method==='GET')return ok(snap(id))
   bindings.push(id)
   if(id==='p_1')return fail(400)
   return ok({note:'完成'})
 }
 const keys=[]
 for(const id of ['p_1','p_2','p_3'])keys.push(await g.connect(id))
 g.choose(keys[1])
 const reports=[],ctl=new AbortController(),cmd={title:'打坐',path:'train',body:{action:'meditate'}}
 await g.dispatch(keys.map(key=>({key,cmd})),r=>{reports.push(r);if(reports.length===2)ctl.abort()},ctl.signal)
 assert.deepEqual(bindings,['p_1','p_2'])
 assert.deepEqual(reports.map(r=>r.ok),[false,true])
 assert.equal(g.get(keys[0]).logs[0].ok,false);assert.equal(g.get(keys[1]).logs[0].ok,true)
 assert.equal(g.get(keys[2]).logs.length,0)
 assert.equal(g.current,keys[1])
 g.lock()
 assert.equal(g.live.length,0);assert.equal(g.role.demo,true)
 await assert.rejects(g.execute(keys[0],cmd))
})
test('指令成功而同步失败时不重复写入，阻止重复点击',async t=>{
 await fake(t)
 const g=new Game()
 global.fetch=async()=>ok(snap())
 const key=await g.connect('dummy')
 let writes=0,resolve
 global.fetch=async(url,init)=>{
   if(init.method==='GET')return fail(502)
   writes++
   return await new Promise(r=>resolve=r)
 }
 const cmd={path:'train',title:'打坐',body:{action:'meditate'}}
 const first=g.execute(key,cmd)
 await assert.rejects(g.execute(key,cmd),/正在执行/)
 resolve(ok({note:'成功'}))
 const res=await first;assert.ok(res.ok);assert.equal(writes,1)
 assert.match(g.get(key).warning,/刷新失败/)
})
test('断开后迟到的快照不会污染新角色',async t=>{
 await fake(t)
 const g=new Game()
 global.fetch=async()=>ok(snap())
 const key=await g.connect('dummy')
 let resolve
 global.fetch=async()=>new Promise(r=>resolve=r)
 const read=g.sync(key)
 g.remove(key)
 resolve(ok(snap('late')))
 assert.equal(await read,false);assert.ok(g.role.demo)
})
test('客户端服务只转发白名单接口，拒绝跨站写入，无 Cookie 转发或静态目录泄漏',async t=>{
 const seen=[]
 const server=await createServer({request:async(url,i)=>{seen.push({url,i});return ok({})}})
 server.listen(0,'127.0.0.1');await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const post=(path,from=origin,params={})=>fetch(origin+path,{method:'POST',headers:{origin:from,'content-type':'application/json',cookie:'session=fake',authorization:'Bearer safe-example'},body:JSON.stringify(params)})
 assert.equal((await post('/api/train','https://example.org')).status,403)
 assert.equal((await post('/api/admin/tick')).status,404)
 assert.equal((await post('/api/train?token=none')).status,400)
 assert.equal((await fetch(origin+'/api/look?inspect=true')).status,400)
 assert.equal((await fetch(origin+'/src/api.ts')).status,404)
 assert.equal((await fetch(origin+'/api/snapshot?panel=here')).status,200)
 assert.equal((await post('/api/train',origin,{action:'stop'})).status,200)
 assert.equal(seen.length,2)
 assert.equal(seen[1].url,'https://xian.orzi.me/api/train')
 assert.equal(seen[1].i.headers.Authorization,'Bearer safe-example')
 assert.equal(seen[1].i.headers.cookie,undefined)
 assert.equal(seen[1].i.redirect,'error')
})


function battleFixture(){
 const r=examples()[0]
 r.demo=false
 const v={id:'pool_mountain_wolf',name:'霜牙狼',type:'beast'}
 r.look.here.pools=[v]
 r.look.combat={id:'live-round',source:'hunt',members:[{id:r.id},{id:v.id,beast:true}]}
 core.beginBattle(r)
 const report={round:3,finished:true,actions:[{id:r.id,mode:'hunt',targets:[v.id],hits:[{target:v.id}]},{id:v.id,mode:'pounce',body_dead:true}]}
 return {r,v,report,cmd:{path:'fight',body:{target_id:v.id,mode:'hunt'},title:'猎妖'}}
}
test('即时胜利没有轮报，后补的简报保留掉落和名字',()=>{
 const {r,v,report,cmd}=battleFixture()
 core.recordBattle(r,{won:true,beast:v.id,drop:{id:'it_hide',display_name:'狼皮',qty:4},loot_stones:13},cmd)
 r.look.combat=null;r.look.here.pools=[]
 core.recordBattle(r,{last_round:report})
 const receipt=core.latestReceipt(r)
 assert.equal(receipt.title,'猎妖胜利')
 assert.match(receipt.message,/狼皮 × 4/)
 assert.equal(receipt.target,'霜牙狼')
 assert.equal(core.battleName(r,v.id,r.reports[0]),'霜牙狼')
})
test('延迟结算凭战前姓名还原兽名，重复回合不重复记奖',()=>{
 const {r,v,report}=battleFixture()
 r.look.combat=null;r.look.here.pools=[]
 const result=core.recordBattle(r,{last_round:{...report,result:{won:true,beast:v.id,drops:[{name:'兽骨',gained_qty:2,qty:12}]}}})
 assert.equal(result.target,'霜牙狼')
 assert.match(result.message,/兽骨 × 2/)
 assert.equal(core.recordBattle(r,{last_round:report}),undefined)
 assert.equal(r.reports.length,1)
 assert.equal(core.latestReceipt(r).message,result.message)
 r.look.here.pools=[{...v,name:'新妖兽'}]
 core.beginBattle(r)
 assert.equal(core.latestReceipt(r),undefined)
 assert.equal(core.battleName(r,v.id,r.reports[0]),'霜牙狼')
 assert.equal(core.battleName(r,v.id),'新妖兽')
})
test('另一角色没有姓名来源时不显示妖兽编号，不凭护体推断胜利',()=>{
 const {r,v,report}=battleFixture()
 const other=examples()[1]
 other.demo=false
 const result=core.recordBattle(other,{last_round:{...report,actions:[{id:other.id,mode:'hunt',targets:[v.id]},{id:v.id,mode:'pounce',ward:0}]}})
 assert.equal(result.won,undefined)
 assert.equal(result.rewards.length,0)
 assert.doesNotMatch(result.message,/pool_|霜牙狼|胜利/)
 assert.equal(core.battleName(other,v.id),'未知妖兽')
 assert.equal(core.battleName(r,v.id),'霜牙狼')
})
test('服务端只给本轮回执名字，也能还原战报，战败不报胜',()=>{
 const {r,v,report,cmd}=battleFixture()
 const other=examples()[1]
 other.demo=false
 const result=core.recordBattle(other,{round_report:report,won:false,beast:'玄霜狼',injured_min:9,note:'被 '+v.id+' 反击'},cmd)
 assert.equal(result.title,'交锋失利')
 assert.match(result.message,/玄霜狼.*9 分钟.*玄霜狼/)
 assert.equal(core.battleName(other,v.id,other.reports[0]),'玄霜狼')
 assert.equal(core.battleName(r,v.id),'霜牙狼')
})

