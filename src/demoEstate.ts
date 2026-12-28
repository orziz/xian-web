import { type Role, type Data, baseZones, display, list, tr } from './model'
import { extensionQuote, transferable } from './estate'

// Example prices and inventories only. Each sample role has its own local world.
const safeStock:Record<string,number>={central_plaza:6,lingxi_town:8,spirit_market:2,sunken_port:5,beiguan_post:3,west_courier_town:4}
const primeLots:[string,number,number,number,number][]=[
  ['临水台',360,5,4,1],['听松坡',420,5,3,3],['栖霞涧',520,7,6,2],['望月坪',660,8,8,2],
  ['落星渡',780,9,6,5],['照雪峰',960,12,10,3],['凝碧谷',1180,14,8,7],['云海天池',1880,20,15,5]
]
const plan=(build_stones:number,build_items:Record<string,number>,daily_upkeep:number,build_sec:number)=>
  ({build_stones,build_items,daily_upkeep,build_sec})
function otherVacancies(id:string,visited?:Map<string,Data>){
  return Object.fromEntries(Object.entries(safeStock).filter(([zone])=>zone!==id)
    .map(([zone,n])=>[zone,visited?.get(zone)?.plots.free_std_count??n]))
}
export function samplePlots(id:string):Data{
  const safe=baseZones[id]?.safety==='safe'
  const count=safeStock[id]??4
  return {
    total:count+primeLots.length+(safe?4:0),free_std_count:count,free_std_first:id+'_std_1',
    std_land_fee:safe?0:60,std_deed_price:safe?240:150,std_daily_tax:safe?3:2,
    free_prime:primeLots.map(([name,price,daily_tax,qi,def],i)=>({id:id+'_prime_'+(i+1),name,price,daily_tax,qi,def})),
    safe_vacancies:otherVacancies(id),crops:{spirit_herb:'聚灵草',tea_leaf:'灵茶叶',lotus:'碧水莲'},native_crop:'spirit_herb',
    plans:{
      cave:plan(180,{wood:8,spirit_ore:4},6,120),room:plan(90,{wood:4,spirit_ore:2},3,80),
      garden:plan(120,{wood:4,spirit_herb:2},4,90),hall:plan(620,{wood:12,spirit_ore:6,red_copper:8},14,360),
      venue:plan(420,{wood:16,spirit_ore:10,jade:3},10,240),
      portal:plan(1340,{star_crystal:4,jade:6,red_copper:10,spirit_ore:12,wood:15,paper:2},22,600),
      stele:plan(35,{spirit_ore:2},1,30)
    }
  }
}

const visits=new WeakMap<Role,Map<string,Data>>()
export function sampleVisit(r:Role,id:string,create:(id:string)=>Data){
  const visited=visits.get(r)??new Map<string,Data>()
  visits.set(r,visited)
  visited.set(r.look.zone.id,r.look.here)
  const here=visited.get(id)??create(id)
  here.plots.safe_vacancies=otherVacancies(id,visited)
  return here
}
export function sampleExtension(r:Role){
  const {here,zone}=r.look
  const parent=list(here.places).find(p=>p.id===zone.inside)
  delete here.plots.extension
  if(parent?.owner&&parent.kind!=='stele'&&!parent.paused&&!parent.under_construction&&
    (parent.owner_id===r.id||list(r.look.me.orgs).some(o=>o.id===parent.owner_id&&o.can_build))){
    here.plots.extension={...plan(60,{wood:3,spirit_ore:1},2,45),parent_id:parent.id,owner:parent.owner}
  }
}

// Allocate against a copy so even a late shortage leaves all assets untouched.
function consumeMaterials(items:Data[],b:Data,required:Data,crops:Data){
  const bag=items.map(it=>({...it}))
  const recipe={...required}
  if(b.kind==='garden'){
    const crop=b.crop||'spirit_herb'
    if(!Object.hasOwn(crops,crop))throw new Error('演练只支持本地列出的根苗。')
    delete recipe.spirit_herb
    recipe[crop]=2
  }
  const custom=b.mats&&Object.keys(b.mats).length
  const used=new Map<string,number>()
  const selections:Data=custom?b.mats:recipe
  // Specific batches are reserved before generic item keys.
  const specific=(k:string)=>Number(bag.some(it=>it.id===k))
  for(const [key,qty] of Object.entries(selections).sort(([a],[b])=>specific(b)-specific(a))){
    if(!Number.isSafeInteger(qty)||qty<1)throw new Error('材料数量无效。')
    let missing=qty
    for(const it of bag){
      if(!missing||it.kind==='deed'||(it.id!==key&&it.key!==key))continue
      if((b.parent_id||b.org_id)&&!transferable(it)){
        if(key===it.id)throw new Error('接建和公产不能投入绑定赠品。')
        continue
      }
      const take=Math.min(it.qty,missing)
      it.qty-=take;missing-=take
      used.set(it.key,(used.get(it.key)??0)+take)
    }
    if(missing)throw new Error((items.find(it=>it.id===key||it.key===key)?.name||tr(key))+' 还差 '+missing+' 份。')
  }
  if(b.kind==='garden'&&b.root_id&&!items.some(i=>i.id===b.root_id&&i.key===(b.crop||'spirit_herb')&&selections[i.id]>0))throw new Error('母本须为投入的同种种苗。')
  if(custom){
    if(b.kind==='garden'){
      const crop=b.crop||'spirit_herb'
      if(used.get(crop)===1){
        const other=Object.keys(crops).find(k=>k!==crop&&used.get(k)===1)
        if(other){recipe[crop]=1;recipe[other]=1}
      }
    }
    if(used.size!==Object.keys(recipe).length||Object.entries(recipe).some(([key,n])=>used.get(key)!==n))
      throw new Error('演练请按工料表选齐全部材料，或清空自选用料。药圃第二株可换其他根苗。')
  }
  return bag.filter(it=>it.qty>0)
}

export function sampleBuild(r:Role,b:Data):Data{
  const {zone,here,me}=r.look,ps=here.plots,kind=b.kind
  if(b.parent_id)sampleExtension(r)
  const reserve=kind==='plot',ext=b.parent_id&&ps.extension
  if(b.parent_id&&(!['room','garden'].includes(kind)||b.plot_id||!ext||zone.inside!==b.parent_id||ext.parent_id!==b.parent_id))
    throw new Error('请先进入有营建权且正常运作的母室再接建。')
  const bill=reserve?plan(0,{},0,0):ext?extensionQuote(kind,ps.plans,ext):ps.plans[kind]
  if(!bill?.build_items)throw new Error('此地暂无该建筑的演练工料表。')
  if(!reserve&&!b.name?.trim())throw new Error('请填写建筑名称。')
  const orgId=ext?(ext.owner.startsWith('org:')?ext.owner.slice(4):''):b.org_id
  const org=list(me.orgs).find(o=>o.id===orgId)
  if((kind==='hall'||orgId)&&!org?.can_build)throw new Error('请选择有营建权的组织。')
  const owner=org?'org:'+org.id:r.id
  if(ext&&ext.owner!==owner)throw new Error('没有母室的营建权。')
  const needsPlot=!ext&&kind!=='stele'
  const deeds=list(org?org.deeds:r.look.bag).filter(it=>it.deed?.zone_id===zone.id&&it.deed.vacant)
  const plotId=needsPlot?(b.plot_id||(!reserve&&deeds[0]?.deed.plot_id)||ps.free_std_first):undefined
  const held=needsPlot&&!reserve&&deeds.find(it=>it.deed.plot_id===plotId)
  const prime=needsPlot&&list(ps.free_prime).find(o=>o.id===plotId)
  const standard=needsPlot&&plotId&&plotId===ps.free_std_first&&ps.free_std_count>0
  if(needsPlot&&!held&&!prime&&!standard)throw new Error('地块已被占用，或未持有本地可用地契，请重新选地。')
  const land=!needsPlot||held?0:prime?prime.price:reserve?ps.std_deed_price:ps.std_land_fee
  const cost=land+bill.build_stones
  const balance=org?org.treasury_stones:me.stones-me.starter_stones
  if(balance<cost)throw new Error((org?'公库':'流通灵石')+'还差 '+(cost-balance)+' 石。')
  const bag=consumeMaterials(list(r.look.bag),b,bill.build_items,ps.crops)
  if(org)org.treasury_stones-=cost
  else me.stones-=cost
  r.look.bag=bag
  const placeId='pl_'+zone.id+'_'+(here.places.length+1)
  const charge=(org?display(org)+'公库':'个人')+'扣除 '+cost+' 灵石'
  if(needsPlot){
    const tier=held?held.deed.tier:prime?'prime':'std'
    const name=held?held.deed.name:prime?prime.name:'普通地 '+plotId.split('_').at(-1)+' 号'
    const daily_tax=held?held.deed.daily_tax:prime?prime.daily_tax:ps.std_daily_tax
    if(standard){
      ps.free_std_count--
      ps.free_std_first=ps.free_std_count?zone.id+'_std_'+((safeStock[zone.id]??4)-ps.free_std_count+1):null
    }else if(prime)ps.free_prime=ps.free_prime.filter((o:Data)=>o.id!==plotId)
    const deed:Data=held?held.deed:{plot_id:plotId,zone_id:zone.id,name,tier,daily_tax,vacant:true}
    const deed_id='it_deed_'+plotId
    if(!held)(org?org.deeds:bag).push({id:deed_id,key:'land_deed',kind:'deed',name:name+'地契',qty:1,sprite:1,deed})
    if(reserve)return {type:'plot',plot_id:plotId,deed_id,name,tier,price:land,daily_tax,note:'演练已购入「'+name+'」地契，'+charge+'。演练不按日收税。'}
    Object.assign(deed,{vacant:false,place_id:placeId})
  }
  const place={id:placeId,kind,name:b.name,owner,owner_id:org?.id||r.id,owner_name:display(org||me),
    plot_id:plotId||list(here.places).find(p=>p.id===b.parent_id)?.plot_id,parent_id:b.parent_id,
    entry_policy:b.entry_policy||'private',target_zone_id:b.target_zone,fee_bps:b.venue_fee_bps,
    crop:kind==='garden'?b.crop||'spirit_herb':undefined,
    ...(kind==='garden'&&b.cultivar?{cultivar_ugc:{text:b.cultivar}}:{})}
  here.places.unshift(place)
  return {built:true,kind,name:b.name,place_id:placeId,plot_id:place.plot_id,parent_id:place.parent_id,crop:place.crop,root_id:b.root_id,cultivar_ugc:place.cultivar_ugc,land_fee:land,build_stones:bill.build_stones,
    note:'演练已建成「'+b.name+'」，'+charge+'及对应工料。演练跳过工期与每日养护。'}
}
