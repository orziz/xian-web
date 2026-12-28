import { type Data, type Role, type Look, list } from './model'

const groups=['bag','people','places','ground','pools','arrays','orgs'] as const
type Group=typeof groups[number]
const rows=(look:Data,k:Group)=>k==='bag'?look.bag:k==='orgs'?look.me?.orgs:look.here?.[k]
export const pendingLists=(look:Look)=>groups.filter(k=>Number(look.more?.[k])>0)
export async function expandVisible(r:Role,read:(page:number)=>Promise<Data>,batch=6):Promise<Look>{
  const prior=r.look
  const next:Look={...prior,here:{...prior.here},me:{...prior.me},more:{...prior.more}}
  let page=Number(prior.catalogPage||0),wanted=pendingLists(prior)
  if(!Array.isArray(prior.bag)&&!wanted.includes('bag'))wanted.push('bag')
  const known=new Map<Group,Set<string>>()
  do{
    const d=await read(++page)
    if(d.me?.id!==r.id||d.zone?.id!==prior.zone.id||(d.zone.inside||'')!==(prior.zone.inside||'')||d.page!=null&&Number(d.page)!==page){
      throw new Error('角色、位置或页次已变化，请刷新后重新查看。')
    }
    for(const k of wanted){
      const fresh=rows(d,k)
      if(!Array.isArray(fresh))throw new Error('未取得完整清单，请稍后重试。')
      const previous=page===1?[]:list(rows(next,k))
      const key=(o:Data)=>k==='orgs'?o.org_id||o.id:o.id
      const seen=known.get(k)||new Set(previous.map(key))
      known.set(k,seen)
      const result=[...previous]
      for(const o of list(fresh)){
        const id=key(o)
        if(!id||seen.has(id))throw new Error('翻页时清单发生变化，请刷新后重试。')
        seen.add(id)
        result.push(o)
      }
      if(!fresh.length&&Number(d.more?.[k])>0)throw new Error('这页未返回条目，请刷新后重试。')
      if(k==='bag')next.bag=result
      else if(k==='orgs')next.me.orgs=result
      else next.here[k]=result
      next.more[k]=Number(d.more?.[k]||0)
    }
    wanted=pendingLists(next)
  }while(wanted.length&&--batch>0)
  next.catalogPage=wanted.length?page:0
  delete next.catalogError
  return next
}
