import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'

const pack=await build({entryPoints:['src/review.ts'],bundle:true,write:false,format:'esm',platform:'node'})
const {review}=await import('data:text/javascript;base64,'+Buffer.from(pack.outputFiles[0].text).toString('base64'))
const trade={id:'tr_1',status:'open',party_a:'p_2',party_b:'p_1',a_stones:7,b_stones:4,
  a_items:[{item_id:'it_tea',qty:3,display_name:'灵茶叶'}],b_items:[{item_id:'it_cu',qty:1}]}
const contract={id:'ct_1',status:'open',template:'sell',creator_id:'p_2',delivery_zone:'plaza',terms:{qty:4,price:40,item_key:'spirit_ore'}}
function fixture(target={},flags={},id='p_1'){
  const r={id,key:'local-key',demo:false,snap:{zones:{plaza:{name:'星枢广场'}}},
    look:{me:{id,name:'云川'},here:{people:[{id:'p_2',name:'止水'}]},bag:[{id:'it_cu',name:'赤铜'}]}}
  const calls=[],signal=new AbortController().signal
  const game={
    api:{call:async(key,secret,path,options)=>{
      assert.equal(secret,'')
      assert.equal(path,'health')
      assert.deepEqual(options,{signal})
      calls.push('health')
      return flags
    }},
    read:async(key,path,params,s)=>{
      assert.equal(key,r.key)
      assert.equal(path,'look')
      assert.equal(s,signal)
      calls.push(params.target)
      return structuredClone(target)
    }
  }
  const run=(path,body)=>review(game,r,{path,body:Object.freeze(body)},signal)
  const accept=(opts={})=>run('trade',{action:'accept',trade_id:'tr_1',...opts})
  const process=(action,opts={})=>run('contract',{action,contract_id:'ct_1',...opts})
  return {r,calls,run,accept,process}
}

test('演练、日常指令和商号报价不触发额外预检',async()=>{
  const f=fixture(trade)
  assert.equal(await f.run('train',{action:'study'}),null)
  assert.equal(await f.run('trade',{action:'npc_buy'}),null)
  f.r.demo=true
  assert.equal(await f.accept({heal:true}),null)
  assert.equal(await f.process('bid',{stones:1}),null)
  assert.deepEqual(f.calls,[])
})
test('面交按签收方视角列出双方钱物，使用中文名称且忽略无关字段',async()=>{
  const f=fixture({...trade,play_token:'test-value'})
  const result=await f.accept()
  assert.equal(result.交易对象,'止水')
  assert.equal(result.我交出,'4 灵石、赤铜 × 1')
  assert.equal(result.我收到,'7 灵石、灵茶叶 × 3')
  assert.ok(!JSON.stringify(result).includes('test-value'))
  assert.deepEqual(f.calls,['tr_1'])
})
test('过期、被替换、非本人或清单不完整的面交无法签收',async()=>{
  for(const change of [{id:'tr_9'},{status:'expired'},{party_b:'p_3'},{a_items:null},{b_stones:-50},{a_items:[{item_id:'it_2',qty:0}]},{heal:true},{inscribe:true}]){
    await assert.rejects(fixture({...trade,...change}).accept(),/变|失效|数量|清单|不符/)
  }
})
test('疗伤与落纹分别核实服务端能力、对方约定和实际材料',async()=>{
  const f=fixture({...trade,heal:true,a_qi:55,infusion_note:'余息尚在'},{trade_heal:true})
  const receive=await f.accept({heal:true})
  assert.match(receive.渡气疗伤,/55 修为.*余息尚在/)
  assert.deepEqual(f.calls,['health','tr_1'])
  const ink=await fixture({...trade,inscribe:true,inscription:{duration_sec:90,strain:1}},{living_arrays:true}).accept({inscribe:true})
  assert.equal(ink.对方消耗,'灵茶叶 × 3')
  assert.equal(ink.我收到,'7 灵石')
  assert.match(ink.落纹,/90 秒.*反噬/)
})
test('能力查询不带身份凭证，涉及多项特性时每项都须支持',async()=>{
  for(const [path,body] of [['trade',{heal:true}],['use',{mode:'erase'}],['make',{catalyst:'it_1'}],['build',{kind:'manage',crop:'tea_leaf'}],['contract',{witness:true}],['contract',{fill_qty:2}]]){
    const f=fixture()
    await assert.rejects(f.run(path,body),/未确认支持/)
    assert.deepEqual(f.calls,['health'])
  }
  const f=fixture({},{production_2701:true})
  await assert.rejects(f.run('make',{base:'it_1',shape:'3,1,2'}),/兵器形制/)
  assert.deepEqual(f.calls,['health'])
})
test('核对整单交割与旧约每手金额，不接受未经核实的拆单',async()=>{
  const f=fixture(contract)
  const whole=await f.process('accept')
  assert.equal(whole.我需支付,'40 灵石')
  assert.equal(whole.物品,'灵矿石 × 4')
  assert.equal(whole.交割地,'星枢广场')
  assert.deepEqual(f.calls,['ct_1'])
  await assert.rejects(fixture(contract,{contract_lots:true}).process('accept',{fill_qty:1}),/整单/)
  const old=fixture({...contract,template:'buy',terms:{qty:8,total_price:120,item_key:'tea_leaf',lot_qty:2}},{contract_lots:true})
  for(const n of [0,1,9,10])await assert.rejects(old.process('accept',{fill_qty:n}),/每手/)
  const partial=await old.process('accept',{fill_qty:4})
  assert.equal(partial.报酬总额,'60 灵石')
  assert.equal(partial.物品,'灵茶叶 × 4')
})
test('竞拍按当前最高价与加价幅度检查，成交后的旧契约不可复用',async()=>{
  const auction={...contract,template:'auction',highest_bid:62,terms:{...contract.terms,min_step:5}}
  const f=fixture(auction)
  await assert.rejects(f.process('bid',{stones:66}),/67 灵石/)
  const offer=await f.process('bid',{stones:72})
  assert.equal(offer.最低可出,'67 灵石')
  assert.equal(offer.我的出价,'72 灵石')
  await assert.rejects(fixture({...auction,status:'settled'}).process('bid',{stones:75}),/不再开放/)
  await assert.rejects(fixture({...auction,id:'ct_2'}).process('bid',{stones:75}),/变更/)
})
test('三方见证区分受托、双方签字与见证人最终确认',async()=>{
  const terms={witness:true,witness_status:'invited',target_id:'p_3',arbitrator_id:'p_1',arb_fee_bps:150}
  const vow={...contract,template:'vow',escrow_stones:300,terms}
  const flags={witness_vow:true},agree={witness:true},settle={...agree,ruling_winner:'p_2'}
  const judge=fixture(vow,flags)
  const result=await judge.process('accept',agree)
  assert.equal(result.见证费,'1.5%')
  assert.equal(result.托管押金,'300 灵石')
  await assert.rejects(judge.process('accept'),/勾选/)
  await assert.rejects(judge.process('settle',settle),/尚未接受/)
  await assert.rejects(fixture(vow,flags,'p_3').process('accept',agree),/没有待接受/)
  terms.witness_status='accepted'
  assert.equal((await fixture(vow,flags,'p_3').process('settle',settle)).本次签给,'止水')
  await assert.rejects(judge.process('settle',settle),/尚未一致/)
  terms.witness_winner='p_2'
  const final=await judge.process('settle',settle)
  assert.equal(final.确认结给,'止水')
})
test('旧拜帖、已离开成员、商号结余和接任人变化均拦截提交',async()=>{
  const f=fixture({applications:[{id:'ticket_a',actor_id:'actor'}],members:[{actor_id:'m1'}]})
  await f.run('join',{action:'approve',org_id:'org_a',target_id:'ticket_a'})
  await assert.rejects(f.run('join',{action:'reject',org_id:'org_a',target_id:'actor'}),/失效/)
  await assert.rejects(f.run('join',{action:'grant',org_id:'org_a',target_id:'gone'}),/名册/)
  const s=fixture({npc_shop:{can_appoint_steward:true,steward_id:'p_1',withdrawable:4}})
  await assert.rejects(s.run('join',{action:'withdraw',org_id:'npc_a',amount:5}),/结余/)
  await assert.rejects(s.run('join',{action:'steward',org_id:'npc_a',target_id:'p_1'}),/掌柜/)
})
