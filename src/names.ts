import { type Role, type Data, display, list, text, tr } from './model'
import { directory, distinguish } from './options'
import { suggestions } from './actions/suggestions'
import { rights, translate } from './actions/verbs'

export function namesFor(r:Role,allies:Role[]=[]){
  const table=new Map<string,string>()
  const add=(id:string,name:string)=>{if(id&&name&&name!==id&&name!=='—')table.set(id,name)}
  for(const o of suggestions(r,'lookup'))add(o.id,display(o))
  for(const o of list(r.look.bag))add(o.key||o.item_key,o.name)
  for(const o of distinguish(list(r.look.bag)))add(o.id,o.selectionLabel)
  for(const a of allies)add(a.id,a.look.me.name)
  for(const kind of ['ticket','trade','evidence','contract'])for(const o of suggestions(r,kind))add(o.id,display(o))
  for(const o of list(r.look.combat?.members))add(o.id,o.name)
  for(const o of list(r.look.combat?.manuals))add(o.id,o.name)
  if(r.demo){add('sample_wolf','霜牙狼');add('sample_friend','云间客')}
  for(const [id,name] of directory(r).labels)add(id,name)
  add('self','自己');add('outside','离开楼宇');add('off','解除连接');add('ground','放在地上');add('out','离开场所')
  return table
}
export function describe(id:string,names:Map<string,string>){
  const single=(value:string)=>names.get(value)||translate(value)
  if(id==='stop')return '解除护卫'
  if(id.startsWith('@')){
    const [name,n]=id.slice(1).split(':')
    const label=name==='stones'?'流通灵石':name==='self'?'自身修为':single(name)
    return label+' · 引灵'+(n?' '+n+(name==='stones'?' 石':name==='self'?' 点':''):'')
  }
  return id.split(/[,，]/).map(single).join('、')
}
export function fieldText(key:string,v:any,names:Map<string,string>):string{
  if(key==='shape'&&typeof v==='string')return v.split(',').map((n,i)=>['展长','配重','导流'][i]+' '+n).join(' · ')
  if(key==='pages'&&typeof v==='string')return v.includes('-')?'第 '+v.replace('-',' 至 ')+' 页':'前 '+v+' 页'
  if(key==='with_item_id'&&typeof v==='string'&&!v.startsWith('@'))return describe(v,names)+' · 整件'
  if(key==='perms')return Array.isArray(v)&&v.length?v.map(a=>rights[a]||a).join('、'):'清空职权'
  if(key==='memo'&&v==='')return '清空玉简'
  if(['my_items','want_items','mats'].includes(key)){
    const counts=Array.isArray(v)?list(v).map(o=>[o.item_id,o.qty]):Object.entries(v||{})
    return counts.map(([id,n])=>id.startsWith('@')?describe(id+':'+n,names):describe(id,names)+' × '+n).join('、')||'无'
  }
  if(Array.isArray(v))return v.map(i=>fieldText(key,i,names)).join('、')
  if(typeof v!=='string')return text(v)
  if(['text','title','note','summary','memo','lore','charter','custom_name','new_name','content','reason','message','description','name','where','line'].includes(key))return v
  return names.get(v)||(/_id$|_key$|^target$|^dest$|^base$|^catalyst$|^route$|^guarding$|^inside$|^delivery_zone$/.test(key)?describe(v,names):tr(v))
}
export function optionName(o:Data,kind:string){
  if(o.selectionLabel)return o.selectionLabel
  if(o.title_ugc?.text)return o.title_ugc.text+(o.template?' · '+tr(o.template):'')
  if(o.name||o.display_name||o.display_name_ugc||o.title)return display(o)
  if(kind==='trade')return '面交 · '+(o.from_name||o.party_a_name||o.id)
  return tr(o.item_key||o.id)
}
export function lotDescription(o:Data,bag:Data[]){
  const alike=bag.filter(it=>display(it)===display(o))
  return [alike.length>1?'第 '+(alike.findIndex(it=>it.id===o.id)+1)+' 批':'',o.eq?'装备中':'',o.bound?'绑定':'',o.condition!=null?'完好 '+o.condition+'%':'',o.val!=null?'灵值 '+o.val:''].filter(Boolean).join(' · ')
}
