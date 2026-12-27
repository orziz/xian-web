import {type Role,type Data,baseZones,display,person,tr,list} from './model'
import {practiceStep} from './practice'
import {sampleBuild,sampleExtension,samplePlots,sampleVisit} from './demoEstate'

const profiles=[
  ['沈清辞','筑基中期',0,86,1280,3560,4800,286,64,92,'木水双灵根'],
  ['林听雪','炼气九层',1,74,642,821,1000,173,46,62,'冰灵根'],
  ['谢长庚','筑基初期',2,58,963,1412,2400,234,76,70,'金灵根']
] as const
const stock=[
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
const makeZone=(id:string)=>({...baseZones[id],protected:baseZones[id].safety==='safe',qi_feel:'充盈',root_test_cost:20,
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

export function demoRead(r:Role,path:string,q:Data):Data {
  const {look:l,snap:s}=r
  if(path==='messages'){
    const n=Math.max(1,Math.min(50,Number(q.limit)||50))
    const rows=q.channel==='room'?list(l.messages):q.channel==='board'?[...list(s.board)].reverse():
      list(l.demoLetters).filter(m=>m.channel===q.channel&&(q.channel!=='org'||m.to_id===q.org_id)&&(!q.unread||m.unread))
    return {world_epoch:'sample',unread_only:!!q.unread,messages:q.unread?rows.slice(0,n):rows.slice(-n)}
  }
  if(path==='contracts')return {contracts:list(s.contracts).filter(c=>(!q.zone||c.zone_id===q.zone)&&(!q.mine||c.creator_id===r.id)&&(!q.place||c.place_id===q.place))}
  if(path==='account/wards')return {wards:[]}
  if(path==='chronicle')return {events:s.events}
  if(q.target==='npc_yun'&&list(l.here.people).some(o=>o.id===q.target))return {id:'npc_yun',name:'云游子',npc_shop:{owner_org_id:'org_cloud',can_appoint_steward:true,steward_id:'demo_3',sell_prices:{tea_leaf:6,spirit_herb:8,spirit_ore:12}},npc_stock:{tea_leaf:12,spirit_herb:16,spirit_ore:8},npc_lots:[{id:'it_shelf',key:'jade',display_name:'月华玉佩',unit:50,qty:1}]}
  if(q.target==='org_cloud')return {...s.orgs[0],members:profiles.map(([name,realm],n)=>({name,realm,actor_id:'demo_'+(n+1)})),
    applications:[{id:'petition_mo',actor_id:'p_mo',name:'墨离'},{id:'petition_su',actor_id:'p_su',name:'苏望舒'}]}
  if(q.target==='pl_cloud'&&list(l.here.places).some(o=>o.id===q.target))return {...list(l.here.places).find(o=>o.id===q.target),
    vault_stones:310,vault_items_pages:2,vault_items_page:q.page||1,vault_items_total:8,
    vault_items:stock.slice(q.page===2?6:0,q.page===2?8:6).map(([key,name,kind,qty])=>({id:'it_vault_'+key,key,name,kind,qty}))}
  if(q.target==='p_ning'&&list(l.here.people).some(o=>o.id===q.target))return {...list(l.here.people).find(o=>o.id===q.target),
    visible_items:stock.slice(0,8).map(([key,name,kind,qty])=>({id:'it_ning_'+key,key,name,kind,qty}))}
  if(q.plan) return {plan:q.plan,note:'示例推演只展示操作流程。接入角色后读取正式服数据。',...(q.plan==='fight'?{pools:l.here.pools}:q.plan==='market'?{contracts:s.contracts}:q.plan==='make'?{bag:l.bag}:q.plan==='move'?{neighbors:l.zone.neighbors}:{me:l.me,manuals:l.manuals})}
  if(!q.target||q.target===r.id)return l
  const ps=l.here.plots
  if(ps?.free_std_first===q.target)return {id:q.target,name:'普通空地',price:ps.std_deed_price,daily_tax:ps.std_daily_tax,land_fee:ps.std_land_fee}
  const item=[...Object.values(l.here).flat(),...list(ps?.free_prime),...list(l.bag),...list(s.orgs),...list(s.contracts)].find(o=>o.id===q.target)
  if(!item&&baseZones[q.target])return baseZones[q.target]
  if(!item)throw new Error('演练中查不到这个对象。')
  return item
}
export function demoWrite(r:Role,path:string,b:Data,allies:Role[]=[]):Data {
  const l=r.look,m=l.me,h=l.here
  if(path==='messages/read'){
    if(b.world_epoch!==r.snap.world_epoch)throw new Error('来信已过期，请重新收信。')
    for(const m of list(l.demoLetters))if(m.channel==='dm'&&b.ids.includes(m.id))m.unread=false
    l.unread_dms=list(l.demoLetters).filter(m=>m.channel==='dm'&&m.unread).length
    return {note:'已读'}
  }
  if(path==='move'&&b.preview){
    const z=baseZones[b.dest]
    if(!z)throw new Error('没有这个示例地域。')
    const cost=r.look.zone.id===z.id?0:6
    return {route:cost?[{...z,cost}]:[],ready:cost>0&&m.stamina>=cost,stamina_cost:cost,note:'演练行程。真实路线、消耗及风险以服务器推演为准。'}
  }
  if(path==='train'&&b.preview)return {note:'这是突破流程演示。正式服将返回当前条件与风险。',realm:m.realm,qi:m.qi,mats:b.mats}
  if(l.combat?.drill&&['fight','move','use'].includes(path))return practiceStep(r,path,b)
  if(path==='build'&&!['org','manage'].includes(b.kind))return sampleBuild(r,b)
  if(path==='join'&&b.action==='leave'&&b.target_id){
    const org=list(r.snap.orgs).find(o=>o.id===b.org_id&&o.pending===b.target_id)
    if(!org)throw new Error('拜帖已失效。')
    delete org.pending
    return {note:'已撤回向'+org.name+'投递的拜帖。'}
  }
  if(path==='move'){
    if(b.dest==='out')delete l.zone.inside
    else if(baseZones[b.dest]){
      l.here=sampleVisit(r,b.dest,sampleHere);l.zone=makeZone(b.dest);m.stamina=Math.max(m.stamina-6,0)
    }else{
      const p=list(h.places).find(p=>p.id===b.dest)
      const allowed=p&&(p.owner_id===r.id||list(m.orgs).some(o=>o.id===p.owner_id&&o.can_build))
      if(!p||!allowed&&['org','private'].includes(p.entry_policy))throw new Error('门禁未开放。')
      l.zone.inside=p.id
    }
    sampleExtension(r)
    m.cult=false
    return {zone_name:l.zone.name,note:b.dest==='out'?'已离开场所。':l.zone.inside?'已进入场所。':'抵达'+l.zone.name+'。'}
  }
  if(path==='train'){
    if(b.action==='meditate')m.cult=true
    if(b.action==='stop')m.cult=false
    if(b.action==='equip')for(const a of list(l.manuals))a.equipped=a.id===b.manual_id
    if(b.action==='study')return {note:'观照天地，感知本地灵气。',qi_feel:l.zone.qi_feel,地气:{金:17,木:28,水:24,火:10,土:21}}
    if(b.action==='test_root')return {note:'灵根为'+m.root,root_name:m.root}
    return {note:({meditate:'开始打坐，可随时收功。',stop:'已收功。'} as Data)[b.action]||'已演示「'+tr(b.action)+'」提交。'}
  }
  if(path==='fight'&&b.mode==='guard'){
    m.guarding=b.target_id==='stop'?'':b.target_id
    return {note:m.guarding?'已登记随行护卫。':'已解除护卫。'}
  }
  if(path==='take'){
    const p=list(h.pools).find(p=>p.id===b.target_id&&p.type==='resource')
    if(p){
      const qty=b.qty??1
      if(!Number.isSafeInteger(qty)||qty<1)throw new Error('请填写正整数数量。')
      if(p.stock<qty)throw new Error('余量不足。')
      const stamina_cost=p.stamina_per_unit*qty
      if(m.stamina<stamina_cost)throw new Error('采集精力不足。')
      const last:Data={action:'harvest',pool_id:p.id,qty,stamina_cost,stock_left:p.stock-qty}
      if(p.stone_yield!=null){
        last.stones_minted=p.stone_yield*qty
        m.stones+=last.stones_minted
      }else{
        const template=stock.find(([,name])=>name===p.name)
        if(!template)throw new Error('暂无此类演练物品。')
        const [key,name,kind,,sprite]=template,id='it_'+key
        const item=list(l.bag).find(i=>i.id===id)
        if(item)item.qty+=qty
        else l.bag!.push({id,name,key,kind,sprite,qty})
        last.item={id,display_name:name,gained_qty:qty}
      }
      p.stock=last.stock_left
      m.stamina-=stamina_cost
      last.note='演练立即结算，采集 '+display(p)+' ×'+qty+(last.stones_minted?'，获得 '+last.stones_minted+' 灵石':'')+'。'
      l.last_harvest=last
      return last
    }
  }
  if(path==='use'){
    const it=list(l.bag).find(i=>i.id===b.item_id)
    if(it && (b.mode==='equip'||(b.mode==='auto'&&['weapon','pet','tool'].includes(it.kind)))){it.eq=!it.eq;return {note:it.eq?'已装备。':'已卸下。'}}
  }
  if(path==='say'){
    const anonymous=b.channel.startsWith('anonymous_'),channel=b.channel.replace(/^anonymous_/,'')
    const recipient=channel==='dm'?allies.find(a=>a.demo&&a!==r&&a.id===b.target_id):undefined
    const name=recipient?person(recipient):list(l.here.people).find(p=>p.id===b.target_id)?.name
    // Keep the sample timeline independent of the device clock, including after switching roles.
    const id=1+Math.max(3,...[r,...allies].filter(a=>a.demo).flatMap(a=>[
      a.look.messages?.at(-1)?.id||0,a.snap.board?.[0]?.id||0,a.look.demoLetters?.at(-1)?.id||0]))
    const minutes=9*60+36+id-3
    const at=[Math.floor(minutes/60)%24,minutes%60].map(k=>String(k).padStart(2,'0')).join(':')
    const content={id,at,channel,anonymous,ugc:{text:b.text},cited_evidence:b.evidence_id?{id:b.evidence_id}:undefined}
    const author={from_name:person(r),from_id:r.id,face:r.face}
    const entry={...content,...author,outgoing:true,to_id:b.target_id,to_name:name}
    if(channel==='room')l.messages.push(entry)
    else if(channel==='board')r.snap.board.unshift({...entry,sender_name:person(r),sender_id:r.id})
    else l.demoLetters=[...list(l.demoLetters),entry]
    if(recipient){
      const inbox=recipient.look
      inbox.demoLetters=[...list(inbox.demoLetters),{...content,...(anonymous?{}:author),outgoing:false,unread:true}]
      inbox.unread_dms=(inbox.unread_dms||0)+1
    }
    r.updated=Date.now()
    return {note:'已放入本页演练记录，未发送到外部。'}
  }
  if(path==='account/rename')m.name=b.new_name
  if(path==='account/profile')Object.assign(m,b)
  if(path==='make')return {note:'已记录一次造物示例。',experiment:{mode:b.mode,mats:b.mats,fire_mode:b.fire_mode,zone:l.zone.name}}
  if(path==='look')return {...demoRead(r,path,b),note:'已完成察看演示。'}
  return {note:'已演示操作流程，未执行正式服结算。',...b}
}
