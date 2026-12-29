import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadSource} from './load.mjs'

const {readStream,retryDelay,fieldLines,custody,beginBattle,recordBattle,mergeSnapshot,command,suggestions}=await loadSource('stream','receipts','battleHistory','api','commands','actions/suggestions')

test('流式 UTF-8、分段 CRLF、多行、心跳、残帧与重连上限',async()=>{
  const input=': ping\r\nevent: hello\r\ndata: {"version":"测试"}\r\n\r\n'+
    'id: 23\nevent: world\ndata: {"kind":"战斗",\ndata: "id":23}\n\n'+
    'event: cursor\rdata: {"scanned_id":32}\r\revent: dm\ndata: {"id":'
  const body=new ReadableStream({start(c){for(const byte of new TextEncoder().encode(input))c.enqueue(Uint8Array.of(byte));c.close()}})
  const events=[]
  await readStream(body,(...x)=>events.push(x),()=>{})
  assert.deepEqual(events,[['hello',{version:'测试'},undefined],['world',{kind:'战斗',id:23},'23'],['cursor',{scanned_id:32},undefined]])
  assert.deepEqual([0,1,2,3,4,5,1000].map(retryDelay),[1000,2000,4000,8000,16000,30000,30000])
  assert.equal(body.locked,false)
})

test('损坏推送终止消费并释放读锁',async()=>{
  let aborted=false
  const stream=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('event: world\ndata: {bad}\n\n'))},cancel(){aborted=true}})
  await assert.rejects(readStream(stream,()=>assert.fail(),()=>{}),SyntaxError)
  assert.ok(aborted&&!stream.locked)
})

test('在制留养单件与整批按北京时间显示，增量快照到期清除',()=>{
  const data={id:'it_1',item_key:'blade',role:'repair',state:'旧器修补中',ready_at:3600,remaining:5}
  assert.match(custody(data)[0].due,/09:00:00/)
  const items=[data,{...data,role:'recast',state:'旧器重铸中'},{...data,role:'parent',state:'亲兽育种中',remaining:0}]
  assert.deepEqual(custody(items).map(i=>i.title),['旧器修补中 · 退火','旧器重铸中 · 退火','亲兽育种中 · 留养'])
  assert.equal(custody(items)[2].ready,true)
  const r={look:{me:{id:'p'},zone:{id:'z'},forming:items,here:{}},snap:{world_epoch:'a',zones:{z:{}}}}
  const fresh=mergeSnapshot(r,{look:{forming:null},snapshot:{world_epoch:'a'}},'here')
  assert.deepEqual(custody(fresh.look.forming),[])
})

test('赶路多段遇伏去重，击毙、地面掉落、隐阵、哑雷和守门分别记账',()=>{
  const intercept={kind:'array',load:1.1023,ward:0,killed:true,charges_left:0}
  const first={intercept,beast_id:'wolf',ground_stones:18}
  const second={intercept:{kind:'trap',load:.2358,ward:.762,killed:false},beast_id:'bear'}
  const lines=fieldLines({encounters:[first,second],beast_ambush:second})
  assert.equal(lines.length,2)
  assert.match(lines[0],/杀阵.*击毙.*护体余 0%.*1.1023.*余 0 次.*地上遗落 18/)
  assert.match(lines[1],/机关.*受创未死.*76.2%.*0.2358/)
  assert.doesNotMatch(lines[1],/次|遗落/)
  assert.match(fieldLines({kind:'beast_siege_repelled',ref:{place_id:'pl',beast_id:'wolf',intercept,loot_stones:18}})[0],/地上遗落 18/)
  assert.match(fieldLines({kind:'array_triggered',ref:{charges_left:0}})[0],/余 0 次/)
  assert.match(fieldLines({trap:{triggered:true,dud:true}})[0],/机关.*未能发动/)
  assert.match(fieldLines({trap:{triggered:true,kind:'array',stamina_loss:8.23,injured_min:12,kill_power:52,burned_out:true}})[0],/阵威 52.*负伤 12 分钟.*损失精力 8.23.*崩碎/)
  assert.doesNotMatch(fieldLines({intercept:{kind:'array',load:.3,killed:false}})[0],/余 .*次/)
  assert.deepEqual(fieldLines({kind:'say_dm',ref:{message_id:33}}),[])
})

test('迎敌负载只随同一场交锋保留，地面灵石不计入胜利所得',()=>{
  const r={snap:{world_epoch:'e'},id:'p',look:{me:{id:'p',name:'云'},here:{}}}
  const combat={id:'f1',members:[]}
  const beast_ambush={combat,intercept:{kind:'array',load:.3234,ward:.7,killed:false}}
  assert.equal(recordBattle(r,{beast_ambush},{path:'take',body:{}}),undefined)
  r.look.combat=combat
  beginBattle(r)
  const result=recordBattle(r,{won:true,ground_stones:19},{path:'fight',body:{}})
  assert.match(result.strikes[0],/负载 0.3234/)
  assert.deepEqual(result.rewards,[])
  r.look.combat={id:'f2'}
  beginBattle(r)
  assert.deepEqual(recordBattle(r,{won:false},{path:'fight',body:{}}).strikes,[])
})

test('2903/2904 协议：功法忘却风险校验、多目标私信上下限、碎星古境入口与路径候选',()=>{
  const r={
    id:'p_1',
    snap:{zones:{starfall_gorge:{id:'starfall_gorge',name:'落星剑峡',safety:'wild'}}},
    look:{
      me:{id:'p_1',name:'清辞',orgs:[]},
      zone:{
        id:'starfall_gorge',
        name:'落星剑峡',
        safety:'wild',
        ancient_realm:{title:'碎星古境',entry:'rift',entry_zone:'starfall_gorge'},
      },
      here:{places:[],people:[],pools:[],arrays:[],ground:[]},
      bag:[],
      manuals:[{id:'man_1',name:'引气诀',comprehension:50}],
    },
  }
  const f=command('train',{action:'forget',manual_id:'man_1'},r)
  assert.deepEqual(f.body,{action:'forget',manual_id:'man_1'})
  assert.match(f.risk||'',/彻底清零/)
  const dm=command('say',{channel:'dm',target_id:'p_a, p_b，p_a ,p_c',text:'集合'},r)
  assert.equal(dm.body.target_id,'p_a,p_b,p_c')
  assert.throws(()=>command('say',{channel:'dm',target_id:'a,b,c,d,e,f,g',text:'多'},r),/最多.*6/)
  assert.throws(()=>command('say',{channel:'anonymous_dm',target_id:'p_a,p_b',text:'匿'},r),/单人/)
  assert.equal(suggestions(r,'dest')[0].id,'rift')
  r.look.zone={id:'rift_forest',name:'青瘴古林',safety:'wild',ancient_realm:{title:'碎星古境',paths:{starfall_gorge:'落星剑峡',rift_garden:'古宗灵圃'}}}
  assert.deepEqual(suggestions(r,'dest').slice(0,2).map(x=>x.id),['starfall_gorge','rift_garden'])
})
