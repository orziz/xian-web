import { useState } from 'react'
import { transferable } from '../estate'
import {
  type Data,
  display,
  fmt,
  getZone,
  itemSprite,
  list,
  placeSprite,
  person,
  seedFace,
  text,
  tr,
} from '../model'
import { type FieldSpec } from './fields'
import { suggestions } from './suggestions'
import { Art, Button, Hint, Pager, Portrait, SearchBox, usePages, useRequest, useUI } from '../ui/controls'
import { describe, namesFor, lotDescription } from '../names'
import {
  archiveItems,
  contacts,
  contractOption,
  distinguish,
  evidenceOptions,
  goodsKeys,
  links,
  proposals,
  rememberLabel,
  shopGoods,
  unique,
} from '../options'

type PickerProps = {
  f: FieldSpec
  value: any
  set: (value: any, option?: Data) => void
  org?: string
  context?: Data
  source?: Data[]
}
export function Picker(props: PickerProps) {
  const { r } = useUI(),
    { context: v, org, f } = props
  const scope = [
    r.key,
    r.look.zone.id,
    f.kind,
    f.key,
    f.key === 'root_id' ? v?.crop : '',
    org,
    v?.partner_id,
    v?.action,
    v?.mode,
    f.kind === 'winner' ? v?.contract_id : '',
    f.kind === 'link' ? v?.name : '',
  ].join('|')
  return <PickerBody {...props} key={scope} />
}
function PickerBody({ f, value, set, org, context: v = {}, source }: PickerProps) {
  const { r, game } = useUI()
  const kind = f.kind,
    joinRoster = kind === 'member' || kind === 'application' || kind === 'successor'
  const multiple =
    (kind === 'guard' && !r.look.combat) ||
    (kind === 'contact' && v.channel === 'dm') ||
    kind === 'training' ||
    kind === 'market'
  const [q, filter] = useState(''),
    [manual, show] = useState(false),
    [typed, input] = useState('')
  const [cursors, flip] = useState(['']),
    [vaultPage, turn] = useState(1)
  const [mine, own] = useState(false)
  const [vault, chooseVault] = useState('')
  const [saved, remember] = useState<Data[]>([])
  const contracts = ['contract', 'market'].includes(kind)
  const shops = kind === 'goods'
  const places = distinguish(suggestions(r, 'place'))
  const vaults = usePages(places, 5)
  const canVault =
    (kind === 'take' ||
      (kind === 'usable' && v.mode === 'soul') ||
      f.key === 'tool_id' ||
      kind === 'lookup') &&
    places.length > 0
  const remoteTarget =
    vault ||
    (joinRoster
      ? org
      : kind === 'winner'
        ? v.contract_id
        : shops
          ? v.partner_id
          : kind === 'evidence'
            ? r.id
            : '')
  const remote = useRequest(
    async (signal) => {
      if (source) return null
      if (contracts)
        return game.read(r.key, 'contracts', { mine: mine ? 1 : undefined, cursor: cursors.at(-1) }, signal)
      if (kind === 'successor' && org) {
        const shop = (await game.read(r.key, 'look', { target: org }, signal)).npc_shop
        if (!shop) throw new Error('未取得商号信息，请重新选择。')
        if (shop.can_appoint_steward === false) throw new Error('当前角色不能任命这家商号的掌柜。')
        const owner = shop.owner_org_id
        const roster = owner ? await game.read(r.key, 'look', { target: owner, all: 1 }, signal) : null
        return {
          members: owner ? (roster?.org || roster)?.members : contacts(r, game.allies),
          current: shop.steward_id,
        }
      }
      if (remoteTarget)
        return game.read(r.key, 'look', { target: remoteTarget, all: 1, page: vaultPage }, signal)
      return null
    },
    [r.key, remoteTarget, vaultPage, cursors, mine, kind, !!source]
  )
  const data = remote.value
  const extras = game.allies
    .filter((a) => a !== r && a.look.zone.id === r.look.zone.id && a.snap.world_epoch === r.snap.world_epoch)
    .map((a) => ({ ...a.look.me, id: a.id, name: person(a), face: a.face, source: '我的角色' }))
  const regular = () => {
    if (source) return source
    if (vault) {
      const stuff = archiveItems(data || undefined)
      const site = places.find((o) => o.id === vault)
      if (kind === 'take' && !data?.vault_hidden) {
        if (data?.vault_stones > 0)
          stuff.unshift({
            id: vault,
            name: '提取库银',
            detail: (site ? display(site) + ' · ' : '') + '余 ' + fmt(data?.vault_stones) + ' 石',
          })
        if (data?.garden_pool?.id)
          stuff.unshift({ ...data.garden_pool, name: text(data.garden_pool.name, '采收药圃') })
      }
      return stuff
    }
    if (kind === 'winner') {
      const c = data?.contract || data
      if (!c) return []
      const names = namesFor(r, game.allies)
      return [
        {
          id: c.creator_id,
          name: c.creator_name || names.get(c.creator_id) || '契约出资人',
          detail: '出资方',
        },
        {
          id: c.terms?.target_id,
          name: c.terms?.target_name || names.get(c.terms?.target_id) || '契约相对方',
          detail: '相对方',
        },
      ]
    }
    if (kind === 'usable' || kind === 'host') {
      const own = { id: 'self', name: '自己', detail: person(r) }
      const bag = list(r.look.bag).filter((o) => o.kind !== 'deed' && o.key !== 'land_deed')
      if (kind === 'host') return [own, ...suggestions(r, 'beast'), ...bag.filter((o) => o.id !== v.item_id)]
      const arrays = ['array', 'soul', 'auto'].includes(v.mode)
        ? list(r.look.here.arrays).map((o) => ({ ...o, detail: '阵眼' }))
        : []
      return [
        ...(v.mode === 'erase' ? [own] : []),
        ...arrays,
        ...bag,
        ...(v.mode === 'soul' ? list(r.look.here.ground).map((o) => ({ ...o, detail: '地面' })) : []),
      ]
    }
    if (f.key === 'item_id' && v.soul)
      return list(r.look.bag).filter((o) => transferable(o) && o.kind !== 'deed' && o.key !== 'land_deed' && o.qty === 1)
    if (f.key === 'root_id' && v.kind === 'garden')
      return list(r.look.bag).filter(
        (o) =>
          (o.key || o.item_key) === (v.crop || 'spirit_herb') &&
          o.qty > 0 &&
          !o.eq &&
          (!(v.parent_id || v.org_id) || transferable(o))
      )
    if (f.key === 'catalyst') return list(r.look.bag).filter((o) => v.mats?.[o.id] || v.mats?.[o.key])
    if (joinRoster) {
      const roster = data?.org || data
      if (kind === 'application')
        return list(roster?.applications).map((o) => ({
          ...o,
          id: o.id,
          name: o.name || o.actor_name,
          detail: o.prior ? '曾有入门记录' : '待答复',
        }))
      return list(roster?.members)
        .filter((o) => (o.actor_id || o.id) !== data?.current)
        .map((o) => ({
          ...o,
          id: o.actor_id || o.id,
          name: o.name || o.actor_name,
          detail: [o.title, o.realm].filter(Boolean).join(' · '),
        }))
    }
    if (shops) return data ? shopGoods(r, data) : []
    if (contracts) {
      const raw = list(
        data?.contracts ?? data?.items ?? (!mine && cursors.length === 1 ? r.snap.contracts : [])
      )
      const cards = raw.map((o) => contractOption(r, o))
      return kind === 'market' ? [...cards, ...goodsKeys(r, raw)] : cards
    }
    if (kind === 'trade') return proposals(r, v.action)
    if (kind === 'link') return links(r, v.name)
    if (kind === 'evidence') return evidenceOptions(r, data || undefined)
    if (kind === 'contact' || (kind === 'person' && ['hunter_id', 'arbitrator_id'].includes(f.key)))
      return contacts(r, game.allies)
    if (kind === 'guard' && r.look.combat)
      return list(r.look.combat.members).filter((o) => o.id !== r.id && !o.beast)
    if (kind === 'guard') return [...suggestions(r, kind), ...extras]
    if (kind === 'treasury')
      return [
        ...suggestions(r, 'myOrg').map((o) => ({ ...o, detail: '组织公库' })),
        ...suggestions(r, 'shop').map((o) => ({ ...o, detail: '商号结余' })),
      ]
    if (kind === 'lookup')
      return [...suggestions(r, kind), ...contacts(r, game.allies), ...evidenceOptions(r), ...proposals(r)]
    if (kind === 'dest' || (kind === 'zone' && f.label.includes('星门'))) {
      const gates = places
        .filter((o) => o.kind === 'portal' && o.link_id)
        .map((o) => ({
          id: o.link_id,
          name: display(o) + ' · 传送',
          detail: o.target_zone_id ? getZone(r, o.target_zone_id) : '已连接星门',
        }))
      return [...gates, ...suggestions(r, kind)]
    }
    if (
      kind === 'org' &&
      [
        'leave',
        'grant',
        'transfer',
        'elect',
        'unelect',
        'kick',
        'approve',
        'reject',
        'open',
        'review',
        'deposit',
      ].includes(v.action)
    )
      return suggestions(r, 'myOrg')
    return [
      ...suggestions(r, kind),
      ...(['guard', 'person', 'recipient', 'target'].includes(kind) ? extras : []),
    ]
  }
  const ids = String(value || '')
    .split(/[,，]/)
    .filter(Boolean)
  const options = distinguish(regular())
  const matches = options.filter((o) =>
    [o.id, o.key, o.selectionLabel, o.detail, o.realm, o.source]
      .join(' ')
      .toLowerCase()
      .includes(q.toLowerCase().trim())
  )
  const pages = usePages(
    matches,
    ['zone', 'dest', 'lookup'].includes(kind) ? 9 : 6,
    [q, kind, cursors.length, mine, vault, vaultPage].join('|')
  )
  const picked = usePages(ids, 5)
  const names = namesFor(r, game.allies)
  for (const o of [...options, ...saved]) names.set(o.id, o.selectionLabel)
  const people = new Set([...list(r.look.here.people), ...extras, r.look.me].map((o) => o.id))
  const choose = (o: Data) => {
    if (o.disabled) return
    const { id } = o
    rememberLabel(r, id, o.selectionLabel)
    remember((old) => unique([o, ...old]).slice(0, 50))
    if (!multiple || id === 'stop' || ids.includes('stop')) {
      set(value === id && !f.required ? '' : id, o)
      return
    }
    if (
      kind === 'market' &&
      (o.optionType !== 'contract' ||
        !ids.every((v) => [...options, ...saved].some((a) => a.id === v && a.optionType === 'contract')))
    ) {
      set(id, o)
      return
    }
    const nextIds = ids.includes(id)
      ? ids.filter((x) => x !== id)
      : kind === 'market'
        ? [...ids, id].slice(-2)
        : kind === 'contact' && v.channel === 'dm'
          ? ids.length >= 6
            ? ids
            : [...ids, id]
          : [...ids, id]
    set(nextIds.join(','), o)
  }
  const allowManual =
    (game.technical || ['allow_add', 'allow_remove'].includes(f.key)) &&
    !['self', 'source', 'resource', 'beast', 'ticket', 'application', 'member', 'plot', 'goods'].includes(
      kind
    )
  const loading = !!(remoteTarget || contracts) && remote.busy && !source
  const empty =
    kind === 'winner' && !v.contract_id
      ? '请先选择契约'
      : f.key === 'catalyst'
        ? '请先在投料页选择实料，催化物须在本炉之中'
        : vault
          ? data?.vault_hidden
            ? text(data.vault_note, '此库房不可见')
            : '本页暂无可选库物'
          : kind === 'successor'
            ? !org
              ? '请先选择商号'
              : '暂无可见的接任人'
            : joinRoster
              ? !org
                ? '请先选择组织'
                : kind === 'member'
                  ? '暂无可见成员'
                  : '暂无待答复的拜帖'
              : shops
                ? !v.partner_id
                  ? '请先点选商号'
                  : '商号暂无可见商品'
                : kind === 'ticket'
                  ? '没有等待答复的拜帖'
                  : kind === 'link'
                    ? !v.name
                      ? '请先选要管理的场所'
                      : '未发现可连接的异地场所，留空不改阵路'
                    : kind === 'evidence'
                      ? '暂无可引用的物证，留空即可'
                      : kind === 'trade'
                        ? '暂无可办理的面交提案'
                        : '当前没有可选项'
  const next = data?.next_cursor
  const more = Math.max(data?.vault_items_more ? vaultPage + 1 : 1, Number(data?.vault_items_pages) || 1)
  return (
    <div className="picker wide">
      <div className="pickHead">
        <strong>
          {f.label}
          {f.required ? ' *' : ''}
        </strong>
        {ids.length > 0 && (
          <span className="pickValue">
            {picked.items.map((id) => names.get(id) || describe(id, names)).join('、')}
          </span>
        )}
        {!!ids.length && kind !== 'self' && (
          <button type="button" className="textBtn" onClick={() => set('')}>
            清除
          </button>
        )}
        {allowManual && (
          <button
            type="button"
            className="textBtn pickManual"
            aria-pressed={manual}
            onClick={() => show(!manual)}
          >
            {manual ? '收起输入' : '填编号'}
          </button>
        )}
      </div>
      <Pager state={picked} label={'已选' + f.label + '翻页'} />
      {allowManual && manual && (
        <div className="inline">
          <input
            value={typed}
            aria-label={f.label + '编号'}
            placeholder="技术模式 · 粘贴编号"
            autoComplete="off"
            onChange={(e) => input(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (typed.trim()) {
                  set(typed.trim())
                  input('')
                }
              }
            }}
          />
          <Button
            kind="tiny"
            disabled={!typed.trim()}
            onClick={() => {
              set(typed.trim())
              input('')
            }}
          >
            使用
          </Button>
        </div>
      )}
      {canVault && (
        <div className="sourceChoices">
          <button
            type="button"
            aria-pressed={!vault}
            onClick={() => {
              chooseVault('')
              turn(1)
              filter('')
            }}
          >
            {kind === 'take' ? '周遭' : '常用'}
          </button>
          {vaults.items.map((o) => (
            <button
              type="button"
              key={o.id}
              aria-pressed={vault === o.id}
              onClick={() => {
                chooseVault(o.id)
                turn(1)
                filter('')
              }}
            >
              {o.selectionLabel}库房
            </button>
          ))}
          <Pager state={vaults} label="场所库房翻页" />
        </div>
      )}
      {contracts && (
        <div className="sourceChoices">
          {[false, true].map((only) => (
            <button
              type="button"
              key={String(only)}
              aria-pressed={only === mine}
              onClick={() => {
                own(only)
                filter('')
                flip([''])
              }}
            >
              {only ? '我的契约' : '全部契约'}
            </button>
          ))}
        </div>
      )}
      {remote.error && (
        <>
          <Hint bad>{remote.error}</Hint>
          <Button kind="tiny" onClick={remote.reload}>
            重新读取
          </Button>
        </>
      )}
      {(options.length > 6 || !!q) && <SearchBox value={q} set={filter} placeholder={'搜索' + f.label} />}
      <div className="pickTiles" role="group" aria-label={f.label}>
        {!loading &&
          pages.items.map((o) => {
            const zone = r.snap.zones[o.id],
              isPerson =
                (people.has(o.id) || ['member', 'application', 'contact'].includes(kind)) && o.kind !== 'shop'
            const detail =
              o.detail ||
              (zone
                ? [zone.safety === 'safe' ? '安全' : '荒野', o.id === r.look.zone.id ? '此地' : '']
                    .filter(Boolean)
                    .join(' · ')
                : o.qty != null
                  ? ['× ' + o.qty, lotDescription(o, [])].filter(Boolean).join(' · ')
                  : o.stock != null
                    ? '余 ' + o.stock
                    : o.source ||
                      o.realm ||
                      (o.type && tr(o.type)) ||
                      (o.kind && tr(o.kind)) ||
                      (o.equipped && '已装备') ||
                      (o.comprehension != null && '领悟 ' + o.comprehension + '%'))
            return (
              <button
                type="button"
                key={o.id}
                disabled={!!o.disabled}
                aria-pressed={ids.includes(o.id)}
                onClick={() => choose(o)}
              >
                {isPerson ? (
                  <Portrait n={o.face ?? seedFace(o.id)} size={30} />
                ) : (
                  <Art
                    n={
                      zone
                        ? 15
                        : o.type === 'beast'
                          ? 12
                          : o.kind === 'shop'
                            ? 9
                            : o.template || o.pages
                              ? 1
                              : places.some((v) => v.id === o.id)
                                ? placeSprite(o)
                                : itemSprite(o)
                    }
                    size={31}
                  />
                )}
                <span>
                  <b>{o.selectionLabel}</b>
                  {!!detail && <small>{text(detail)}</small>}
                  {game.technical && <small>{o.id}</small>}
                </span>
              </button>
            )
          })}
      </div>
      {loading ? <small>正在读取…</small> : !matches.length && <small>{q ? '未找到匹配项' : empty}</small>}
      {!loading && <Pager state={pages} label={f.label + '翻页'} />}
      {contracts && (cursors.length > 1 || !!next) && (
        <div className="pagination">
          <Button
            kind="tiny"
            disabled={loading || cursors.length < 2}
            onClick={() => flip(cursors.slice(0, -1))}
          >
            上一批
          </Button>
          第 {cursors.length} 批
          <Button
            kind="tiny"
            disabled={loading || !next || cursors.includes(next)}
            onClick={() => flip([...cursors, next])}
          >
            下一批
          </Button>
        </div>
      )}
      {vault && (more > 1 || vaultPage > 1) && (
        <div className="pagination">
          <Button kind="tiny" disabled={loading || vaultPage <= 1} onClick={() => turn(vaultPage - 1)}>
            上一页库物
          </Button>
          {vaultPage} / {Math.max(more, vaultPage)}
          <Button kind="tiny" disabled={loading || vaultPage >= more} onClick={() => turn(vaultPage + 1)}>
            下一页库物
          </Button>
        </div>
      )}
      {f.hint && <small>{f.hint}</small>}
    </div>
  )
}
