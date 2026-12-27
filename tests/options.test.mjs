import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
const packed=await build({stdin:{contents:["options","commands","demo","names","catalog"].map(name=>"export * from './src/"+name+".ts'").join('\n'),resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'})
const {energySources,expandVisible,namesFor,fieldText,command,fields,defaults,verbs,examples,distinguish,visibleTradeItems,archiveItems,rememberMessageSources,contacts,links,rememberPlaces,shopGoods,applications}=await import('data:text/javascript;base64,'+Buffer.from(packed.outputFiles[0].contents).toString('base64'))
test('所有动作中标识对象的字段都有选择器，文本框不收对象编号',()=>{
  const r=examples()[0]
  for(const [path,[,id,modes]] of Object.entries(verbs))for(const mode of modes.length?modes:['']){
    for(const template of path==='contract'?['sell','buy','auction','vow','bounty','deliver']:['']){
      const values=defaults(path,{[id]:mode,template},r)
      for(const f of fields(path,values)){
        if(path==='build'&&mode==='manage'&&f.key==='name'||/_id$|_key$|^target$|^dest$|^target_zone$|^route$|^base$|^catalyst$|^goods$|^want_items$|^ruling_winner$|^shape$|^pages$/.test(f.key)){
          assert.ok(!['text','area','password','number'].includes(f.kind),path+'/'+mode+'/'+f.key)
        }
      }
    }
  }
})
test('提案指定的是对方实物，批次同名能区分，绑定品与不可见库物不提供',()=>{
  const r=examples()[0]
  const rows=[{id:'it_a',name:'玄玉',qty:3},{id:'it_b',name:'玄玉',qty:5},{id:'it_c',name:'玄玉',qty:1,bound:true}]
  const options=distinguish(visibleTradeItems({visible_items:rows}))
  assert.equal(options.length,2)
  assert.notEqual(options[0].selectionLabel,options[1].selectionLabel)
  const cmd=command('trade',{action:'offer',partner_id:'p_ning',want_items:{[options[1].id]:4}},r)
  assert.deepEqual(cmd.body.want_items,[{item_id:'it_b',qty:4}])
  assert.equal(archiveItems({vault_hidden:true,vault_items:rows}).length,0)
})
test('商号原件和品种分别传相应字段，选择器附加数据不进入请求',()=>{
  const r=examples()[0]
  const rows=shopGoods(r,{npc_shop:{sell_prices:{tea_leaf:6}},npc_stock:{tea_leaf:5},npc_lots:[{id:'rare',name:'玉佩',qty:1,unit:188}]})
  for(const [i,o] of rows.entries()){
    const cmd=command('trade',{action:'npc_buy',partner_id:'npc_yun',qty:1,goodsType:o.goodsType,goods:o.id},r)
    assert.deepEqual(cmd.body,{partner_id:'npc_yun',qty:1,action:'npc_buy',[i?'item_id':'item_key']:o.id})
  }
})
test('撤帖与退门分开，拜帖失效后不能误发退门',()=>{
  const r=examples()[0],ticket=applications(r)[0]
  const order={action:'retract',target_id:ticket.id}
  assert.deepEqual(command('join',order,r).body,{action:'leave',org_id:ticket.org_id,target_id:ticket.id})
  delete r.snap.orgs[1].pending
  assert.throws(()=>command('join',order,r),/未找到该拜帖/)
  assert.deepEqual(command('join',{action:'leave',org_id:'org_cloud',target_id:ticket.id},r).body,{action:'leave',org_id:'org_cloud'})
})
test('联系人忽略匿名消息并隔离角色与纪元，异地联结排除当前位置',()=>{
  const [r,other]=examples()
  rememberMessageSources(r,[{from_name:'同道甲',from_id:'p_named'},{from_name:'隐去',from_id:'p_hidden',anonymous:true}])
  const seen=(role,id)=>contacts(role,[]).some(o=>o.id===id)
  assert.ok(seen(r,'p_named'))
  assert.ok(!seen(r,'p_hidden'))
  assert.ok(!seen(other,'p_named'))
  rememberPlaces(r)
  assert.ok(!links(r,'pl_portal').some(o=>o.zone_id===r.look.zone.id))
  assert.ok(links(r,'pl_portal').some(o=>o.id==='pl_lingxi'))
  r.snap.world_epoch='next'
  assert.ok(!seen(r,'p_named'))
})
test('按量引灵区分实物、阵眼、自身与流通石，媒介和投料分别编码',()=>{
  const r=examples()[0]
  r.look.here.arrays=[{id:'arr_test',name:'天枢阵',fuel_hours:8}]
  assert.equal(energySources(r).find(o=>o.id==='@arr_test').unit,'小时')
  const mats={'@stones':2,'@it_jade':4,'@arr_test':3,it_spirit_ore:1}
  assert.deepEqual({...command('make',{mode:'forge',fire_mode:'mid',mats},r).body.mats},mats)
  const flags=command('say',{channel:'anonymous_dm',text:'听风',target_id:'p_demo',with_item_id:'@self:2'},r)
  assert.equal(flags.body.with_item_id,'@self:2')
  assert.match(flags.risk,/折寿/)
  assert.match(flags.risk,/匿名/)
  assert.match(fieldText('mats',mats,namesFor(r)),/碧玉晶 · 引灵 4/)
  assert.doesNotMatch(fieldText('mats',mats,namesFor(r)),/it_|@|arr_test/)
  assert.throws(()=>command('look',{with_item_id:'@stones:1'},r),/流通灵石/)
  for(const bad of ['@it_jade:0','@self:-1','@it_jade:121','@arr_test:9','@it_jade:1:1'])assert.throws(()=>command('look',{with_item_id:bad},r))
  assert.throws(()=>command('train',{action:'meditate',mats:{it_jade:1}},r),/只可引灵/)
  assert.throws(()=>command('train',{action:'meditate',mats:{'@stones':r.look.me.stones}},r),/不足/)
  assert.throws(()=>command('use',{mode:'auto',item_id:'it_jade',qi:1,mats:{'@self':3}},r),/不能同时使用/)
})
test('同名实物跨批次可核对，形制和功法区间带校验',()=>{
  const r=examples()[0]
  r.look.bag.push({id:'other_jade',name:'碧玉晶',qty:1})
  assert.match(fieldText('mats',{other_jade:1},namesFor(r)),/第 2 批/)
  assert.equal(command('make',{mode:'forge',fire_mode:'mid',mats:{it_jade:1},shape:'3,1,2'},r).body.shape,'3,1,2')
  assert.throws(()=>command('make',{mode:'forge',fire_mode:'mid',mats:{it_jade:1},shape:'3,,1'},r),/导流/)
  assert.throws(()=>command('train',{action:'impart',manual_id:'m',pages:'4-1'},r),/结束页/)
  assert.equal(command('train',{action:'impart',manual_id:'m',pages:'31-60'},r).body.pages,'31-60')
})
test('观测清单按服务器页码续读，身份、场所或批次变化时保留原始快照',async()=>{
  const r=examples()[0]
  const {me,zone}=r.look
  r.look.more={bag:4,people:2}
  const read=async page=>({me,zone,page,bag:[{id:'lot'+page}],here:{people:[{id:'peer'+page}]},more:{bag:4-page,people:2-page}})
  const first=await expandVisible(r,read,2)
  assert.equal(first.catalogPage,2)
  assert.equal(first.here.people.length,2)
  const next=await expandVisible({...r,look:first},read)
  assert.deepEqual(next.bag.map(o=>o.id),['lot1','lot2','lot3','lot4'])
  assert.equal(next.here.people.length,2)
  assert.equal(first.bag.length,2)
  await assert.rejects(expandVisible(r,async n=>({...await read(n),me:{id:'other'}})),/变化/)
  await assert.rejects(expandVisible(r,async n=>({...await read(n),zone:{...zone,inside:'elsewhere'}})),/变化/)
  await assert.rejects(expandVisible(r,async n=>({...await read(n),bag:[{id:'same'}]})),/变化/)
})
