import type { Game } from './store'
import { directory } from './options'
import { budget, estimateKey, survey } from './estate'
import { type Role, type Data, type Command, list, maybeList, fmt, text, tr, getZone } from './model'

// These checks use the public capability flags and a fresh view of the selected
// proposal. Only the confirmation screen may submit an action.
function features({path,body:b}:Command){
  const required:Record<string,string>={}
  if(path==='make'&&(b.base||b.recast||b.separate||b.catalyst)||
     path==='build'&&(b.root_id||b.cultivar||b.kind==='garden'&&b.parent_id||b.kind==='manage'&&b.crop)||
     path==='contract'&&(b.fertile||b.min_condition))required.production_2701='进阶造物与品相要求'
  if(path==='make'&&b.shape)required.weapon_shape='兵器形制'
  if(path==='use'&&b.mode==='feed')required.pet_feed='灵宠温养'
  else if(path==='use'&&(['inscribe','erase'].includes(b.mode)||b.host_id)||path==='trade'&&b.inscribe)required.living_arrays='纹阵'
  if(path==='build'&&(b.allow_add||b.allow_remove||b.allow_clear))required.place_allow='通行名单'
  if(path==='trade'&&b.soul)required.trade_soul='接引入器'
  if(path==='trade'&&b.heal)required.trade_heal='渡气疗伤'
  if(path==='contract'&&b.witness)required.witness_vow='三方见证'
  if(path==='contract'&&b.fill_qty!=null)required.contract_lots='分手成交'
  return Object.entries(required)
}

function number(value:unknown,min=0):number{
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min)throw new Error('金额或数量不完整，请重新查看详情。')
  return value
}
const stones=(n:unknown)=>fmt(number(n))+' 灵石'
function party(r:Role,id:string){
  if(id===r.id)return text(r.look.me.name,'我')+'（我）'
  const known=[...list(r.look.here.people),...maybeList(r.snap.orgs)].find(o=>o.id===id)
  return known?.name||directory(r).labels.get(id)||id
}
function goods(r:Role,o:Data){
  const key=o.item_key||o.key
  const id=o.item_id||o.id
  const own=list(r.look.bag).find(v=>v.id===id)||list(r.look.bag).find(v=>key&&v.key===key)
  return text(o.display_name_ugc?.text||o.display_name||o.name||directory(r).labels.get(id)||own?.name||(key&&tr(key))||id,'未命名物品')
}
function items(r:Role,rows:Data[]){
  if(!Array.isArray(rows))throw new Error('未取得完整的面交物品清单，请重新查询。')
  return rows.map(o=>{
    if(!o?.item_id&&!o?.id)throw new Error('清单中的物品无法识别，请重新查询。')
    return goods(r,o)+' × '+fmt(number(o.qty,1))+(o.deed?.note?'（'+text(o.deed.note)+'）':'')
  })
}
function tradeReview(r:Role,b:Data,t:Data):Data{
  if((t.id??t.trade_id)!==b.trade_id||t.status!=='open'||!t.party_a||t.party_b!==r.id){
    throw new Error('面交提案已失效或收件人有变，请重新查看待办。')
  }
  if(!!t.heal!==!!b.heal||!!t.inscribe!==!!b.inscribe)throw new Error('疗伤或落纹约定与所选内容不符，请重新核对。')
  if(!!t.soul!==!!b.soul)throw new Error('接引约定已变化，请重新核对。')
  const payment=items(r,t.b_items),incoming=items(r,t.a_items)
  if(t.soul){
    if(t.stale||t.carrier_id!==t.party_a||!t.manifest_hash?.startsWith('soul:')||!t.vessel_id||
       t.heal||t.inscribe||t.a_qi||t.a_stones!==0||t.b_stones!==0||payment.length||
       incoming.length!==1||t.a_items[0].qty!==1||t.vessel_id!==t.a_items[0].item_id||
       number(t.free_slots,1)+number(t.residents)!==number(t.soul_capacity,1))
      throw new Error('承魂器或魂位已变化，请持器者重新发起。')
    return {持器者:party(r,t.party_a),承魂器:incoming[0]+' · '+t.vessel_id,
      空余魂位:t.free_slots+'/'+t.soul_capacity,接引须知:t.infusion_note||'器物由原主持有，签收即寄入。'}
  }
  const summary:Data={
    交易对象:party(r,t.party_a),
    我交出:payment.length>5?[stones(t.b_stones),...payment]:[stones(t.b_stones),...payment].join('、'),
    我收到:t.inscribe?stones(t.a_stones):incoming.length>5?[stones(t.a_stones),...incoming]:[stones(t.a_stones),...incoming].join('、')
  }
  if(t.inscribe){
    const ink=t.inscription
    summary.对方消耗=incoming.join('、')||'落纹材料'
    summary.落纹=[ink?.duration_sec!=null?fmt(ink.duration_sec)+' 秒':'',ink?.signs||(
      ink?.strain>0?'有反噬，可能受伤':'请核对阵墨及受纹对象')].filter(Boolean).join(' · ')
  }
  if(t.a_qi||t.heal)summary[t.heal?'渡气疗伤':'传功']=[
    t.a_qi?'对方付出 '+fmt(number(t.a_qi))+' 修为':'',
    t.infusion_note||'按签收时的状态结算'
  ].filter(Boolean).join(' · ')
  if(payment.length||incoming.length)summary.提醒='物品按外观显示，尚未经鉴定。'
  return summary
}

function witnessReview(r:Role,b:Data,c:Data,t:Data,summary:Data){
  const issuer=c.creator_id,peer=t.target_id,judge=t.arbitrator_id
  if(!issuer||!peer||!judge)throw new Error('见证约定缺少参与人信息，请重新查看。')
  const payee=(id:string)=>id===issuer&&t.org_id?'原公库 · '+party(r,t.org_id):party(r,id)
  summary.出资方=payee(issuer)
  summary.相对方=party(r,peer)
  summary.见证人=party(r,judge)
  summary.见证费=t.arb_fee_bps==null?'按场所或系统费率':fmt(number(t.arb_fee_bps)/100)+'%'
  if(b.action==='accept'){
    if(t.witness_status!=='invited'||r.id!==judge)throw new Error('当前角色没有待接受的见证委托。')
    summary.提醒='接受委托后，出资人无法撤回。双方签给同一方后，由见证人确认结清。'
  }else if(b.action==='settle'){
    if(t.witness_status==='invited')throw new Error('见证人尚未接受委托。')
    if(![issuer,peer].includes(b.ruling_winner))throw new Error('请选择出资人或相对方作为收款方。')
    if(r.id===judge){
      if(t.witness_winner!==b.ruling_winner)throw new Error('双方尚未一致签给所选收款方。')
      summary.确认结给=payee(b.ruling_winner)
    }else{
      if(![issuer,peer].includes(r.id))throw new Error('当前角色不在这份见证约定中。')
      summary.本次签给=payee(b.ruling_winner)
    }
  }
}

function contractReview(r:Role,b:Data,c:Data):Data{
  const t=c.terms||{},kind=c.template
  if((c.id??c.contract_id)!==b.contract_id||!kind||c.status!=='open')throw new Error('这份契约已变更或不再开放，请刷新坊市。')
  if(!!b.witness!==!!t.witness)throw new Error(t.witness?'这是三方见证誓约，请勾选三方见证。':'这份契约未约定三方见证，请取消勾选。')
  const summary:Data={契约类型:tr(kind),发起人:c.creator_id&&party(r,c.creator_id)}
  if(c.title_ugc?.text)summary.挂牌标题=text(c.title_ugc.text)
  if(c.delivery_zone)summary.交割地=getZone(r,c.delivery_zone)
  if(c.expires_at)summary.截止时间=text(c.expires_at)
  if(t.witness||kind==='vow'){
    summary.托管押金=stones(c.escrow_stones)
    if(t.witness)witnessReview(r,b,c,t,summary)
    else if(b.ruling_winner)summary.裁决给=party(r,b.ruling_winner)
    if(c.arbitration_note)summary.裁决说明=text(c.arbitration_note)
    return summary
  }
  const price=t.price??t.total_price??t.reward??c.escrow_stones
  if(b.action==='bid'){
    if(kind!=='auction')throw new Error('只有拍卖契约可以出价。')
    const high=number(c.highest_bid??0)
    const min=Math.max(number(price),high?high+number(t.min_step||1,1):0)
    if(number(b.stones,1)<min)throw new Error('当前最低出价为 '+stones(min)+'，请返回调整。')
    summary.目前最高=high?stones(high):'暂无出价'
    summary.最低可出=stones(min)
    summary.我的出价=stones(b.stones)
  }else if(b.action==='accept'){
    if(kind==='auction')throw new Error('拍卖需要出价，请返回选择出价。')
    if(b.fill_qty!=null&&!t.lot_qty)throw new Error('这份契约需要整单成交，请清空部分成交数量。')
    let total=number(price)
    if(t.lot_qty){
      const qty=number(t.qty,1),unit=number(t.lot_qty,1)
      if(!b.fill_qty||b.fill_qty>qty||b.fill_qty%unit!==0)throw new Error('请按每手 '+fmt(unit)+' 件填写成交数量，最多 '+fmt(qty)+' 件。')
      const amount=BigInt(total)*BigInt(number(b.fill_qty,1))
      if(amount%BigInt(qty))throw new Error('分手成交金额无法核对，请重新查看契约。')
      total=Number(amount/BigInt(qty))
    }
    summary[kind==='sell'?'我需支付':'报酬总额']=stones(total)
    if(kind==='deliver'&&t.target_id)summary.收货人=party(r,t.target_id)
    if(kind==='buy'||kind==='deliver')summary.提醒='报酬为扣费前总额，实际收入以交割回执为准。'
  }else if(c.escrow_stones!=null)summary.托管金额=stones(c.escrow_stones)
  if(t.item_key||t.item_id||t.plot_id||t.display_name_ugc){
    const qty=b.fill_qty??t.qty??1
    summary.物品=(t.plot_id?'地契 '+t.plot_id:goods(r,t))+' × '+fmt(number(qty,1))
    if(t.spectrum)summary.谱号=text(t.spectrum)
    if(t.pages)summary.页码=text(t.pages)
    if(t.support)summary.替代品='可交同用途工料'
    if(t.fertile)summary.繁育要求='可育'
    if(t.min_condition)summary.最低完好度=fmt(t.min_condition)+'%'
  }
  return summary
}

export async function review(game:Game,r:Role,cmd:Command,signal:AbortSignal):Promise<Data|null>{
  if(r.demo)return null
  const {path,body:b}=cmd
  const required=features(cmd)
  if(required.length){
    const health=await game.api.call('public','','health',{signal})
    for(const [flag,name] of required){
      if(health[flag]!==true)throw new Error('当前服务器尚未确认支持「'+name+'」，未提交。')
    }
  }
  if(path==='build'&&(b.allow_add||b.allow_remove||b.allow_clear)){
    const p=await game.read(r.key,'look',{target:b.name},signal)
    if(p.id!==b.name||!Array.isArray(p.allow_list)||p.allow_limit!==3||p.allow_count!==p.allow_list.length)
      throw new Error('未取得场主通行名单，请核对场所与产权。')
    if(b.allow_add&&!p.allow_list.includes(b.allow_add)&&p.allow_count>=p.allow_limit)
      throw new Error('本处已有三人通行，请先收回一个名额。')
    return {本处名额:p.allow_count+'/'+p.allow_limit,当前通行:p.allow_list.join('、')||'无人'}
  }
  if(path==='trade'&&b.action==='accept'){
    if(!b.trade_id)throw new Error('请先选择待签收的面交提案。')
    const data=await game.read(r.key,'look',{target:b.trade_id},signal)
    return tradeReview(r,b,data.trade??data)
  }
  if(path==='join'&&['approve','reject','grant','transfer','kick','elect','steward','dismiss','withdraw'].includes(b.action)){
    const data=await game.read(r.key,'look',{target:b.org_id,all:1},signal)
    const shop=data.npc_shop
    if(shop){
      if(b.action==='withdraw'){
        if(!Number.isSafeInteger(shop.withdrawable)||b.amount>shop.withdrawable)throw new Error('商号结余或提取权限已变化，请重新核对。')
        return {可提结余:stones(shop.withdrawable)}
      }
      if(b.action==='dismiss'&&!shop.can_dismiss_steward||b.action==='steward'&&(!shop.can_appoint_steward||shop.steward_id===b.target_id))throw new Error('掌柜或职权已变化，请重新核对。')
      if(b.action==='steward'&&shop.owner_org_id){
        const owner=await game.read(r.key,'look',{target:shop.owner_org_id,all:1},signal)
        if(!list((owner.org||owner).members).some(o=>(o.actor_id||o.id)===b.target_id))throw new Error('未在东家名册中找到接任人，请重新选择。')
      }
      return {现任掌柜:shop.steward_name||shop.steward_id&&party(r,shop.steward_id)||'空缺'}
    }
    if(b.action==='steward'||b.action==='dismiss')throw new Error('未取得所选商号的信息。')
    const roster=data.org||data
    if(['approve','reject'].includes(b.action)){
      if(!list(roster.applications).some(o=>o.id===b.target_id))throw new Error('这份拜帖已失效，请重新查看。')
    }else if(b.target_id&&!list(roster.members).some(o=>(o.actor_id||o.id)===b.target_id))throw new Error('这位成员已不在名册中，请重新选择。')
  }
  if(path==='build'&&cmd.estimate){
    const fresh=await survey(r,page=>game.read(r.key,'look',{all:1,page},signal))
    if(!fresh.look.here.plots||estimateKey(fresh,b)!==cmd.estimate)throw new Error('地块、费用或库存已改变，请刷新后重新选址核价。')
    const q=budget(fresh,b)
    if(q.problem)throw new Error(q.problem)
    if(q.buy&&q.total==null)throw new Error('未取得这块地的契价，请刷新并在分布图选地。')
    return {核对结果:'已核对地块与工料，实际扣费按执行时结算。'}
  }
  if(path==='contract'&&['accept','bid','settle'].includes(b.action)){
    if(!b.contract_id)throw new Error('请先选择契约。')
    const data=await game.read(r.key,'look',{target:b.contract_id},signal)
    return contractReview(r,b,data.contract??data)
  }
  return null
}
