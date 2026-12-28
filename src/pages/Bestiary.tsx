import { useEffect, useReducer, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, PawPrint, Star, Trash2 } from 'lucide-react'
import { fmt, person, save } from '../model'
import { Dialog, useUI, Tag, Button, Empty, Tabs, SearchBox, usePages, Pager } from '../ui/controls'
import { type RecordRow, current, merge, notebook, persist } from '../sightings'

function BeastSeal({ name }: { name: string }) {
  const fox = name.includes('狐')
  if (!fox && !name.includes('狼')) return <PawPrint className="beastPaw" aria-hidden="true" />
  // Original two-tone papercut emblem. Both cheeks are drawn around the centre fold.
  return (
    <svg viewBox="0 0 128 128" className={fox ? 'beastSeal fox' : 'beastSeal'} aria-hidden="true">
      <circle cx="64" cy="66" r="51" fill="var(--disc)" opacity=".62" />
      <circle cx="64" cy="66" r="46" fill="none" stroke="var(--deep)" strokeWidth=".8" opacity=".38" />
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? 'translate(128 0) scale(-1 1)' : undefined}>
          <path fill="var(--deep)" d="M43 49 14 12Q9 43 28 67L40 61Z" />
          <path fill="#fff5d3" d="M31 55Q19 40 18 22L35 44 25 39Z" />
          <path
            fill="var(--fur)"
            d={
              fox
                ? 'M65 34Q40 31 27 50L10 69 27 67 17 77Q42 77 64 109Z'
                : 'M65 30 48 36 48 30 24 57 15 75 25 70 17 88 30 81 28 93 48 92 64 112Z'
            }
          />
          <path fill="var(--deep)" d="M64 32Q48 37 40 50L29 50 50 63 64 76Z" opacity=".58" />
          <path
            fill="#fff5dc"
            d={
              fox ? 'M64 72 57 64Q55 76 27 70L43 80 64 108Z' : 'M64 68 56 62 57 73 34 67 41 77 31 76 64 111Z'
            }
          />
          <path fill="#173f38" d="M55 66Q43 64 36 56L50 59Z" />
          <path fill="#ffe8a0" d="M50 62 46 60 49 63Z" />
        </g>
      ))}
      <path fill="#ffe5a8" d="M64 39 68 49 64 56 60 49Z" />
      <path fill="#173f38" d="M56 87Q64 85 72 87L64 94Z" />
      <path stroke="var(--deep)" strokeLinecap="round" fill="none" d="M64 92V97M59 97Q64 100 69 97" />
    </svg>
  )
}
function stamp(at: number) {
  const d = new Date(at)
  return [d.getMonth() + 1, d.getDate()].join('月') + '日 ' + d.toTimeString().slice(0, 5)
}

export function Bestiary({ id, zone }: { id?: string; zone?: string }) {
  const { r, go, open, notify } = useUI()
  const book = notebook(r)
  const [, invalidate] = useReducer((n) => n + 1, 0)
  const [mode, filter] = useState('all')
  const [q, search] = useState(!id && zone ? r.snap.zones[zone]?.name || '' : '')
  const [ask, confirm] = useState(false)
  // A distant or old sighting is never presented as live availability.
  const age = Date.now() - r.updated
  const nearby = r.demo || (age < 90000 && !r.warning && !r.invalid) ? current(r) : []
  useEffect(() => {
    if (r.demo || age >= 90000) return
    const t = setTimeout(invalidate, 90020 - age)
    return () => clearTimeout(t)
  }, [r, r.updated])
  const rows = merge(nearby, book.rows)
  const groups = new Map<string, RecordRow[]>()
  for (const row of rows) {
    if (!groups.has(row.name)) groups.set(row.name, [])
    groups.get(row.name)!.push(row)
  }
  const live = new Set(nearby.map((o) => o.name))
  const starred = (name: string) => book.stars.includes(name)
  const names = Array.from(groups.keys())
  const [initial] = useState(() => id && rows.find((o) => o.id === id && (!zone || o.zone === zone))?.name)
  const [reading, show] = useState(!!initial)
  const [picked, select] = useState(initial || '')
  const query = q.toLowerCase().trim()
  const includes = (o: RecordRow) =>
    [o.name, o.place, o.threat, o.element, o.realm].join(' ').toLowerCase().includes(query)
  const filtered = names.filter(
    (name) =>
      (mode === 'here' ? live.has(name) : mode === 'star' ? starred(name) : true) &&
      groups.get(name)!.some(includes)
  )
  if (initial && filtered.includes(initial))
    filtered.unshift(...filtered.splice(filtered.indexOf(initial), 1))
  const index = usePages(filtered, 5, mode + ':' + query)
  const selected = index.items.includes(picked) ? picked : index.items[0]
  const position = filtered.indexOf(selected)
  const spots = (groups.get(selected) || [])
    .slice()
    .sort(
      (a, b) =>
        Number(nearby.includes(b)) - Number(nearby.includes(a)) ||
        Number(includes(b)) - Number(includes(a)) ||
        Number(b.zone === zone) - Number(a.zone === zone) ||
        b.at - a.at
    )
  const recent = spots[0]
  const inSight = nearby.includes(recent)
  const locations = usePages(spots, 3, selected + ':' + query)
  function star() {
    book.stars = starred(selected) ? book.stars.filter((s) => s !== selected) : [...book.stars, selected]
    if (mode === 'star' && filtered.length === 1) show(false)
    persist(r, book)
    invalidate()
  }
  function clear() {
    if (!save(book.scope)) {
      notify('无法清除本机图鉴，请检查浏览器存储权限。', true)
      return
    }
    book.rows = []
    book.stars = []
    book.temporary = false
    filter('all')
    search('')
    confirm(false)
    show(false)
    invalidate()
    notify('已清除本机历史及星标。')
  }
  const choose = (name: string) => {
    select(name)
    show(true)
  }
  const step = (direction: number) => {
    const n = position + direction
    if (!filtered[n]) return
    index.turn(1 + Math.floor(n / 5))
    choose(filtered[n])
  }
  return (
    <Dialog title="妖兽图鉴" wide>
      <div className={'beastBook' + (reading && selected ? ' reading' : '')}>
        <div className="beastCaption">
          <span>
            {r.demo ? <Tag tone="gold">演练示例</Tag> : <Tag>亲见</Tag>} {person(r)} · {names.length} 种
          </span>
          {!r.demo && !!(book.rows.length || book.stars.length) && (
            <Button kind="link" icon={Trash2} onClick={() => confirm(!ask)}>
              清除记录
            </Button>
          )}
        </div>
        {ask && (
          <div className="beastConfirm">
            <p>清除这个角色在本机的历史和星标？当前看到的妖兽仍会显示，后续同步会继续记录。</p>
            <Button onClick={() => confirm(false)}>取消</Button>
            <Button kind="danger" onClick={clear}>
              确认清除
            </Button>
          </div>
        )}
        <div className="beastColumns">
          <section className="beastIndex" aria-label="妖兽名录">
            <SearchBox value={q} set={search} placeholder="搜索兽名、地域或威胁" />
            <Tabs
              active={mode}
              onChange={filter}
              items={[
                [
                  'all',
                  <>
                    全部<small>{names.length}</small>
                  </>,
                ],
                [
                  'here',
                  <>
                    同地<small>{live.size}</small>
                  </>,
                ],
                [
                  'star',
                  <>
                    星标<small>{names.filter(starred).length}</small>
                  </>,
                ],
              ]}
            />
            {!selected && (
              <Empty
                icon={PawPrint}
                extra={
                  query || mode !== 'all' ? (
                    <Button
                      kind="link"
                      onClick={() => {
                        search('')
                        filter('all')
                      }}
                    >
                      查看全部
                    </Button>
                  ) : undefined
                }
              >
                {query
                  ? '没有匹配的记录'
                  : mode === 'star'
                    ? '点亮兽名旁的星星收藏'
                    : mode === 'here'
                      ? '此地暂未见妖兽'
                      : '尚未遇见妖兽'}
              </Empty>
            )}
            {index.items.map((name) => {
              const group = groups.get(name)!
              return (
                <button
                  key={name}
                  className="beastEntry"
                  aria-label={'查看' + name}
                  aria-pressed={name === selected}
                  onClick={() => choose(name)}
                >
                  <BeastSeal name={name} />
                  <span>
                    <b>
                      {name}
                      {starred(name) && <Star size={13} fill="currentColor" />}
                    </b>
                    <small>
                      {live.has(name)
                        ? '同地可见'
                        : group[0].place + (group.length > 1 ? ' 等 ' + group.length + ' 处' : '')}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              )
            })}
            <Pager state={index} label="妖兽名录翻页" />
          </section>
          {selected && (
            <section className="beastSheet" aria-label="妖兽详情">
              <div className="beastBack">
                <Button kind="link" icon={ArrowLeft} onClick={() => show(false)}>
                  返回名录
                </Button>
                {filtered.length > 1 && (
                  <div>
                    <button aria-label="上一种妖兽" disabled={!position} onClick={() => step(-1)}>
                      <ChevronLeft size={18} />
                    </button>
                    <small>
                      {position + 1} / {filtered.length}
                    </small>
                    <button
                      aria-label="下一种妖兽"
                      disabled={position === filtered.length - 1}
                      onClick={() => step(1)}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                )}
              </div>
              <div className="beastHero">
                <BeastSeal name={selected} />
                <div>
                  <small>{inSight ? '同地可见' : r.demo ? '示例分布' : '历史所见'}</small>
                  <h2>{selected}</h2>
                  <span>
                    {[recent.element, recent.realm, recent.power != null ? '战力 ' + fmt(recent.power) : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <button
                  className="beastStar"
                  aria-label={starred(selected) ? '取消星标' : '添加星标'}
                  aria-pressed={starred(selected)}
                  onClick={star}
                >
                  <Star size={20} fill={starred(selected) ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div className="beastSub">
                <h3>出没地点</h3>
                {inSight && (
                  <Button kind="tiny" onClick={() => open('plan', { plan: 'fight', target: recent.id })}>
                    推演风险
                  </Button>
                )}
              </div>
              {locations.items.map((o) => {
                const here = nearby.includes(o)
                const ring = r.snap.zones[o.zone]?.ring
                return (
                  <div className="beastSpot" key={o.zone + '|' + o.id}>
                    <button
                      aria-label={'在山河图查看' + o.place}
                      disabled={!r.snap.zones[o.zone]}
                      onClick={() => go('map', { id: o.zone })}
                    >
                      <MapPin size={14} />
                      <b>{o.place}</b>
                      <ChevronRight size={14} />
                    </button>
                    <span className={here ? 'ink' : ''}>
                      {here ? '现余 ' : r.demo ? '余量 ' : '当时 '}
                      {fmt(o.stock)}
                      {o.max != null ? ' / ' + fmt(o.max) : ''}
                    </span>
                    <small>
                      {here ? '同地' : r.demo ? (ring ? '第 ' + ring + ' 环' : '中枢') : stamp(o.at)}
                    </small>
                    <small>{o.threat || '威胁未明'}</small>
                  </div>
                )
              })}
              <Pager state={locations} label="出没地点翻页" />
            </section>
          )}
        </div>
        <p className="beastFoot">
          {r.demo
            ? '演练分布仅供体验。点地名可在山河图定位。'
            : (book.temporary ? '浏览器无法保存，只保留到本页关闭。' : '仅在本机记录这个角色亲见的兽群。') +
              '历史余量和威胁仅供参考。'}
        </p>
      </div>
    </Dialog>
  )
}
