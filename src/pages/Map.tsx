import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Footprints, LocateFixed, Map as MapIcon, MapPin, Minus, Plus, ShieldCheck, Star } from 'lucide-react'
import {
  type Data,
  type Zone,
  type Snapshot,
  fmt,
  getZone,
  isSafe,
  list,
  safety,
  text,
  stored,
  save,
} from '../model'
import {
  Button,
  Busy,
  Dialog,
  Empty,
  Hint,
  IconBtn,
  Row,
  SearchBox,
  Tag,
  Tabs,
  Title,
  Pager,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { Raw } from '../ui/Details'

const biome: Record<string, string> = {
  mountain: '山岭',
  plaza: '广场',
  mine: '矿脉',
  forest: '林地',
  garden: '药谷',
  peak: '绝峰',
  market: '集市',
  valley: '山谷',
  workshop: '工坊',
  ruins: '遗迹',
  town: '城镇',
  abyss: '深渊',
  leyline: '灵脉',
  port: '水域',
  altar: '祭坛',
}
export function Atlas({ publicSnap }: { publicSnap?: Snapshot }) {
  const { r, opts, open, go } = useUI(),
    s = publicSnap || r.snap
  const here = publicSnap ? '' : r.look.zone.id
  const [selected, select] = useState<string>((!publicSnap && opts.id) || here || 'central_plaza')
  const [query, set] = useState(''),
    [tab, filter] = useState('all'),
    [view, switchView] = useState('map')
  const [starred, star] = useState<string[]>(() => stored('favorite').split(',').filter(Boolean))
  const [scale, zoom] = useState(1)
  const scroller = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(720)
  const zoomAt = useRef<[number, number, number, number] | null>(null)
  const points = useRef(new Map<number, [number, number]>())
  const drag = useRef({ x: 0, y: 0, top: 0, left: 0, pinch: 0, start: 0, moved: false })
  const zones = Object.values(s.zones || {}).sort(
    (a, b) => a.ring - b.ring || a.name.localeCompare(b.name, 'zh-Hans-CN')
  )
  const focus = s.zones[selected] || zones[0]
  const realm = s.active_secret_realm
  const ancient = (!publicSnap && r.look.zone?.ancient_realm) || s.ancient_realm
  function matches(z: Zone) {
    return (
      (z.name + z.id + (biome[z.biome] || '')).toLowerCase().includes(query.toLowerCase().trim()) &&
      (tab === 'all' || (tab === 'fav' ? starred.includes(z.id) : tab === z.safety))
    )
  }
  const results = zones.filter(matches)
  const page = usePages(results, 8, tab + query)
  const coords = (z: Zone) => [5 + z.x * 0.9, 4 + z.y * 0.91]
  const center = (z?: Zone) => {
    const el = scroller.current,
      inner = canvas.current
    if (!el || !inner || !z) return
    const [x, y] = coords(z)
    el.scrollLeft = (x / 100) * inner.offsetWidth - el.clientWidth / 2
    el.scrollTop = (y / 100) * inner.offsetHeight - el.clientHeight / 2
  }
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el || view !== 'map') return
    const ro = new ResizeObserver(() => setSize(Math.max(el.clientWidth, el.clientHeight, 620)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [view])
  useLayoutEffect(() => {
    const el = scroller.current,
      inner = canvas.current,
      p = zoomAt.current
    if (!el || !inner) return
    if (p) {
      el.scrollLeft = p[0] * inner.offsetWidth - p[2]
      el.scrollTop = p[1] * inner.offsetHeight - p[3]
      zoomAt.current = null
    } else center(focus)
  }, [size, scale, view])
  const changeZoom = (v: number, x?: number, y?: number) => {
    const el = scroller.current,
      inner = canvas.current
    const next = Math.max(1, Math.min(3.6, v))
    if (next === scale || !el || !inner) return
    const a = x ?? el.clientWidth / 2,
      b = y ?? el.clientHeight / 2
    zoomAt.current = [(el.scrollLeft + a) / inner.offsetWidth, (el.scrollTop + b) / inner.offsetHeight, a, b]
    zoom(next)
  }
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return
      e.preventDefault()
      const b = el.getBoundingClientRect()
      changeZoom(scale * Math.exp(-e.deltaY * 0.0016), e.clientX - b.left, e.clientY - b.top)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [view, scale])
  function begin(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    const el = e.currentTarget
    points.current.set(e.pointerId, [e.clientX, e.clientY])
    if (points.current.size === 1)
      drag.current = {
        x: e.clientX,
        y: e.clientY,
        top: el.scrollTop,
        left: el.scrollLeft,
        moved: false,
        pinch: 0,
        start: scale,
      }
    if (points.current.size === 2) {
      const [a, b] = Array.from(points.current.values())
      drag.current.pinch = Math.hypot(a[0] - b[0], a[1] - b[1])
      drag.current.start = scale
      drag.current.moved = true
    }
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (!points.current.has(e.pointerId)) return
    const d = drag.current,
      el = e.currentTarget
    points.current.set(e.pointerId, [e.clientX, e.clientY])
    if (points.current.size === 2 && d.pinch) {
      const [a, b] = Array.from(points.current.values()),
        box = el.getBoundingClientRect()
      changeZoom(
        (d.start * Math.hypot(a[0] - b[0], a[1] - b[1])) / d.pinch,
        (a[0] + b[0]) / 2 - box.left,
        (a[1] + b[1]) / 2 - box.top
      )
      return
    }
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return
    d.moved = true
    if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId)
    el.scrollLeft = d.left + d.x - e.clientX
    el.scrollTop = d.top + d.y - e.clientY
  }
  function end(e: React.PointerEvent<HTMLDivElement>) {
    points.current.delete(e.pointerId)
    const next = Array.from(points.current.values())[0]
    if (next)
      Object.assign(drag.current, {
        x: next[0],
        y: next[1],
        left: e.currentTarget.scrollLeft,
        top: e.currentTarget.scrollTop,
        pinch: 0,
      })
  }
  function pick(id: string, locate = false) {
    select(id)
    if (locate) {
      set('')
      filter('all')
      switchView('map')
      center(s.zones[id])
    }
  }
  function favorite(id: string) {
    const next = starred.includes(id) ? starred.filter((z) => z !== id) : [...starred, id]
    save('favorite', next.join(','))
    star(next)
  }
  if (!focus) return <Empty>暂无地域数据</Empty>
  return (
    <section className={'card atlas' + (publicSnap ? ' publicAtlas' : '')}>
      <Title
        icon={MapIcon}
        right={
          <Tabs
            active={view}
            onChange={switchView}
            small
            items={[
              ['map', '舆图'],
              ['list', '列表'],
            ]}
          />
        }
      >
        山河图 <small>{zones.length} 域</small>
      </Title>
      <div className="mapFilters">
        <SearchBox value={query} set={set} placeholder="搜索地域或地貌" />
        <Tabs
          active={tab}
          onChange={filter}
          items={[
            ['all', '全部'],
            ['safe', '安全'],
            ['wild', '荒野'],
            ['fav', '收藏'],
          ]}
          small
        />
      </div>
      {ancient?.note && (
        <Hint>
          {text(ancient.note)}
          {ancient.entry_zone && s.zones[ancient.entry_zone] && (
            <button className="textBtn" onClick={() => pick(ancient.entry_zone, true)}>
              定位入口
            </button>
          )}
        </Hint>
      )}
      {view === 'map' ? (
        <div className="mapStage">
          <div
            className="mapScroll"
            ref={scroller}
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onPointerLeave={end}
            onClickCapture={(e) => {
              if (drag.current.moved && e.detail !== 0) {
                e.preventDefault()
                e.stopPropagation()
              }
            }}
          >
            <div className="mapCanvas" ref={canvas}>
              <svg
                className="mapSvg"
                viewBox="0 0 100 100"
                width={Math.round(size * scale)}
                height={Math.round(size * scale)}
                aria-hidden="true"
              >
                {zones.flatMap((z) =>
                  list(z.neighbors).map((n: Data) => {
                    const b = s.zones[n.id]
                    if (!b) return null
                    const [x, y] = coords(z),
                      [u, v] = coords(b)
                    const q = (c: number) => Math.max(0, Math.min(200, Math.round(c * 2))) / 2
                    return (
                      <line
                        key={z.id + b.id}
                        x1={q(x)}
                        y1={q(y)}
                        x2={q(u)}
                        y2={q(v)}
                        stroke="#236f64"
                        opacity=".35"
                        strokeWidth=".18"
                        strokeDasharray=".7 .7"
                      />
                    )
                  })
                )}
              </svg>
              {zones.map((z) => {
                const [x, y] = coords(z),
                  active = z.id === focus.id,
                  current = z.id === here,
                  on = matches(z)
                const q = (c: number) => Math.max(0, Math.min(200, Math.round(c * 2)))
                const labelled =
                  scale >= 1.5 ||
                  isSafe(z) ||
                  active ||
                  current ||
                  starred.includes(z.id) ||
                  ((query || tab !== 'all') && on) ||
                  z.id === realm?.zone_id ||
                  z.id === ancient?.entry_zone
                return (
                  <button
                    key={z.id}
                    type="button"
                    title={z.name}
                    aria-label={z.name + ' · ' + safety(z)}
                    aria-pressed={active}
                    data-x={q(x)}
                    data-y={q(y)}
                    className={[
                      'point',
                      'pos',
                      current ? 'current' : '',
                      isSafe(z) ? 'safePoint' : '',
                      active ? 'selected' : '',
                      labelled ? 'labelled' : '',
                      !on ? 'dim' : '',
                    ].join(' ')}
                    onClick={() => pick(z.id)}
                  >
                    <i />
                    {labelled && <span>{z.name}</span>}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="mapControls">
            <IconBtn
              icon={Plus}
              label="放大"
              onClick={() => changeZoom(scale + 0.5)}
              disabled={scale >= 3.59}
            />
            <IconBtn
              icon={Minus}
              label="缩小"
              onClick={() => changeZoom(scale - 0.5)}
              disabled={scale <= 1}
            />
            <IconBtn icon={LocateFixed} label="定位" onClick={() => pick(here || 'central_plaza', true)} />
          </div>
          <div className="mapLegend">
            <i />
            安全区 <i />
            荒野{' '}
            {here && (
              <>
                <i />
                我在此
              </>
            )}
          </div>
          {query && (
            <div className="mapMatches scroll">
              {results.length
                ? page.items.map((z) => (
                    <button key={z.id} onClick={() => pick(z.id, true)}>
                      {z.name} · {safety(z)}
                    </button>
                  ))
                : '暂无匹配地域'}
              <Pager state={page} label="搜索翻页" />
            </div>
          )}
        </div>
      ) : (
        <div className="zoneList">
          {page.items.map((z) => (
            <Row
              key={z.id}
              left={<MapPin className={isSafe(z) ? 'ink' : 'rust'} size={17} />}
              name={
                <>
                  {z.name} {z.id === here && <Tag>当前</Tag>}
                </>
              }
              meta={
                safety(z) +
                ' · ' +
                (biome[z.biome] || z.biome) +
                ' · ' +
                (s.zone_counts?.[z.id]?.population ?? '—') +
                ' 人'
              }
              onClick={() => pick(z.id, true)}
              right={
                !publicSnap && z.id !== here ? (
                  <Button kind="tiny" onClick={() => open('travel', { id: z.id })}>
                    看行程
                  </Button>
                ) : (
                  <IconBtn
                    icon={Star}
                    label="收藏"
                    onClick={() => favorite(z.id)}
                    className={starred.includes(z.id) ? 'favorited' : ''}
                  />
                )
              }
            />
          ))}
          {!results.length && <Empty>没有匹配的地域</Empty>}
          <Pager state={page} label="地域翻页" />
        </div>
      )}
      {view === 'map' && (
        <div className="mapChoice">
          <div>
            <div className="inline">
              <strong>{focus.name}</strong>
              <Tag tone={isSafe(focus) ? '' : 'red'}>{safety(focus)}</Tag>
              <IconBtn
                icon={Star}
                className={starred.includes(focus.id) ? 'favorited' : ''}
                label={starred.includes(focus.id) ? '取消收藏' : '收藏地域'}
                onClick={() => favorite(focus.id)}
              />
            </div>
            <small>
              {biome[focus.biome] || focus.biome} · {focus.ring ? '第 ' + focus.ring + ' 环' : '中枢'} · 此地{' '}
              {s.zone_counts?.[focus.id]?.population ?? '—'} 人
            </small>
          </div>
          {publicSnap ? (
            <Button onClick={() => open('details', { title: focus.name, data: focus })}>详情</Button>
          ) : focus.id === here ? (
            <Button onClick={() => go('home')}>回到此间</Button>
          ) : (
            <Button kind="primary" icon={Footprints} onClick={() => open('travel', { id: focus.id })}>
              推演行程
            </Button>
          )}
        </div>
      )}
      {!publicSnap && view === 'map' && (
        <Button kind="link" onClick={() => open('bestiary', { zone: focus.id })}>
          查看{focus.name}的妖兽见闻
        </Button>
      )}
      <div className="mapNote">
        拖动平移，滚轮或双指缩放。底图为示意，标记采用地域坐标。
        {publicSnap ? '访客仅可查看公共信息。' : '行程以服务器推演为准。'}
      </div>
    </section>
  )
}

function Journey({ data }: { data: Data }) {
  const route = usePages(list(data.route), 6)
  return (
    <div className="journey">
      <div className="inline">
        <Tag tone={data.ready ? '' : 'red'}>{data.ready ? '可以出发' : '暂不可直达'}</Tag>
        {(data.stamina_cost ?? data.total_cost ?? data.cost) != null && (
          <b>耗精 {fmt(data.stamina_cost ?? data.total_cost ?? data.cost)}</b>
        )}
      </div>
      {route.items.map((v, i) => (
        <div className="step" key={i}>
          {isSafe(v) ? <ShieldCheck size={16} /> : <MapPin size={16} />}
          <div>
            <strong>{v.name || v.id}</strong>{' '}
            <small>
              {safety(v)}
              {v.cost != null ? ' · ' + v.cost + ' 精' : ''}
            </small>
            {(v.threat || v.warning || v.risk) && (
              <div className="rust">{text(v.threat || v.warning || v.risk)}</div>
            )}
          </div>
        </div>
      ))}
      <Pager state={route} label="行程翻页" />
      {data.note && <p>{text(data.note)}</p>}
      {data.warning && <Hint bad>{text(data.warning)}</Hint>}
      <Raw data={data} label="逐段行程与完整风险" />
    </div>
  )
}
export function Travel({ id }: { id: string }) {
  const { r, game, open, confirm } = useUI()
  const from = r.look.zone.id
  const ancient = r.look.zone?.ancient_realm || r.snap.ancient_realm
  const riftLabel =
    ancient?.paths && typeof ancient.paths === 'object' ? ancient.paths[id] : undefined
  const isRift = id === 'rift' || !!riftLabel
  const { busy, error, value, reload } = useRequest(
    () => game.preview(r.key, 'move', { dest: id }),
    [r.key, from, id]
  )
  const name = riftLabel
      ? text(riftLabel)
      : id === 'rift'
        ? text(ancient?.title, '碎星古境')
        : getZone(r, id),
    risk = isRift || !isSafe(r.snap.zones[id]) || list(value?.route).some((o) => o.safety === 'wild')
  const travel = (dest: string) => {
    confirm({
      path: 'move',
      title: '前往' + name,
      body: { dest },
      successPage: 'home',
      risk: isRift
        ? '古秘境全境荒野，落点随机、可劫杀，境内冲关极险。'
        : risk
          ? '行程可能经过荒野，途中存在遇袭或死亡风险。'
          : undefined,
    })
  }
  return (
    <Dialog
      title={'前往' + name}
      footer={
        <>
          {value?.rest && <Button onClick={() => open('travel', { id: value.rest })}>先看中途落脚点</Button>}
          <Button
            kind="primary"
            icon={Footprints}
            disabled={!value?.ready || (!list(value?.route).length && !isRift)}
            onClick={() => travel(id)}
          >
            准备出发
          </Button>
        </>
      }
    >
      <div className="summaryLine">
        <span>
          {r.look.zone.name} → {name}
        </span>
        <b>当前 {fmt(r.look.me.stamina)} 精</b>
      </div>
      {busy ? (
        <Busy label="推演行程中…" />
      ) : error ? (
        <>
          <Hint bad>{error}</Hint>
          <Button onClick={reload}>重试</Button>
        </>
      ) : (
        value && <Journey data={value} />
      )}
      {(r.look.gathering || r.look.me.cult || r.look.dismantling) && (
        <Hint bad>移步将中断需要留在现场的活动。</Hint>
      )}
      {r.look.combat && <Hint bad>正在交锋。移动会尝试突围，失败可能遭到追击。</Hint>}
    </Dialog>
  )
}
