import { useState } from 'react'
import {
  BookOpen,
  ChevronRight,
  Map as MapIcon,
  MessagesSquare,
  PanelTopOpen,
  ShieldCheck,
  Swords,
  TriangleAlert,
} from 'lucide-react'
import { Art, Button, Dialog, Portrait, Tabs, Pager, usePages, useUI } from '../ui/controls'
import { type Data, type Role, currentZone, display, fmt, isSafe, list, person, safety, text } from '../model'
import { command } from '../commands'

function shortcut(path: string, body: Data, r: Role, title: string) {
  return { ...command(path, body, r), title }
}
function ActionRow() {
  const { r, go, open, form, confirm } = useUI()
  const cult = r.look.me.cult
  const actions: [string, number, () => void][] = [
    [
      cult ? '收功' : '打坐',
      0,
      () =>
        confirm(shortcut('train', { action: cult ? 'stop' : 'meditate' }, r, cult ? '结束打坐' : '打坐吐纳')),
    ],
    ['研习', 1, () => form('train', { action: 'study' })],
    ['淬体', 3, () => form('train', { action: 'temper' })],
    ['造物', 2, () => go('make')],
    ['突破', 6, () => form('train', { action: 'breakthrough' })],
    ['推演', 15, () => open('plan', { plan: 'train' })],
  ]
  return (
    <div className="actions">
      {actions.map(([label, n, action]) => (
        <button type="button" key={label} onClick={action}>
          <Art n={n} size={42} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}
function Landscape({ zone }: { zone: Data }) {
  const type = ['market', 'port', 'town'].includes(zone.biome)
    ? 'town'
    : isSafe(zone) || ['plaza', 'ruins', 'workshop', 'altar'].includes(zone.biome)
      ? 'township'
      : 'woods'
  return <div className={'landscape ' + type} aria-hidden="true" />
}
export function Panorama() {
  const { r, go, open, target } = useUI()
  const l = r.look,
    z = l.zone,
    h = l.here
  const [clear, hide] = useState(false),
    [tab, set] = useState('all')
  const records = [
    ...list(h.places).map((o) => ({ o, kind: 'place' })),
    ...list(h.pools).map((o) => ({ o, kind: o.type === 'resource' ? 'pool' : 'beast' })),
    ...list(h.people).map((o) => ({ o, kind: 'person' })),
    ...list(h.ground).map((o) => ({ o, kind: 'ground' })),
  ]
  const pages = usePages(
    records.filter((x) => tab === 'all' || x.kind === tab),
    6,
    tab + z.id
  )
  return (
    <Dialog title={currentZone(r)} panorama>
      <div className={'vista' + (clear ? ' pure' : '')}>
        <Landscape zone={{ ...r.snap.zones[z.id], ...z }} />
        <button className="viewToggle" onClick={() => hide(!clear)}>
          {clear ? '显示标记' : '纯净赏景'}
        </button>
        {!clear && (
          <>
            <div className="viewBadge">
              <Portrait n={r.face} size={40} />
              <div>
                <b>{person(r)}</b>
                <small>
                  {safety(z)} · 精力 {fmt(l.me.stamina)}
                </small>
              </div>
            </div>
            {pages.items.map(({ o, kind }, i) => (
              <button type="button" className={'pin spot s' + i} key={o.id} onClick={() => target(o, kind)}>
                <span>{display(o)}</span>
                <i />
              </button>
            ))}
            {!pages.total && <span className="noSpots">此地暂无可见目标</span>}
          </>
        )}
      </div>
      {!clear && (
        <div className="viewActions">
          <Tabs
            items={['all', 'place', 'person', 'pool', 'beast', 'ground'].map((k, i) => [
              k,
              ['全部', '场所', '修士', '采集', '妖兽', '散落'][i],
            ])}
            active={tab}
            onChange={set}
          />
          <Pager state={pages} label="场景翻页" />
          <div className="buttonRow">
            <Button icon={MapIcon} onClick={() => go('map')}>
              山河图
            </Button>
            <Button icon={Swords} onClick={() => go('combat')}>
              斗法
            </Button>
            <Button icon={BookOpen} onClick={() => open('bestiary', { zone: z.id })}>
              妖兽图鉴
            </Button>
            <Button icon={MessagesSquare} onClick={() => go('chat', { channel: 'dm' })}>
              私信
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
export function Scene() {
  const { r, go, open, target } = useUI(),
    l = r.look,
    z = l.zone,
    zone = { ...r.snap.zones[z.id], ...z }
  const pins = [
    ...list(l.here.places).map((o) => ({ o, kind: 'place' })),
    ...list(l.here.pools).map((o) => ({ o, kind: o.type === 'resource' ? 'pool' : 'beast' })),
  ].slice(0, 3)
  const count = r.snap.zone_counts?.[z.id]?.population
  return (
    <section className="sceneCard card">
      <div className="scene">
        <Landscape zone={zone} />
        <div className="sceneHead">
          <div className="landMeta">
            <span className={'safe ' + (isSafe(z) || z.protected ? '' : 'wild')}>
              {isSafe(z) || z.protected ? <ShieldCheck size={14} /> : <TriangleAlert size={14} />}
              {safety(z)}
            </span>
            {z.qi_feel && <span>灵气{text(z.qi_feel)}</span>}
          </div>
          <button
            type="button"
            className="zoneName"
            onClick={() => open('details', { title: z.name, data: z })}
          >
            <h1>{currentZone(r)}</h1>
            <ChevronRight size={17} />
          </button>
          <div className="zoneDetail">
            {zone.ring != null && <span>{zone.ring === 0 ? '中枢' : zone.ring + ' 环'}</span>}
            {count != null && <span>此地 {count} 人</span>}
          </div>
        </div>
        {pins.map(({ o, kind }, i) => (
          <button type="button" className={'pin p' + i} key={o.id} onClick={() => target(o, kind)}>
            <span>{display(o)}</span>
            <i />
          </button>
        ))}
        <button className="sceneMap" onClick={() => go('map')}>
          <MapIcon size={16} />
          山河图 <ChevronRight size={14} />
        </button>
        <button
          className="sceneView"
          title="查看完整风景"
          aria-label="查看完整风景"
          onClick={() => open('scene')}
        >
          <PanelTopOpen size={17} />
          <span>全景</span>
        </button>
      </div>
      <ActionRow />
    </section>
  )
}
