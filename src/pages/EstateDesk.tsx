import { useState } from 'react'
import {
  Check,
  ChevronRight,
  Clock3,
  Compass,
  House,
  Landmark,
  MapPinned,
  RefreshCw,
  ScrollText,
} from 'lucide-react'
import { type Data, type Role, fmt, itemSprite, text, tr, currentZone, safety, errText } from '../model'
import { Art, Button, Dialog, Empty, Hint, Pager, Tag, Title, usePages, useUI } from '../ui/controls'
import {
  type Site,
  amount,
  budget,
  circulation,
  deficit,
  land,
  societies,
  stones,
  structures,
} from '../estate'
import { BuildingArt } from './BuildingArt'

type View = ReturnType<typeof land>
type Quote = ReturnType<typeof budget>
const tierName = (s: Site) =>
  s.tier === 'standard'
    ? '普通地'
    : s.tier === 'prime'
      ? '黄金地'
      : s.tier === 'owned'
        ? s.org
          ? '组织地契'
          : '我的地契'
        : '地块'
const duration = (s?: number) =>
  s == null
    ? '待查'
    : s === 0
      ? '即时'
      : (s >= 60 ? Math.floor(s / 60) + ' 分 ' : '') + (s % 60 ? (s % 60) + ' 秒' : '')
const gap = (n?: number, unit = '') => (n == null ? '待核对' : n ? '还差 ' + fmt(n) + unit : '充足')
const feeText = (s?: Site) => (s?.fee === 0 ? '免地价' : '地价 ' + stones(s?.fee))
function siteNote(s: Site) {
  return [
    s.qi != null && '聚灵 +' + s.qi + '%',
    s.def != null && '防御 +' + s.def,
    s.tier === 'standard' && s.count != null && '余 ' + s.count + ' 块',
  ]
    .filter(Boolean)
    .join(' · ')
}
function SitesMap({
  sites,
  selected,
  select,
}: {
  sites: Site[]
  selected?: Site
  select: (id: string) => void
}) {
  return (
    <div className="sitesMap" role="group" aria-label="地块分布图">
      <svg className="parcelPaths" aria-hidden="true" viewBox="0 0 450 260" preserveAspectRatio="none">
        <path
          d="M0 112 Q63 93 142 127 T295 125 T450 146 M146 0 Q183 46 142 127 T164 260 M306 0 Q277 52 295 125 T287 260"
          stroke="#fff9de"
          strokeWidth="7"
          fill="none"
          opacity=".72"
        />
        <path
          d="M0 112 Q63 93 142 127 T295 125 T450 146 M146 0 Q183 46 142 127 T164 260 M306 0 Q277 52 295 125 T287 260"
          stroke="#916e3e"
          strokeDasharray="3 4"
          fill="none"
          opacity=".75"
        />
      </svg>
      {sites.map((s) => {
        const checked = s.id === selected?.id
        return (
          <button
            type="button"
            key={s.id}
            className={'sitePin ' + s.tier}
            aria-pressed={checked}
            onClick={() => select(s.id)}
          >
            <i>
              {checked ? <Check size={14} /> : s.tier === 'prime' ? '金' : s.tier === 'owned' ? '契' : '地'}
            </i>
            <strong>{s.name}</strong>
            <span>
              {s.vacant === false
                ? '已占用'
                : s.tier === 'owned'
                  ? s.vacant
                    ? '持契免地价'
                    : '待核实'
                  : s.tier === 'standard'
                    ? '契 ' + stones(s.price)
                    : stones(s.price)}
            </span>
          </button>
        )
      })}
      <small>按地类示意 · 无实测坐标</small>
    </div>
  )
}

function SelectedSite({ site: s }: { site: Site }) {
  const { r, form, game } = useUI()
  const missing = deficit(s.price, circulation(r.look.me)),
    owned = s.tier === 'owned'
  return (
    <div className="siteBill" aria-live="polite">
      <div className="rowBetween">
        <div>
          <b>{s.name}</b>{' '}
          {s.tier !== 'standard' && <Tag tone={s.tier === 'prime' ? 'gold' : ''}>{tierName(s)}</Tag>}
        </div>
        <small>{siteNote(s)}</small>
      </div>
      {game.technical && <small>{s.id}</small>}
      {s.vacant === false ? (
        <p>地上已有产业，无法再次购地或独立动土。</p>
      ) : (
        <>
          <div>
            <span>直接建造</span>
            <strong>{feeText(s)}</strong>
            <small>另付工料</small>
          </div>
          {!owned && (
            <div>
              <span>只买地契</span>
              <strong>{stones(s.price)}</strong>
              <small className={missing ? 'rust' : ''}>{gap(missing, ' 石')}</small>
            </div>
          )}
          <div className="rowBetween">
            <div>
              <span>空置日税</span>
              <b>{stones(s.tax)}</b>
            </div>
            {!owned && (
              <Button
                kind="primary"
                icon={ScrollText}
                onClick={() => form('build', { kind: 'plot', plot_id: s.id })}
              >
                购买地契
              </Button>
            )}
            {owned && <Tag>{s.vacant ? '可直接建造' : '需核实空置状态'}</Tag>}
          </div>
        </>
      )}
    </div>
  )
}

function planValues(r: Role, s: Site | undefined, kind: string): Data {
  if (kind === 'extension' || kind === 'greenhouse')
    return { kind: kind === 'greenhouse' ? 'garden' : 'room', parent_id: r.look.zone.inside }
  if (kind === 'stele') return { kind }
  return { kind, plot_id: s?.id, org_id: s?.org }
}
function Catalogue({ view, site }: { view: View; site?: Site }) {
  const { r, form } = useUI()
  const options = Object.keys(structures).filter((k) => view.plans[k])
  if (view.extension) options.splice(2, 0, 'extension', ...(view.plans.garden ? ['greenhouse'] : []))
  const page = usePages(options, 6, r.look.zone.id)
  return (
    <section className="catalogue" id="catalogue">
      <Title icon={House} right={<small>选建筑看工料</small>}>
        营建图册
      </Title>
      <p className="siteIntro">
        {site?.name || '未选地块'} · {site?.fee != null ? '已含动土地价' : '可先看工料'} · 无需先买地契
      </p>
      {!options.length && <Empty>尚未取得此地的建筑工料表，刷新后再试。</Empty>}
      <div className="planGrid">
        {page.items.map((id) => {
          const values = planValues(r, site, id)
          const q = budget(r, values, view),
            kind = values.kind
          const short = q.rows?.filter((m) => m.missing).length
          const label = id === 'extension' ? '接建静室' : id === 'greenhouse' ? '接建温室药圃' : tr(kind)
          const reason = q.extra
            ? '共用母室地契'
            : kind === 'stele'
              ? '不占地'
              : kind === 'hall' && !values.org_id
                ? '组织专属'
                : !site
                  ? '待选址'
                  : site.vacant === false
                    ? '请另选空地'
                    : q.total == null
                      ? '待核价'
                      : ''
          const status =
            reason ||
            (q.missing
              ? '差 ' + stones(q.missing)
              : short
                ? '缺 ' + short + ' 种材料'
                : q.missing == null || !q.rows || q.rows.some((m) => m.missing == null)
                  ? '库存待查'
                  : '工料齐备')
          return (
            <button type="button" className="planTile" key={id} onClick={() => form('build', values)}>
              <BuildingArt kind={kind} />
              <div>
                <strong>
                  {label}
                  <ChevronRight size={14} />
                </strong>
                <b>{q.total == null ? '工费 ' + stones(q.work) : stones(q.total)}</b>
                <small className={reason ? '' : short || q.missing ? 'rust' : 'ink'}>{status}</small>
              </div>
            </button>
          )
        })}
      </div>
      <Pager state={page} label="建筑翻页" />
    </section>
  )
}

export function Estate() {
  const { r, game, opts, notify, open } = useUI()
  const view = land(r),
    zone = r.look.zone
  const [selected, select] = useState<string>(opts.plot || '')
  const [busy, wait] = useState(false)
  const order = (s: Site) =>
    s.id === opts.plot
      ? 0
      : s.tier === 'owned' && s.vacant
        ? 1
        : s.vacant === false
          ? 4
          : s.tier === 'owned'
            ? 3
            : 2
  const rows = view.sites.slice().sort((a, b) => order(a) - order(b))
  const page = usePages(rows, 6, zone.id + '-' + rows.length)
  const site =
    page.items.find((s) => s.id === selected) || page.items.find((s) => s.vacant !== false) || page.items[0]
  const refresh = async () => {
    wait(true)
    try {
      if ((await game.sync(r.key, 'org')) && !r.look.estateError) notify('已刷新地块与行囊。')
    } catch (e) {
      notify(errText(e), true)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="estateTop">
        <div>
          <b>
            <MapPinned size={17} /> {currentZone(r)}
          </b>
          <Tag>{safety(zone)}</Tag>
          {r.demo && <Tag tone="gold">演练价格</Tag>}
        </div>
        <div>
          <strong>流通 {fmt(circulation(r.look.me))} 石</strong>
          <small>赠石 {fmt(r.look.me.starter_stones ?? 0)} 不计入</small>
          <Button kind="link" icon={RefreshCw} loading={busy} onClick={refresh}>
            刷新
          </Button>
        </div>
      </div>
      {r.look.estateError && <Hint bad>完整观测未成功，已列出当前可见资料。{text(r.look.estateError)}</Hint>}
      <div className="estateDesk">
        <section>
          <Title
            icon={Compass}
            right={
              <div className="inline">
                <Button kind="tiny" onClick={() => open('vacancies')}>
                  各地余量
                </Button>
                <Button
                  kind="tiny"
                  className="jumpPlans"
                  onClick={(e) =>
                    e.currentTarget
                      .closest('.estateDesk')
                      ?.querySelector('.catalogue')
                      ?.scrollIntoView({ block: 'start' })
                  }
                >
                  看建筑
                </Button>
              </div>
            }
          >
            地块分布图
          </Title>
          <div className="siteStats">
            <span>
              普通余 <b>{fmt(view.std)}</b>
            </span>
            <span>
              黄金余 <b>{fmt(view.prime)}</b>
            </span>
            <span>
              已占 <b>{fmt(view.other)}</b>
            </span>
            <span>
              共 <b>{fmt(view.total)}</b> 块
            </span>
          </div>
          {rows.length ? (
            <>
              <SitesMap sites={page.items} selected={site} select={select} />
              <Pager state={page} label="地块翻页" />
            </>
          ) : (
            <Empty>
              {view.free === 0 || view.total === 0 ? '此地暂无可购空地' : '未返回可选地块，请刷新观测'}
            </Empty>
          )}
          {site && <SelectedSite site={site} />}
          <p className="estateNote">
            {zone.safety === 'wild' && '荒野空地不护身，须在场施工。'}
            普通地只展示当前可选的一块。仅留地才需单买地契。
          </p>
        </section>
        <Catalogue view={view} site={site} />
      </div>
    </>
  )
}

export function Vacancies() {
  const { r, open } = useUI(),
    v = land(r)
  const rows = [
    { id: r.look.zone.id, n: v.std },
    ...Object.entries(v.vacancies || {})
      .filter(([id]) => id !== r.look.zone.id)
      .map(([id, n]) => ({ id, n: amount(n) })),
  ].map((o) => ({ ...o, z: r.snap.zones[o.id] || Object.values(r.snap.zones).find((z) => z.name === o.id) }))
  const page = usePages(rows, 6, r.look.zone.id)
  const points = page.items.filter((o) => Number.isFinite(o.z?.x) && Number.isFinite(o.z?.y))
  const [id, choose] = useState(r.look.zone.id)
  const active = page.items.find((o) => o.id === id) || page.items[0]
  const norm = (key: 'x' | 'y', value: number) => {
    const values = points.map((o) => o.z[key]),
      min = Math.min(...values),
      max = Math.max(...values)
    return max === min ? 50 : 16 + (68 * (value - min)) / (max - min)
  }
  const markers: { left: number; top: number }[] = []
  for (const o of points) {
    const left = norm('x', o.z.x),
      y = norm('y', o.z.y)
    const top = [0, -16, 16, -32, 32, -48, 48, -64, 64]
      .map((d) => y + d)
      .find(
        (t) =>
          t >= 7 && t <= 93 && !markers.some((m) => Math.abs(m.left - left) < 32 && Math.abs(m.top - t) < 14)
      )
    markers.push({ left, top: top ?? y })
  }
  return (
    <Dialog title="各地普通空地" wide>
      <p className="note">本地及已知安全区余量。到达当地后可查看地价和黄金地。</p>
      {points.length > 1 && (
        <div className="regionSites">
          {points.map((o, i) => (
            <button
              type="button"
              key={o.id}
              className="pos"
              data-x={Math.max(0, Math.min(200, Math.round(markers[i].left * 2)))}
              data-y={Math.max(0, Math.min(200, Math.round(markers[i].top * 2)))}
              aria-pressed={active === o}
              onClick={() => choose(o.id)}
            >
              {o.z.name}
              <b>{fmt(o.n)}</b>
            </button>
          ))}
        </div>
      )}
      {page.items.map((o) => (
        <div key={o.id} className={'vacancyRow' + (o === active ? ' current' : '')}>
          <button onClick={() => choose(o.id)}>
            {o.z?.name || o.id} · 余 {fmt(o.n)} 块
          </button>
          {o.z?.id === r.look.zone.id ? (
            <Tag>所在地</Tag>
          ) : (
            o.z && (
              <Button kind="tiny" onClick={() => open('travel', { id: o.z.id })}>
                看行程
              </Button>
            )
          )}
        </div>
      ))}
      <Pager state={page} label="各地余量翻页" />
      {rows.length === 1 && (
        <Hint>{v.vacancies ? '暂无其他安全区空地。' : '本次观测没有提供其他地域的空地余量。'}</Hint>
      )}
    </Dialog>
  )
}

function MaterialRows({ rows, label }: { rows: Quote['rows']; label: string }) {
  const page = usePages(rows || [], 4, JSON.stringify(rows?.map((o) => o.key)))
  if (!rows) return <Hint>工料表暂缺，材料需求待查。</Hint>
  if (!rows.length) return <p className="note">无需材料</p>
  return (
    <>
      <div className="costTable" role="table" aria-label={label}>
        <div role="row">
          <span role="columnheader">{label}</span>
          <span role="columnheader">需要</span>
          <span role="columnheader">持有</span>
          <span role="columnheader">还差</span>
        </div>
        {page.items.map((o) => (
          <div key={o.key} role="row">
            <span role="cell">
              <Art n={itemSprite(o.item)} size={27} />
              {o.name}
            </span>
            <b role="cell">{fmt(o.need)}</b>
            <span role="cell">{fmt(o.have)}</span>
            <b role="cell" className={o.missing ? 'rust' : 'ink'}>
              {o.missing == null ? '待查' : o.missing || '已齐'}
            </b>
          </div>
        ))}
      </div>
      <Pager state={page} label={label + '翻页'} />
    </>
  )
}

export function Bill({ values: b, preview = false }: { values: Data; preview?: boolean }) {
  const { r, game } = useUI()
  const q = budget(r, b),
    s = q.site
  const price = q.buy ? '地契价' : q.extra ? '共用地契' : b.kind === 'stele' ? '不占地' : '地价'
  const title = q.buy
    ? '购买地契'
    : q.extra
      ? b.kind === 'garden'
        ? '接建温室药圃'
        : '接建静室'
      : tr(b.kind)
  return (
    <div className="estimate">
      {preview && (
        <div className="buildShow">
          <BuildingArt kind={b.kind} />
          <div>
            <strong>{q.buy ? q.label : title}</strong>
            <span>
              {q.buy
                ? siteNote(s!) || '保留空地，日后凭契建造'
                : q.extra
                  ? '沿用母室的产权与地契'
                  : structures[b.kind]}
            </span>
            <small>
              {currentZone(r)} · {q.buy && s ? tierName(s) : q.label}
            </small>
          </div>
        </div>
      )}
      <div className="totalCost">
        <div>
          <span>{q.buy ? '购买地契' : '动土合计'}</span>
          <strong>{stones(q.total)}</strong>
          <b className={q.missing ? 'rust' : 'ink'}>{gap(q.missing, ' 石')}</b>
        </div>
        <div>
          <span>
            {price} {stones(q.landCost)}
            {!q.buy && ' ＋ 工费 ' + stones(q.work)}
          </span>
        </div>
        <div>
          <span>{q.payer}</span>
          <b>持有 {stones(q.funds)}</b>
          {!q.publicFunds && !!r.look.me.starter_stones && (
            <small>另有赠石 {fmt(r.look.me.starter_stones)}</small>
          )}
        </div>
        <div>
          {q.buy ? (
            '空置日税 ' + stones(q.tax)
          ) : (
            <>
              <span>
                {q.extra ? '增加日维护' : '基础日维护'} {stones(q.upkeep)}
              </span>
              <span>
                <Clock3 size={13} /> 工期 {q.extra && b.kind === 'garden' ? '约 ' : ''}
                {duration(q.seconds)}
              </span>
            </>
          )}
        </div>
      </div>
      {q.extra && b.kind === 'garden' && (
        <p className="estateNote">药圃与接建工料合计，免地价。用两株真种，接建不能用绑定赠品。</p>
      )}
      {!q.buy && (
        <>
          <MaterialRows rows={q.rows} label="所需材料" />
          {q.selected && (
            <>
              <p className="note">上表为标准配方，以下为实际指定的全部投料。替代品由服务器判定。</p>
              <MaterialRows rows={q.selected} label="自选投料" />
            </>
          )}
          {r.look.more?.bag > 0 && <Hint bad>未取得完整行囊，库存与缺口待核对。</Hint>}
        </>
      )}
      {q.problem && <Hint bad>{q.problem}</Hint>}
      {q.publicFunds && (
        <p className="estateNote">产权归组织，公库付石，须有营建权。{!q.buy && '建材由你提供。'}</p>
      )}
      {q.buy && <p className="estateNote">仅购买空地契。若准备现在建造，直接选建筑即可。</p>}
      {!q.buy && r.look.zone.safety === 'wild' && !!q.seconds && <Hint bad>荒野施工须留在现场。</Hint>}
      {game.technical && s && <small>{s.id}</small>}
    </div>
  )
}

export function Ownership({ values: v, set }: { values: Data; set: (v: Data) => void }) {
  const { r } = useUI(),
    items = societies(r),
    page = usePages(items, 4)
  const s = land(r).sites.find((o) => o.id === v.plot_id)
  if (v.parent_id || s?.tier === 'owned' || (!items.length && v.kind !== 'hall')) return null
  return (
    <div className="ownership">
      <span>
        <Landmark size={15} /> 产权与出资
      </span>
      <div className="choices" role="group" aria-label="产权与出资">
        {v.kind !== 'hall' && (
          <button type="button" aria-pressed={!v.org_id} onClick={() => set({ ...v, org_id: '' })}>
            个人
          </button>
        )}
        {page.items.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={v.org_id === o.id}
            onClick={() => set({ ...v, org_id: o.id })}
          >
            {o.name} · {o.permission === false ? '无营建权' : stones(o.funds)}
          </button>
        ))}
        {!items.length && <small>未加入可选组织</small>}
      </div>
      <Pager state={page} label="产权组织翻页" />
    </div>
  )
}
