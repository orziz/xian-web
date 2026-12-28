import { type Data, list, text } from './model'

// The server sends a single lot for repairs, a list for breeding and snapshots.
export function custody(value:unknown){
  const lots=Array.isArray(value)?list(value):list([value])
  return lots.filter(lot=>lot.state||lot.ready_at).map(lot=>{
    const operation=lot.role==='parent'?'留养':lot.role==='repair'||lot.role==='recast'?'退火':'在制'
    const title=text(lot.state,'定形中')+' · '+operation
    const ready=new Date(Number(lot.ready_at)*1000)
    const due=Number.isFinite(ready.getTime())&&lot.ready_at!=null?
      ready.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}):''
    return {title,id:text(lot.id,''),key:text(lot.item_key,''),due,ready:lot.remaining===0}
  })
}

const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)
const pct=(x:number)=>+(100*x).toFixed(1)+'%'

// Only report what was visible to this role. Hidden formations omit their charge count.
export function fieldLines(value:unknown):string[]{
  if(!value||typeof value!=='object')return []
  const event=value as Data,d=event.ref??event
  const hits=list(d.encounters)
  if(d.beast_ambush&&!hits.some(h=>h.beast_id&&h.beast_id===d.beast_ambush.beast_id))hits.push(d.beast_ambush)
  if(d.trap&&typeof d.trap==='object')hits.push(d.trap)
  hits.push(d)
  const lines:string[]=[]
  for(const entry of hits){
    const hit=entry.intercept??entry
    const type=hit.kind||(entry===d.trap?'trap':'')||(entry===d&&event.kind==='array_triggered'?'array':entry===d&&event.kind==='trap_triggered'?'trap':'')
    if(type!=='array'&&type!=='trap')continue
    if(!entry.intercept&&!hit.triggered&&!event.ref&&hit.killed==null&&hit.stamina_loss==null)continue
    const result=hit.dud?'未能发动':hit.killed===true?'当场击毙来兽':hit.killed===false?'来兽受创未死':'触发'
    const parts=[(type==='array'?'杀阵':'机关')+' · '+result]
    if(entry.beast_name)parts.push(text(entry.beast_name))
    if(finite(hit.ward))parts.push('护体余 '+pct(hit.ward))
    if(finite(hit.load))parts.push('冲击负载 '+hit.load)
    if(finite(hit.kill_power))parts.push('阵威 '+hit.kill_power)
    if(finite(hit.injured_min))parts.push('负伤 '+hit.injured_min+' 分钟')
    if(finite(hit.injury_qi_pen))parts.push('闭关损耗 '+hit.injury_qi_pen+'%')
    if(finite(hit.stamina_loss))parts.push('损失精力 '+hit.stamina_loss)
    if(finite(hit.charges_left)&&type==='array')parts.push('余 '+hit.charges_left+' 次')
    if(hit.burned_out)parts.push('阵眼崩碎')
    const stones=entry.ground_stones??(entry.place_id&&entry.beast_id?entry.loot_stones:undefined)
    if(finite(stones))parts.push('地上遗落 '+stones+' 灵石')
    lines.push(parts.join(' · '))
  }
  return lines
}
