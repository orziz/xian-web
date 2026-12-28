import { useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { type Data, fmt, itemSprite } from '../model'
import {
  Art,
  Button,
  Busy,
  Hint,
  IconBtn,
  Pager,
  SearchBox,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { distinguish, rememberLabel, visibleTradeItems } from '../options'
import { describe, namesFor } from '../names'
import { parseMats } from '../commands'
import { pendingLists } from '../catalog'

export function TradeRequest({
  partner,
  items,
  set,
}: {
  partner?: string
  items: Data
  set: (items: Data) => void
}) {
  const { r, game } = useUI()
  const [q, search] = useState(''),
    [manual, type] = useState(''),
    [failure, fail] = useState('')
  const [chunk, turn] = useState<{ page: number; visible: Data[] }>({ page: 1, visible: [] })
  const other = game.allies.find(
    (a) =>
      a.id === partner &&
      a !== r &&
      a.demo === r.demo &&
      a.look.zone.id === r.look.zone.id &&
      a.snap.world_epoch === r.snap.world_epoch
  )
  const { value, error, busy, reload } = useRequest(
    async (signal) => {
      if (!partner) return null
      if (other) {
        if (!other.demo && (!other.look.bag || pendingLists(other.look).includes('bag')))
          await game.expandCatalog(other)
        return null
      }
      const info = await game.read(r.key, 'look', { target: partner, all: 1, page: chunk.page }, signal)
      if ((info.id && info.id !== partner) || (info.page != null && Number(info.page) !== chunk.page))
        throw new Error('交易对象已变化，请重新选择。')
      const items = [...chunk.visible, ...visibleTradeItems(info)]
      const seen = new Set(items.map((o) => o.id))
      let more = info.more?.bag || info.more?.visible_items,
        page = chunk.page
      while (more > 0 && !signal.aborted && page < chunk.page + 5) {
        const next = await game.read(r.key, 'look', { target: partner, all: 1, page: ++page }, signal)
        const rows = visibleTradeItems(next)
        if (
          (next.id && next.id !== partner) ||
          (next.page != null && Number(next.page) !== page) ||
          rows.some((o) => seen.has(o.id))
        )
          throw new Error('清单已变化，请刷新对方物品。')
        more = next.more?.bag || next.more?.visible_items
        if (!rows.length && more > 0) throw new Error('物品未完整返回，请刷新对方物品。')
        for (const o of rows) {
          items.push(o)
          seen.add(o.id)
        }
      }
      return { visible_items: items, next: more > 0 ? page + 1 : 0 }
    },
    [r.key, partner, other?.key, chunk]
  )
  const list = distinguish(visibleTradeItems(other?.look || value || undefined))
  const page = usePages(
    list.filter((o) => o.selectionLabel.toLowerCase().includes(q.trim().toLowerCase())),
    6,
    q
  )
  const picked = usePages(Object.entries(items), 5)
  const put = (id: string, n: number) => {
    if (!Number.isSafeInteger(n)) return
    const next = { ...items },
      o = list.find((x) => x.id === id)
    if (n <= 0) delete next[id]
    else {
      next[id] = n
      if (o) rememberLabel(r, id, o.selectionLabel)
    }
    set(next)
  }
  const names = namesFor(r, game.allies)
  return (
    <div className="material wide">
      <div className="matHead">
        <span>索取物品 · {partner ? describe(partner, names) : '先选交易对象'}</span>
        {partner && (
          <Button
            kind="link"
            onClick={() => {
              if (chunk.page === 1) reload()
              else turn({ page: 1, visible: [] })
            }}
          >
            刷新
          </Button>
        )}
      </div>
      {picked.items.map(([id, n]) => {
        const o = list.find((x) => x.id === id),
          label = o?.selectionLabel || describe(id, names)
        return (
          <div className="ingredient" key={id}>
            <Art n={o ? itemSprite(o) : 1} size={32} />
            <div>
              <b>{label}</b>
              <small>{o ? '可见 ' + fmt(o.qty) : '待核实'}</small>
            </div>
            <div className="stepper">
              <IconBtn
                label={'减少' + label}
                icon={n === 1 ? Trash2 : Minus}
                onClick={() => put(id, n - 1)}
              />
              <input
                type="number"
                aria-label={label + '索取数量'}
                min="1"
                max={o?.qty}
                value={n}
                onChange={(e) => put(id, Number(e.target.value))}
              />
              <IconBtn
                label={'增加' + label}
                icon={Plus}
                disabled={o?.qty != null && n >= o.qty}
                onClick={() => put(id, n + 1)}
              />
            </div>
          </div>
        )
      })}
      <Pager state={picked} label="已选索取物品翻页" />
      {partner && (
        <div className="matBody">
          {other?.look.catalogError && <Hint bad>{other.look.catalogError}</Hint>}
          {busy ? (
            <Busy />
          ) : error ? (
            <Hint bad>{error}</Hint>
          ) : list.length ? (
            <>
              <small>
                {other ? '取自同地已接入角色的行囊快照。' : '只列对方公开可见的物品。'}成交仍需对方确认。
              </small>
              {list.length > 6 && <SearchBox value={q} set={search} placeholder="搜索对方物品" />}
              <div className="matChoices">
                {page.items.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    disabled={o.qty != null && (items[o.id] || 0) >= o.qty}
                    onClick={() => put(o.id, (items[o.id] || 0) + 1)}
                  >
                    <Art n={itemSprite(o)} size={30} />
                    <span>
                      {o.selectionLabel} ×{fmt(o.qty)}
                    </span>
                    <Plus size={14} />
                  </button>
                ))}
              </div>
              {!page.total && <small>没有匹配的物品</small>}
              <Pager state={page} label="对方物品翻页" />
            </>
          ) : (
            <small>没有可见的对方物品。可以让对方先发起面交，再核对提案。</small>
          )}
          {!!value?.next && (
            <Button kind="tiny" onClick={() => turn({ page: value.next, visible: value.visible_items })}>
              读取更多对方物品
            </Button>
          )}
          {other && pendingLists(other.look).includes('bag') && !busy && (
            <Button kind="tiny" onClick={reload}>
              读取更多对方物品
            </Button>
          )}
          {game.technical && (
            <>
              <div className="inline manualMats">
                <input
                  value={manual}
                  placeholder="对方物品编号:数量"
                  onChange={(e) => type(e.target.value)}
                />
                <Button
                  kind="tiny"
                  onClick={() => {
                    try {
                      set({ ...items, ...parseMats(manual) })
                      type('')
                      fail('')
                    } catch (e) {
                      fail(e instanceof Error ? e.message : '无法解析')
                    }
                  }}
                >
                  加入
                </Button>
              </div>
              {failure && <Hint bad>{failure}</Hint>}
            </>
          )}
        </div>
      )}
    </div>
  )
}
