import { type Role, baseZones } from './model'
import { samplePlots } from './demoEstate'

export const profiles=[
  ['沈清辞','筑基中期',0,86,1280,3560,4800,286,64,92,'木水双灵根'],
  ['林听雪','炼气九层',1,74,642,821,1000,173,46,62,'冰灵根'],
  ['谢长庚','筑基初期',2,58,963,1412,2400,234,76,70,'金灵根']
] as const
export const stock=[
  ['spirit_herb','聚灵草','material',16,4],['spirit_ore','灵矿石','material',8,13],['jade','碧玉晶','material',3,5],
  ['sword','青霜剑','weapon',1,3],['nourish','回元丹','pill',6,6],['talisman','破妄符','talisman',4,7],
  ['wood','灵木薪','material',21,14],['scroll','青云心法','manual',1,1],['cauldron','紫铜丹炉','tool',1,2],
  ['red_copper','赤铜','material',13,13],['tea_leaf','灵茶叶','material',12,4],['lotus','碧水莲','material',5,0],
  ['guard','护身符','talisman',3,7],['manual','凌虚步','manual',1,1],['pet','霜华灵狼','pet',1,12],
  ['paper','空白书简','book',2,1]
] as const
export function sampleHere(id:string){
  const safe=baseZones[id]?.safety==='safe'
  const places=safe?[
    {id:'pl_cloud',name:'青云别院',kind:'cave',owner:'org:org_cloud',owner_id:'org_cloud',owner_name:'青云宗',entry_policy:'open',note:'山风入室，适合静心修行。'},
    {id:'pl_star',name:'观星楼',kind:'venue',entry_policy:'open',fee_bps:100,note:'道友在此互通有无，可托管契约。'},
    {id:'pl_road',name:'问道碑',kind:'stele',note:'记有一位散修的山河见闻。'},
    {id:'pl_portal',name:'流云星门',kind:'portal',entry_policy:'open',target_zone_id:'lingxi_town'},
    {id:'pl_garden',name:'百草药庐',kind:'garden',entry_policy:'private'}
  ]:[{id:'pl_road',name:'山行古碑',kind:'stele',note:'沿溪入谷，留意水边兽踪。'}]
  const people=[
    {id:'npc_yun',name:'云游子',kind:'shop',face:4,realm:'筑基后期',demeanor:'出售基础物资'},
    {id:'p_ning',name:'宁晚棠',kind:'human',face:3,realm:'炼气八层',demeanor:'正翻阅古卷'},
    {id:'p_su',name:'苏望舒',kind:'human',face:5,realm:'筑基初期',demeanor:'研习丹道'},
    {id:'p_mo',name:'墨离',kind:'human',face:2,realm:'金丹初期',demeanor:'静坐调息'}
  ]
  const pools=[
    {id:'pool_herb',name:'聚灵草',type:'resource',stock:16,max:30,work_sec:20,stamina_per_unit:4,qi_sign:true},
    {id:'pool_wood',name:'灵木薪',type:'resource',stock:25,max:40,work_sec:35,stamina_per_unit:6},
    {id:'pool_vein',name:'灵石矿脉',type:'resource',stock:6,max:12,work_sec:50,stamina_per_unit:8,stone_yield:3,disturbs:'霜牙狼'},
    {id:'pool_wolf',name:'霜牙狼',type:'beast',stock:3,max:8,threat:'势均力敌',power:268},
    {id:'pool_fox',name:'赤尾灵狐',type:'beast',stock:2,max:5,threat:'略占上风',power:226}
  ]
  for(const p of places)if(p.kind!=='stele')Object.assign(p,{plot_id:id+'_'+p.id})
  return {places,people:safe?people:people.slice(1,2),pools:safe?[]:pools,ground:safe?[]:[{id:'it_drift',name:'散落的灵木薪',qty:2}],arrays:[],plots:samplePlots(id)}
}
export const makeZone=(id:string)=>({...baseZones[id],protected:baseZones[id].safety==='safe',qi_feel:'充盈',root_test_cost:20,
  neighbors:Object.values(baseZones).filter(z=>z.id!==id).sort((a,b)=>Math.hypot(a.x-baseZones[id].x,a.y-baseZones[id].y)-Math.hypot(b.x-baseZones[id].x,b.y-baseZones[id].y)).slice(0,5).map(z=>({...z,cost:6}))})
const messages=[
  {id:1,at:'09:34',from_name:'宁晚棠',from_id:'p_ning',ugc:{text:'可有道友同去青岚药谷？'},face:3},
  {id:2,at:'09:35',from_name:'墨离',from_id:'p_mo',ugc:{text:'我在问道碑旁，稍候便到。'},face:2},
  {id:3,at:'09:36',from_name:'苏望舒',from_id:'p_su',ugc:{text:'新炼了一炉回元丹，欢迎来坊市看看。'},face:5}
]
const events=[
  ['09:36','market','星枢坊市','一批聚灵草已在坊市挂牌求购。'],
  ['09:33','train','青云山门','一位修士破境成功，踏入筑基之境。'],
  ['09:28','fight','幽兰灵谷','霜牙狼现身谷中，过往修士请留意。'],
  ['09:24','make','百艺丹器坊','丹炉初开，清香四溢。'],
  ['09:18','adventure','沉星渡口','商船抵岸，带来了新的矿材。'],
  ['09:10','train','星枢广场','云游子正与众人论道。']
].map(([at,kind,where,summary],id)=>({at,kind,where,summary,id}))
const orgs=[{id:'org_cloud',name:'青云宗',members_count:18,charter:'同参山河，互助修行。',entry_policy:'review'},{id:'org_alchemy',name:'百草堂',members_count:8,charter:'切磋丹道，采药行医。',entry_policy:'open'}]
const contracts=[['聚灵草','spirit_herb','buy',5,60],['灵矿石','spirit_ore','sell',3,45],['破妄符','talisman','auction',1,32],['灵茶叶','tea_leaf','deliver',10,26]].map(([item,key,template,qty,price],i)=>({
  id:'ct_sample'+i,creator_id:'p_mo',template,title_ugc:{text:item},terms:{item_key:key,qty,total_price:price},status:'active',zone_id:'central_plaza',delivery_zone:i===3?'lingxi_town':'central_plaza',escrow_stones:template==='buy'?price:0,
}))
export function examples():Role[]{
  return profiles.map(([name,realm,face,stamina,stones,qi,max,power,physique,soul_power,root],i)=>{
    const id='demo_'+(i+1),zone=makeZone('central_plaza')
    const me={id,name,realm,stamina,max_stamina:100,stones,starter_stones:30,qi,qi_max:max,rate_h:24,physique,soul_power,power,root,life:126,sha:0,cult:i===1,orgs:[{...orgs[0],can_build:true,treasury_stones:2600,deeds:[]}],intuition_available:true}
    const bag=stock.map(([key,name,kind,qty,sprite],n)=>({id:'it_'+key,name,kind,key,qty,sprite,eq:n===3,...(key==='jade'?{stored_qi:120,qi_capacity:180}:{}),condition:n===3?98:undefined,...(n===0?{props:{wood:18,water:3},val:21}:{})}))
    const snap=structuredClone({zones:baseZones,version:'演练',world_time:'演练 09:36',world_epoch:'sample',population:128,events,
      places:[{id:'pl_lingxi',name:'灵溪星门',kind:'portal',zone_id:'lingxi_town'},{id:'pl_market',name:'百宝阁',kind:'venue',zone_id:'spirit_market'}],
      item_names:Object.fromEntries(stock.map(([key,name])=>[key,name])),
      zone_counts:Object.fromEntries(Object.keys(baseZones).map((z,k)=>[z,{population:z==='central_plaza'?12:k%7}])),orgs,contracts,
      board:messages.map(m=>({...m,sender_name:m.from_name,sender_id:m.from_id}))})
    snap.orgs[0]=me.orgs[0]
    Object.assign(snap.orgs[1],{pending:'app_herb_'+id})
    Object.assign(me,{recent_evidences:[{id:'ev_deal_'+id,name:'坊市成交凭证',subject_id:id,target_id:'p_ning',at:'09:20'},
      {id:'ev_meet_'+id,name:'同地相遇记录',subject_id:id,target_id:'p_su',at:'09:31'}]})
    const demoLetters=[{...messages[0],channel:'dm',unread:true,ugc:{text:name+'，我已到问道碑旁，要一起去采药吗？'}},{...messages[2],channel:'dm',unread:false,ugc:{text:'丹炉已开，路过时记得来取药。'}}]
    return {id,key:id,demo:true,face,snap,look:{zone,me,here:sampleHere(zone.id),bag,manuals:[{id:'man_1',name:'青云心法',pages:10,comprehension:84,equipped:true},{id:'man_2',name:'凌虚步',pages:8,comprehension:45}],messages:structuredClone(messages),demoLetters,unread_dms:1},logs:[{at:'09:36',title:'游历演练',message:'示例角色与物品仅在本页有效。',ok:true}],updated:Date.now(),panel:'here'}
  })
}
