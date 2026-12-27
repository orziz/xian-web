import {type Data,type Role,list,uniqueId,display} from './model'

// Scripted UI exercise. No official action, combat engine or combat prediction.
export function roundKey(b?:Data){
  return b?String(b.id||'fight')+'/'+b.round:''
}
export function startPractice(r:Role){
  if(!r.demo||r.look.combat)return
  const self=r.id
  const foe='sample_wolf'
  r.look.combat={
    drill:true,id:uniqueId(),round:1,remaining:60,source:'hunt',range:'far',momentum:0,submitted:false,
    effort_paid:0,focus_effort:4,
    members:[{id:self,name:r.look.me.name,ward:1},{id:foe,name:'霜牙狼',beast:true,ward:1},{id:'sample_friend',name:'云间客',joins:2,ward:.84}],
    manuals:[{id:'sample_breeze',name:'清风剑诀',attack:12,guard:5,stride:8,slots:3,effort:3,charge:1,elements:{wood:1}},
      {id:'sample_river',name:'归流心法',attack:6,guard:12,stride:5,slots:3,effort:2,charge:2,elements:{water:1}}]
  }
  r.battleUntil=Date.now()+60000
  delete r.look.last_round
  r.look.practiceHistory=[]
}
export function endPractice(r:Role){
  if(!r.demo||!r.look.combat?.drill)return
  delete r.look.combat
  delete r.battleUntil
}
export function practiceStep(r:Role,path:string,b:Data){
  if(!r.demo||!r.look.combat?.drill)throw new Error('当前并非演练交锋。')
  const l=r.look,c=l.combat
  const mode=path==='move'?'move':path==='use'?'use':b.mode
  if(!['hunt','guard','defend','use','move','timeout'].includes(mode))throw new Error('此演练提供猎妖、守御、援护、用物与突围示例。')
  const [self,foe,ally]=c.members
  const guarded=mode==='guard',defend=mode==='defend',attack=mode==='hunt',timeout=mode==='timeout',escape=mode==='move'
  const options=list(c.manuals).find(m=>m.id===b.manual_id)
  const count=options?.slots||2
  const dice=Array.from({length:count},(_,i)=>!timeout&&(i===0||i<b.focus||i===2))
  const blocked=defend||guarded||escape
  const incoming=guarded?ally:self
  const before=self.ward
  if(attack)foe.ward=[.66,.31,0][c.round-1]
  if(!escape)self.ward=defend?self.ward:Math.max(.12,before-(timeout?.26:guarded?.09:.14))
  if(!blocked){l.active_effects={...l.active_effects,injured_min_left:3,body_strain:2};r.effectsAt=Date.now()}
  const player:Data={id:self.id,mode,timeout,targets:b.target_id?[b.target_id]:[],manuals:options?[options.name]:[],dice,successes:dice.filter(Boolean).length,perfect:dice.every(Boolean),ward:self.ward,
    hits:attack?[{target:foe.id,blocked:false,impact:.32}]:[],item_id:b.item_id}
  if(escape)Object.assign(player,{escape:true,chance:.86})
  const enemy={id:foe.id,mode:'pounce',targets:[incoming.id],dice:[true,false,true],successes:2,ward:foe.ward,
    hits:[{target:incoming.id,blocked,impact:blocked?0:.14,intercepted:guarded?{[self.id]:.09}:{},pursuit:escape}]}
  const finished=c.round>=3||escape
  const last={round:c.round,range:c.range,finished,actions:[player,enemy],drill:true}
  l.last_round=last
  l.practiceHistory=[last,...list(l.practiceHistory)]
  if(finished)endPractice(r)
  else{
    c.last_round=last;c.round++;c.range='near';c.momentum=defend?2:1
    c.effort_paid=Math.max(c.effort_paid,(options?.effort||2)+(b.focus||0)*4)
    r.battleUntil=Date.now()+60000
  }
  if(finished&&attack)return {note:'三轮演练完成。',last_round:last,won:true,beast:foe.name,loot_stones:12,body_gained:2,drops:[{display_name:'霜狼皮',gained_qty:1}]}
  return {note:finished?'演练结束，可展开本次的逐轮战报。':'本轮演练已结算。',last_round:last}
}
