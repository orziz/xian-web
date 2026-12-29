import { useEffect, useState } from 'react'
import { ChevronRight, Compass, Layers, Search, Sparkles, Wind, X } from 'lucide-react'
import {
  Art,
  Button,
  Empty,
  Hint,
  IconBtn,
  Portrait,
  Row,
  SearchBox,
  Tabs,
  Title,
  Pager,
  usePages,
  useUI,
} from '../ui/controls'
import { type Data, display, fmt, getZone, itemSprite, list, placeSprite, seedFace, text, tr } from '../model'
import { describe, namesFor } from '../names'
import { land, stones } from '../estate'
import { HarvestResult } from './Harvest'
import { Scene } from './Scene'
import { Allies } from '../shell/Sidebar'

export function Tasks() {
  const { r, game, go, open, confirm } = useUI(),
    l = r.look,
    z = l.zone,
    m = l.me
  const [now, set] = useState(Date.now())
  const hasTimer = !!(l.gathering || l.combat || l.dismantling || l.preparing_org)
  useEffect(() => {
    if (!hasTimer) return
    const t = setInterval(() => set(Date.now()), 1000)
    return () => clearInterval(t)
  }, [hasTimer])
  const value = (v: any) =>
    v != null && Number.isFinite(+v)
      ? ' · 剩余 ' + Math.max(Math.ceil(+v - (now - r.updated) / 1000), 0) + ' 秒'
      : ''
  const rows: [string, any, string, () => void][] = []
  if (l.combat)
    rows.push([
      '交锋中 · 第 ' +
        l.combat.round +
        ' 轮' +
        (r.battleUntil
          ? ' · 剩余 ' + Math.max(0, Math.ceil((r.battleUntil - now) / 1000)) + ' 秒'
          : value(l.combat.remaining)),
      l.combat,
      '应战',
      () => go('combat'),
    ])
  if (z.inside)
    rows.push([
      '室内 · ' + (list(l.here.places).find((p) => p.id === z.inside)?.name || text(z.inside)),
      z,
      '离开',
      () => confirm({ path: 'move', body: { dest: 'out' }, title: '离开场所' }),
    ])
  if (m.cult)
    rows.push([
      '正在打坐 · 移步将收功',
      m.cult,
      '收功',
      () => confirm({ path: 'train', title: '结束打坐', body: { action: 'stop' } }),
    ])
  if (l.gathering)
    rows.push([
      '采集中 · 离场会中断' + value(l.gathering.remaining),
      l.gathering,
      '查看',
      () => open('details', { title: '采集进度', data: l.gathering }),
    ])
  if (m.guarding)
    rows.push([
      '正在护卫 ' +
        describe(
          Array.isArray(m.guarding) ? m.guarding.join(',') : text(m.guarding),
          namesFor(r, game.allies)
        ),
      m,
      '解除',
      () => confirm({ path: 'fight', title: '解除护卫', body: { mode: 'guard', target_id: 'stop' } }),
    ])
  if (m.body_dead) rows.push(['残魂状态 · 请谨慎处理身后事', m, '查看', () => open('me')])
  if (z.phenomenon)
    rows.push(['异象 · ' + text(z.phenomenon), z, '详情', () => open('details', { title: '异象', data: z })])
  for (const [k, label] of [
    ['forming', '造物定形中'],
    ['preparing_org', '立宗中'],
    ['dismantling', '拆迁中'],
  ]) {
    if (l[k] && (!Array.isArray(l[k]) || l[k].length))
      rows.push([
        label + value(l[k].remaining),
        l[k],
        '详情',
        () => open('details', { title: label, data: k === 'forming' ? { forming: l[k] } : l[k] }),
      ])
  }
  if (m.trial)
    rows.push(['正在冲关', m.trial, '详情', () => open('details', { title: '冲关', data: m.trial })])
  if (l.intuition)
    rows.push([
      '识海 · ' + text(l.intuition),
      l.intuition,
      '查看',
      () => open('details', { title: '识海直觉', data: l.intuition }),
    ])
  const page = usePages(rows, 5)
  return rows.length ? (
    <>
      <div className="tasks">
        {page.items.map(([message, , label, action]) => (
          <button key={message} onClick={action}>
            <Wind size={16} />
            <span>{message}</span>
            <strong>{label} ›</strong>
          </button>
        ))}
      </div>
      <Pager state={page} label="当前事务翻页" />
    </>
  ) : null
}
function Nearby() {
  const { r, form, open, target, confirm, go } = useUI(),
    l = r.look,
    h = l.here
  const [tab, setTab] = useState('place'),
    [q, set] = useState(''),
    [search, show] = useState(false)
  const pools = list(h.pools)
  const groups: [string, string, Data[]][] = [
    ['place', '场所', list(h.places)],
    ['person', '修士', list(h.people)],
    ['pool', '采集', pools.filter((p) => p.type === 'resource')],
    ['beast', '妖兽', pools.filter((p) => p.type !== 'resource')],
    [
      'ground',
      '其他',
      [
        ...list(h.ground).map((o) => ({ ...o, objectType: '物品' })),
        ...list(h.arrays).map((o) => ({ ...o, objectType: '阵法' })),
        ...land(r).sites.map((o) => ({ ...o, objectType: '地块' })),
      ],
    ],
  ]
  const rows = groups
    .find((g) => g[0] === tab)![2]
    .filter((p) => (display(p) + p.id + (p.kind || '')).toLowerCase().includes(q.trim().toLowerCase()))
  const page = usePages(rows, 6, tab + q + r.look.zone.id)
  return (
    <section className="card nearby">
      <Title
        icon={Compass}
        right={
          <div className="inline">
            <IconBtn
              icon={search ? X : Search}
              label={search ? '收起搜索' : '搜索周边'}
              onClick={() => {
                show(!search)
                set('')
              }}
            />
            <Button kind="tiny" icon={Sparkles} onClick={() => form('look')}>
              探查
            </Button>
          </div>
        }
      >
        此地周遭
      </Title>
      {search && <SearchBox value={q} set={set} />}
      <Tabs
        active={tab}
        onChange={setTab}
        items={groups.map(([id, label, v]) => [
          id,
          <>
            {label}
            <small>{v.length}</small>
          </>,
        ])}
      />
      <div className="nearList scroll">
        {!rows.length && (
          <Empty
            extra={
              !q && ['pool', 'beast'].includes(tab) ? (
                <Button kind="link" onClick={() => open('plan', { plan: 'move' })}>
                  查看可达地域
                </Button>
              ) : undefined
            }
          >
            {q
              ? '没有匹配的结果'
              : (
                  {
                    place: '此地暂无可见场所',
                    person: '暂未看见其他修士',
                    pool: '此地未发现可采集资源',
                    beast: '附近暂无可见妖兽',
                    ground: '暂无散落物品、阵法或地块',
                  } as Data
                )[tab]}
          </Empty>
        )}
        {page.items.map((o, i) => {
          const inspect = () => (o.objectType === '地块' ? go('org', { plot: o.id }) : target(o, tab))
          const isPlace = tab === 'place',
            isPerson = tab === 'person'
          const art = isPerson ? (
            <Portrait n={o.face ?? seedFace(o.id)} size={43} />
          ) : (
            <Art
              n={
                isPlace
                  ? placeSprite(o)
                  : tab === 'beast'
                    ? 12
                    : tab === 'pool' && o.stone_yield != null
                      ? 5
                      : itemSprite(o)
              }
              size={44}
            />
          )
          const meta = (
            isPlace
              ? [
                  tr(o.kind),
                  o.entry_policy && tr(o.entry_policy),
                  o.gate_broken ? '门已破' : '',
                  o.building_rem_min ? '在建 ' + o.building_rem_min + ' 分' : '',
                  o.fee_bps ? o.fee_bps / 100 + '% 费率' : '',
                  o.target_zone_id ? '通往' + getZone(r, o.target_zone_id) : '',
                ]
              : isPerson
                ? [
                    o.realm,
                    o.kind === 'shop' ? '商号' : '',
                    o.demeanor || o.aura,
                    o.gathering ? '采集中' : '',
                  ]
                : tab === 'ground'
                  ? [
                      o.objectType,
                      o.qty && '×' + o.qty,
                      o.objectType === '地块' && (o.tier === 'owned' ? '已持契' : '契价 ' + stones(o.price)),
                    ]
                  : [
                      '余 ' + fmt(o.stock) + (o.max != null ? '/' + o.max : ''),
                      tab === 'pool' && o.stone_yield != null
                        ? o.expected_stone_yield != null
                          ? '预计 ' + fmt(o.expected_stone_yield) + ' 石（成色 ' + fmt(o.readiness_pct) + '%）'
                          : '下份约 ' + fmt(o.stone_yield) + ' 石'
                        : '',
                      o.work_sec && o.work_sec + ' 秒/份',
                      o.stamina_cost != null ? o.stamina_cost + ' 精/份' : '',
                      o.scattered ? '受惊暂匿' : '',
                      o.threat,
                      o.disturbs ? '可能遇袭' : '',
                      o.qi_sign ? '灵光隐现' : '',
                    ]
          )
            .filter(Boolean)
            .map((x) => text(x))
            .join(' · ')
          let btn = ['查看', inspect] as [string, () => void]
          if (isPlace) {
            if (o.kind === 'stele') btn = ['阅碑', () => open('lookup', { id: o.id })]
            else if (o.entry_policy !== 'private' && l.zone.inside !== o.id && o.kind !== 'garden')
              btn = [
                '进入',
                () => confirm({ title: '进入' + display(o), path: 'move', body: { dest: o.id } }),
              ]
          } else if (isPerson)
            btn =
              o.kind === 'shop'
                ? ['交易', () => open('shop', { o })]
                : ['私信', () => go('chat', { channel: 'dm', to: o.id, toName: o.name })]
          else if (o.objectType === '地块') btn = ['看地', inspect]
          else if (tab === 'pool')
            btn = [!o.place_id && o.stock === 0 ? '搜寻' : '采集', () => form('take', { target_id: o.id })]
          else if (tab === 'beast') btn = ['猎妖', () => form('fight', { mode: 'hunt', target_id: o.id })]
          return (
            <Row
              key={o.id + '-' + i}
              left={art}
              name={display(o)}
              meta={meta}
              onClick={inspect}
              right={
                <>
                  <Button
                    kind="tiny"
                    onClick={btn[1]}
                    disabled={(tab === 'beast' || (tab === 'pool' && !!o.place_id)) && o.stock === 0}
                  >
                    {btn[0]}
                  </Button>
                  <IconBtn label={'查看' + display(o)} icon={ChevronRight} onClick={inspect} />
                </>
              }
            />
          )
        })}
      </div>
      <Pager state={page} label="周遭翻页" />
      <div className="nearFoot">
        <button onClick={() => open('lookup', { id: '' })}>
          <Layers size={15} />
          完整观测
        </button>
        <button onClick={() => open('lookup', { manual: true })}>
          <Search size={15} />
          查找对象
        </button>
      </div>
    </section>
  )
}
export function Home() {
  const { r, go, open } = useUI()
  const realm = r.snap.active_secret_realm
  const ancient = r.look.zone?.ancient_realm || r.snap.ancient_realm
  const riftPaths =
    ancient?.paths && typeof ancient.paths === 'object'
      ? (Object.entries(ancient.paths) as [string, string][])
      : []
  const atGate = !riftPaths.length && !!ancient?.entry && r.look.zone.id === ancient.entry_zone
  return (
    <div className="sectionStack">
      <Scene />
      <Tasks />
      <HarvestResult />
      {ancient?.note && (
        <Hint>
          <div>{text(ancient.note)}</div>
          {riftPaths.length > 0 ? (
            <div className="buttonRow">
              {riftPaths.map(([dest, label]) => (
                <Button key={dest} kind="tiny" onClick={() => open('travel', { id: dest })}>
                  前往{text(label)}
                </Button>
              ))}
            </div>
          ) : atGate ? (
            <div className="buttonRow">
              <Button kind="tiny" onClick={() => open('travel', { id: String(ancient.entry) })}>
                预估进入{text(ancient.title, '碎星古境')}
              </Button>
            </div>
          ) : ancient.entry_zone ? (
            <button className="textBtn" onClick={() => go('map', { id: ancient.entry_zone })}>
              在山河图查看入口
            </button>
          ) : null}
        </Hint>
      )}
      {realm && (
        <Hint>
          秘境「{text(realm.title)}」现于{text(realm.zone_name)}，余约 {fmt(realm.remaining_min)} 分钟。
          <button className="textBtn" onClick={() => go('map', { id: realm.zone_id })}>
            在山河图查看
          </button>
        </Hint>
      )}
      <Nearby />
      <div className="mobileOnly">
        <Allies />
      </div>
    </div>
  )
}
