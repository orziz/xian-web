import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
const pack=await build({stdin:{contents:["estate","commands","demo","api"].map(name=>"export * from './src/"+name+".ts'").join('\n'),resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'})
const {land,budget,examples,demoWrite,survey,command,mergeSnapshot,estimateKey,materials}=await import('data:text/javascript;base64,'+Buffer.from(pack.outputFiles[0].contents).toString('base64'))
const start=()=>examples()[0]

test('普通地只返回一个可选编号，契价、动土费、日税及赠石分账',()=>{
  const r=start(),v=land(r),s=v.sites[0]
  assert.equal(v.std,6)
  assert.equal(v.sites.filter(s=>s.tier==='standard').length,1)
  assert.deepEqual([v.free,v.other,v.total],[14,4,18])
  const cave=budget(r,{kind:'cave',plot_id:s.id}),deed=budget(r,{kind:'plot',plot_id:s.id})
  assert.deepEqual([deed.tax,deed.total,deed.funds,cave.total,cave.landCost,cave.upkeep],[3,240,1250,180,0,6])
  const prime=budget(r,{kind:'cave',plot_id:v.sites[1].id})
  assert.deepEqual([prime.landCost,prime.total],[360,540])
  r.look.me.stones=245
  assert.throws(()=>command('build',{kind:'plot',plot_id:s.id},r),/还差 25/)
})

test('缺字段及行囊截断保持未知，空库存和免费均保留数值零',()=>{
  const r=start(),p=r.look.here.plots
  delete p.std_land_fee
  delete p.plans.cave.build_items
  delete p.free_prime
  delete r.look.me.stones
  const q=budget(r,{kind:'cave',plot_id:p.free_std_first})
  assert.equal(q.total,undefined)
  assert.equal(q.rows,undefined)
  assert.equal(q.missing,undefined)
  assert.equal(land(r).free,undefined)
  r.look.more={bag:5}
  assert.equal(materials(r,{spirit_ore:9})[0].have,undefined)
  r.look.bag=[]
  r.look.more={bag:0}
  assert.equal(materials(r,{spirit_ore:9})[0].missing,9)
  p.std_deed_price=0
  assert.equal(budget(r,{kind:'plot',plot_id:p.free_std_first}).total,0)
})

test('个人留地后建造只扣一次地价，重复购地及材料不足均不改变资产',()=>{
  const r=start(),s=land(r).sites[1]
  const order={kind:'plot',plot_id:s.id}
  demoWrite(r,'build',order)
  const held=land(r).sites.find(x=>x.id===s.id)
  assert.equal(held.tier,'owned')
  const cave={...order,kind:'cave',name:'墨竹居'}
  assert.equal(budget(r,cave).total,180)
  const before=structuredClone(r.look)
  assert.throws(()=>demoWrite(r,'build',order))
  assert.throws(()=>demoWrite(r,'build',{...cave,kind:'venue'}))
  assert.deepEqual(r.look,before)
  demoWrite(r,'build',cave)
  assert.equal(r.look.me.stones,740)
  assert.equal(land(r).sites.find(x=>x.id===s.id).vacant,false)
  demoWrite(r,'move',{dest:'lingxi_town'})
  assert.ok(!land(r).sites.some(x=>x.id===s.id))
  demoWrite(r,'move',{dest:'central_plaza'})
  assert.ok(r.look.here.places.some(o=>o.name==='墨竹居'))
})

test('公库付石，行囊出料，权限明确不足和余额未知独立处理',()=>{
  const r=start(),org=r.look.me.orgs[0]
  const hall={kind:'hall',name:'观山门',plot_id:land(r).sites[0].id}
  assert.throws(()=>command('build',hall,r),/组织/)
  const order={...hall,org_id:org.id}
  assert.equal(budget(r,order).funds,2600)
  demoWrite(r,'build',order)
  assert.equal(org.treasury_stones,1980)
  assert.equal(r.look.me.stones,1280)
  assert.equal(materials(r,{wood:12})[0].missing,3)
  org.can_build=false
  assert.match(budget(r,{...order,plot_id:land(r).sites[0].id}).problem,/营建权/)
  delete org.treasury_stones
  assert.equal(budget(r,order).funds,undefined)
})

test('石碑不占地，静室独建和母室接建使用不同报价',()=>{
  const r=start(),s=land(r).sites[1]
  const stele=command('build',{name:'听涛',kind:'stele',plot_id:s.id},r)
  assert.ok(!Object.hasOwn(stele.body,'plot_id'))
  assert.equal(budget(r,stele.body).total,35)
  assert.equal(budget(r,{kind:'room',plot_id:s.id}).total,450)
  demoWrite(r,'move',{dest:'pl_cloud'})
  const room=command('build',{name:'拂云',kind:'room',plot_id:s.id,parent_id:'pl_cloud',org_id:'not_owner'},r)
  assert.deepEqual(room.body,{kind:'room',name:'拂云',parent_id:'pl_cloud'})
  assert.equal(budget(r,room.body).total,60)
  assert.equal(budget(r,room.body).funds,2600)
})

test('价格和库存变更使旧预算失效，跨域增量不能沿用旧地块',()=>{
  const r=start(),s=land(r).sites[1],b={kind:'cave',plot_id:s.id}
  const key=estimateKey(r,b)
  r.look.here.plots.free_prime[0].price++
  assert.notEqual(key,estimateKey(r,b))
  r.look.here.plots.free_prime[0].price--
  r.look.bag.find(it=>it.key==='wood').qty--
  assert.notEqual(key,estimateKey(r,b))
  const next=mergeSnapshot(r,{snapshot:{},look:{zone:{id:'other'}}},'org')
  assert.equal(next.look.here.plots,undefined)
})

test('完整观测拒绝角色变化，重复分页不得重复计入',async()=>{
  const r=start()
  await assert.rejects(survey(r,async()=>({...r.look,me:{id:'unrelated'}})),/角色或位置/)
  const a=await survey(r,async()=>({...r.look,more:{bag:1}}))
  assert.equal(a.look.bag.length,r.look.bag.length)
  assert.equal(materials(a,{spirit_ore:4})[0].have,undefined)
})

test('室内药圃合并工料、共用地契，指定母本消耗实物，接建资格变化即停止',()=>{
  const r=start()
  demoWrite(r,'move',{dest:'pl_cloud'})
  const b={name:'听雨园',kind:'garden',plot_id:'obsolete',org_id:'old',parent_id:'pl_cloud',crop:'tea_leaf',root_id:'it_tea_leaf',cultivar:'雨前'}
  const cmd=command('build',b,r)
  assert.deepEqual(cmd.body,{kind:'garden',name:b.name,parent_id:b.parent_id,crop:b.crop,root_id:b.root_id,cultivar:b.cultivar,
    mats:{wood:7,spirit_ore:1,tea_leaf:1,it_tea_leaf:1}})
  const q=budget(r,cmd.body)
  assert.deepEqual([q.work,q.total,q.landCost,q.seconds,q.upkeep,q.funds],[180,180,0,135,6,2600])
  assert.deepEqual(r.look.here.plots.plans.garden.build_items,{wood:4,spirit_herb:2})
  assert.throws(()=>command('build',{...b,root_id:'it_lotus'},r),/母本/)
  assert.throws(()=>command('build',{...b,mats:{tea_leaf:2}},r),/母本/)
  const before=r.look.here.plots.free_std_count,cash=r.look.me.stones
  const done=demoWrite(r,'build',cmd.body)
  assert.equal(done.land_fee,0)
  assert.equal(done.cultivar_ugc.text,'雨前')
  assert.equal(r.look.bag.find(o=>o.key==='tea_leaf').qty,10)
  assert.equal(r.look.me.orgs[0].treasury_stones,2420)
  assert.equal(r.look.me.stones,cash)
  assert.equal(r.look.here.plots.free_std_count,before)
  const parent=r.look.here.places.find(p=>p.id==='pl_cloud')
  for(const field of ['under_construction','paused']){
    parent[field]=true
    assert.ok(!land(r).extension)
    assert.throws(()=>command('build',b,r),/母室/)
    assert.throws(()=>demoWrite(r,'build',cmd.body),/母室/)
    parent[field]=false
  }
})

test('个人接建不取赠石与绑定根苗，指定实物与同类通用配料不重复计数',()=>{
  const r=start()
  demoWrite(r,'move',{dest:'pl_cloud'})
  r.demo=false
  const b={kind:'garden',name:'听雨圃',parent_id:'pl_cloud',crop:'tea_leaf',root_id:'it_tea_leaf'}
  const {bag,me,here}=r.look
  here.plots.extension.owner='actor:'+r.id
  me.stones=200
  me.starter_stones=30
  assert.throws(()=>command('build',b,r),/灵石不足/)
  me.stones=210
  const root=bag.find(it=>it.id===b.root_id)
  root.bound=1
  assert.throws(()=>command('build',b,r),/绑定种苗/)
  assert.equal(budget(r,b).rows.find(row=>row.key===b.crop).have,0)
  root.bound=0
  root.qty=2
  const q=budget(r,command('build',b,r).body)
  assert.equal(q.selected.find(row=>row.key===b.crop).have,1)
  assert.equal(q.selected.find(row=>row.key===root.id).have,2)
  assert.equal(q.problem,'')
  assert.equal(q.total,q.funds)
})
