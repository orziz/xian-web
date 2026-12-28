import { fieldLines } from './receipts'
import { type Command, type Data, type Role, clock, display, fmt, list, person, text, tr, withoutSecrets } from './model'

type Ledger={
  epoch:unknown
  names:Map<string,string>
  beasts:Set<string>
  opening?:{id:string;lines:string[]}
  receipt?:BattleReceipt
}
export type BattleReceipt={
  title:string;target:string;note:string;at:string;round?:number;won?:boolean
  strikes?:string[]
  rewards:{label:string;value:string}[];message:string
}

// Retain labels independently of mutable scene data. A defeated pool often vanishes
// from the very first snapshot after a successful attack.
const ledgers=new WeakMap<Role,Ledger>()
const reportNames=new WeakMap<Data,Map<string,string>>()
function ledger(r:Role):Ledger{
  let state=ledgers.get(r)
  if(!state||state.epoch!==r.snap.world_epoch){
    if(state)r.reports=[]
    state={epoch:r.snap.world_epoch,names:new Map(),beasts:new Set()}
    ledgers.set(r,state)
  }
  return state
}
const code=/^(?:pool|beast|monster|mob|p|npc|it|pet|org|actor|manual|man|pl|sample|demo|summon|wild)[_:#-][\w:#.-]+$/i
function proper(value:unknown){
  const s=text(value,'').trim()
  return s&&!code.test(s)?s:''
}
function lookup(names:Map<string,string>,id:string){
  if(typeof id!=='string')return
  if(names.has(id))return names.get(id)!
  const raw=id.replace(/^(?:beast|monster|mob)[:_#-]/i,'')
  return names.get(raw)||names.get('pool_'+raw)
}
function put(state:Ledger,id:unknown,name:unknown){
  const title=proper(name)
  if(typeof id==='string'&&id&&title&&id!==title)state.names.set(id,title)
}
function rememberMembers(state:Ledger,b?:Data){
  for(const m of list(b?.members)){
    if(m.beast||m.type==='beast')state.beasts.add(m.id)
    put(state,m.id,m.name||m.beast_name||m.display_name||lookup(state.names,m.pool_id||m.beast_id||m.id||''))
  }
  for(const m of list(b?.manuals))put(state,m.id,m.name)
}
export function captureBattle(r:Role){
  const state=ledger(r),l=r.look
  put(state,r.id,person(r))
  for(const m of [...list(l.here.people),...list(l.here.pools),...list(l.here.places),...list(l.here.arrays),...list(l.bag),...list(l.manuals)]){
    put(state,m.id,display(m))
    if(m.type==='beast')state.beasts.add(m.id)
  }
  rememberMembers(state,l.combat)
  return state
}
export function battleName(r:Role,value:unknown,report?:Data,fallback=''){
  const id=typeof value==='object'&&value?(value as Data).id:text(value,'')
  if(!id)return proper(value)||fallback||'未知目标'
  const state=ledger(r)
  const resolved=(report&&lookup(reportNames.get(report)||state.names,id))||lookup(state.names,id)
  if(resolved)return resolved
  if(id===r.id)return person(r)
  const current=[...list(r.look.combat?.members),...list(r.look.here.people),...list(r.look.here.pools),...list(r.look.bag),...list(r.look.manuals)].find(m=>m.id===id)
  if(current&&proper(display(current)))return display(current)
  if(state.beasts.has(id)||current?.beast||/^(?:pool|beast|mob|monster)[:_#-]/i.test(id))return '未知妖兽'
  if(proper(value)&&!/^[a-z0-9]+(?:[_:#-][a-z0-9]+)+$/i.test(id)&&(!fallback||!/^[a-z0-9_-]+$/i.test(id)))return proper(value)
  return fallback||'未知修士'
}
export function openingStrikes(r:Role){
  const hit=ledger(r).opening
  return hit&&hit.id===r.look.combat?.id?hit.lines:[]
}
export function latestReceipt(r:Role){return ledger(r).receipt}
export function beginBattle(r:Role){
  const state=ledger(r)
  state.receipt=undefined
  if(state.opening?.id!==r.look.combat?.id)delete state.opening
  state.names.clear()
  state.beasts.clear()
  captureBattle(r)
}

function makeReceipt(r:Role,d:Data,round:Data|undefined,cmd?:Command):BattleReceipt{
  const state=ledger(r)
  const self=list(round?.actions).find(a=>a.id===r.id)
  const mode=self?.mode||d.mode||cmd?.body.mode
  const enemy=list(round?.actions).find(a=>a.mode==='pounce'||a.beast)
  const targetId=d.beast_id||d.pool_id||enemy?.id||d.target_id||
    (mode==='hunt'&&self?.targets?.[0])||cmd?.body.target_id
  const hunting=mode==='hunt'||!!d.beast||!!enemy||r.look.combat?.source==='hunt'
  const won=typeof d.won==='boolean'?d.won:d.winner===r.id?true:d.loser===r.id?false:undefined
  const escaped=self?.escape===true
  const title=escaped?'突围成功':won===true?(hunting&&(!mode||mode==='hunt')?'猎妖胜利':'交锋胜利'):won===false?'交锋失利':'交锋结束'
  const raw=typeof d.beast==='object'?d.beast?.name:typeof d.beast==='string'?d.beast:''
  const target=proper(raw)||proper(d.beast_name)||proper(d.target_name)||
    (targetId&&targetId!==r.id?battleName(r,targetId,round,hunting?'未知妖兽':'对手'):raw?battleName(r,raw,round,'未知妖兽'):'')
  const rewards:BattleReceipt['rewards']=[]
  for(const [key,label] of [['loot_stones','灵石'],['body_gained','炼体历练'],['qi_gained','修为'],['injured_min','受伤']]){
    const n=d[key]
    if(typeof n==='number'&&Number.isFinite(n)&&n!==0)rewards.push({label,value:key==='injured_min'?fmt(n)+' 分钟':(n>0?'+':'')+fmt(n)})
  }
  const drops=Array.isArray(d.drops)&&d.drops.length?d.drops:d.drop?[d.drop]:d.loot_items
  for(const lot of Array.isArray(drops)?drops:[]){
    if(!lot)continue
    const obj=typeof lot==='object'?lot:{name:lot}
    const id=obj.id||obj.item_id
    const name=proper(obj.display_name_ugc?.text)||proper(obj.display_name)||proper(obj.name)||
      (id&&state.names.get(id))||tr(obj.key||obj.item_key||'')
    const qty=obj.gained_qty??obj.qty??1
    if(qty>0)rewards.push({label:name&&!/^[a-z0-9_-]+$/i.test(name)?name:'未辨明物品',value:'× '+fmt(qty)})
  }
  const note=text(d.note||d.summary||d.message||d.outcome,'').replace(/\b(?:pool|beast|mob|monster|npc|p|it|actor|man|manual|sample|demo)[_:#-][\w:#-]+/gi,id=>battleName(r,id,round))
  const message=[title,target,...rewards.map(o=>o.label+' '+o.value),note].filter(Boolean).join(' · ')
  const id=r.look.combat?.id||round?.combat_id
  const strikes=id&&state.opening?.id===id?state.opening?.lines:fieldLines(d)
  return {title,won,target,note,at:clock(),round:round?.round,rewards,message,strikes}
}

// Action receipts carry rewards alongside round_report. Subsequent snapshots can
// repeat only the combat log, with no victory or loot fields at all.
export function recordBattle(r:Role,data:Data,cmd?:Command){
  const state=captureBattle(r)
  const combat=data.combat||data.beast_ambush?.combat
  rememberMembers(state,combat)
  if(combat?.id&&data.beast_ambush?.intercept)state.opening={id:combat.id,lines:fieldLines(data)}
  const round:Data|undefined=data.round_report||combat?.last_round||data.last_round
  if(!round&&(!cmd||!['fight','move','use'].includes(cmd.path)))return
  const actions=list(round?.actions)
  const self=actions.find(a=>a.id===r.id)
  const outcome={...round,...round?.result,...round?.receipt,...self?.result,...self?.receipt,...data.result,...data.receipt,...data}
  const direct=cmd?.path==='fight'||!!r.look.combat||!!round
  const hasResult=direct&&(typeof outcome.won==='boolean'||!!outcome.winner||!!outcome.loser||!!outcome.drops?.length||!!outcome.drop||outcome.loot_stones!=null)
  const enemy=actions.filter(a=>a.mode==='pounce'||a.beast)
  const beastName=proper(outcome.beast_name)||proper(typeof outcome.beast==='string'?outcome.beast:outcome.beast?.name)
  const targetId=outcome.beast_id||outcome.pool_id||outcome.beast?.id||outcome.target_id||
    (cmd?.body.mode==='hunt'?cmd.body.target_id:undefined)||(self?.mode==='hunt'?self.targets?.[0]:undefined)
  if(targetId&&beastName)put(state,targetId,beastName)
  if(targetId)put(state,targetId,outcome.target_name)
  for(const a of actions){
    put(state,a.id,a.name||a.actor_name||a.beast_name)
    if(a.mode==='pounce'||a.beast){
      state.beasts.add(a.id)
      if(enemy.length===1&&!lookup(state.names,a.id)){
        put(state,a.id,beastName||(targetId&&lookup(state.names,targetId)))
      }
    }
    for(const hit of list(a.hits))put(state,hit.target,hit.target_name)
  }
  if(round?.round&&Array.isArray(round.actions)&&!r.demo){
    const report=withoutSecrets(round)
    // The action response and the next snapshot can have different metadata.
    const signature=JSON.stringify(report.actions)
    const history=r.reports||[]
    const prior=history.find(o=>o.round===report.round&&JSON.stringify(o.actions)===signature)
    if(!prior||cmd){
      reportNames.set(report,new Map(state.names))
      r.reports=[report,...history.filter(o=>o!==prior)].slice(0,10)
    }
  }
  if(!hasResult&&!round?.finished)return
  // A bare repeated final round is never a replacement for its richer receipt.
  if(!cmd&&state.receipt&&(state.receipt.round==null||state.receipt.round===round?.round)&&
    (!hasResult||state.receipt.rewards.length))return
  if(!cmd&&r.look.combat&&!round?.finished)return
  const receipt=makeReceipt(r,outcome,round,cmd)
  if(!cmd&&state.receipt?.message===receipt.message)return
  state.receipt=receipt
  return receipt
}
