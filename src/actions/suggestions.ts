import { type Data, type Role, display, list, maybeList } from '../model'
import {
  applications,
  contacts,
  contractOption,
  evidenceOptions,
  goodsKeys,
  links,
  proposals,
} from '../options'
import { land } from '../estate'

export function suggestions(r: Role, kind: string): Data[] {
  const l = r.look,
    h = l.here
  const bag = list(l.bag)
  const places = list(h.places)
  const people = list(h.people).filter((o) => o.id !== r.id)
  const orgs = [...maybeList(r.snap.orgs), ...maybeList(l.me.orgs)].map((o) => ({
    ...o,
    id: o.id || o.org_id,
  }))
  const ready = (a: Data[]) => a.filter((o) => o?.id)
  switch (kind) {
    case 'self':
      return [l.me]
    case 'member':
      return people.filter((o) => o.kind !== 'shop')
    case 'person':
      return people.filter((o) => !['shop', 'estate'].includes(o.kind))
    case 'contact':
      return contacts(r, [])
    case 'myOrg':
      return maybeList(l.me.orgs).map((o) => ({
        ...orgs.find((x) => x.id === (o.org_id || o.id)),
        ...o,
        id: o.org_id || o.id,
      }))
    case 'ticket':
      return applications(r)
    case 'evidence':
      return evidenceOptions(r)
    case 'route':
      return [
        ...bag.filter((o) => o.kind === 'book' || o.route || o.pages || /手记|书简|游记/.test(display(o))),
        ...places.filter((o) => o.kind === 'stele'),
      ]
    case 'link':
      return links(r)
    case 'shop':
      return people.filter((o) => o.kind === 'shop')
    case 'recipient':
      return [
        ...people,
        ...places,
        ...orgs,
        ...list(h.arrays),
        { id: 'ground', name: '放在地上', detail: '其他人也可拾取' },
      ]
    case 'fighter':
      return [
        ...list(l.combat?.members).filter((o) => o.id !== r.id),
        ...list(h.pools),
        ...people,
        ...places,
        ...list(h.arrays),
      ]
    case 'guard':
      return [
        ...people.filter((p) => p.kind !== 'shop'),
        ...places,
        ...(l.me.guarding ? [{ id: 'stop', name: '解除护卫' }] : []),
      ]
    case 'resource':
      return list(h.pools).filter((o) => o.type === 'resource')
    case 'beast':
      return list(h.pools).filter((o) => o.type !== 'resource')
    case 'training':
      return [
        ...suggestions(r, 'manual'),
        ...bag.filter((o) => o.eq || !['material', 'pill'].includes(o.kind)),
      ]
    case 'market':
      return [...suggestions(r, 'contract'), ...suggestions(r, 'key')]
    case 'lookup':
      return ready([
        ...suggestions(r, 'target'),
        ...suggestions(r, 'manual'),
        ...list(r.snap.contracts),
        ...suggestions(r, 'plot'),
        ...Object.values(r.snap.zones),
      ])
    case 'bag':
      return bag
    case 'pet':
      return bag.filter((o) => o.kind === 'pet')
    case 'key':
      return goodsKeys(r)
    case 'zone':
      return [...list(l.zone.neighbors), ...Object.values(r.snap.zones)]
    case 'dest': {
      const ancient = l.zone?.ancient_realm
      const riftLinks: Data[] = []
      if (ancient?.paths && typeof ancient.paths === 'object') {
        for (const [id, label] of Object.entries(ancient.paths)) {
          riftLinks.push({ id, name: String(label), detail: '古秘境通路' })
        }
      } else if (ancient?.entry && l.zone?.id === ancient.entry_zone) {
        riftLinks.push({
          id: String(ancient.entry),
          name: (ancient.title || '碎星古境') + '（随机落点）',
          detail: '古秘境入口',
        })
      }
      return [
        ...riftLinks,
        ...Object.values(r.snap.zones),
        ...places,
        { id: 'out', name: '回到上层或离器' },
        { id: 'outside', name: '离开楼宇' },
      ]
    }
    case 'manual':
      return [...maybeList(l.manuals), ...list(l.combat?.manuals)]
    case 'org':
      return orgs
    case 'plot':
      return land(r).sites.filter((s) => s.vacant !== false)
    case 'place':
      return places
    case 'trade':
      return proposals(r)
    case 'contract':
      return list(r.snap.contracts).map((o) => contractOption(r, o))
    case 'take':
      return [...list(h.pools), ...list(h.ground), ...list(h.arrays), ...places]
    case 'target':
      return [
        ...list(h.people),
        ...list(h.pools),
        ...places,
        ...list(h.arrays),
        ...list(h.ground),
        ...maybeList(r.snap.orgs),
        l.me,
        ...bag,
      ]
    default:
      return []
  }
}
