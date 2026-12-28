import { ArrowRight, ChevronRight, Flame, Footprints, Globe2, MapPin, Users } from 'lucide-react'
import { Button, Portrait, Tag, Title, Pager, usePages, useUI } from '../ui/controls'
import { type Data, currentZone, fmt, isSafe, person, safety, statusOf, text } from '../model'
import { HealthBar } from '../pages/Health'

function Meter({
  label,
  value,
  max,
  other,
  gold = false,
}: {
  label: string
  value: number
  max?: number
  other?: string
  gold?: boolean
}) {
  const pct = max != null && max > 0 ? Math.max(0, Math.min(100, (100 * value) / max)) : 0
  return (
    <div className={'meter' + (gold ? ' gold' : '')}>
      <div>
        <span>{label}</span>
        <strong>
          {fmt(value)}
          {max != null && <small> / {fmt(max)}</small>}
          {other && <small className="rate">{other}</small>}
        </strong>
      </div>
      {max != null && max > 0 && <progress className="bar" max={100} value={pct} aria-label={label} />}
    </div>
  )
}
export function Profile() {
  const { r, open } = useUI(),
    m = r.look.me
  return (
    <section className="profile">
      <button className="profileHead" onClick={() => open('me')}>
        <Portrait n={r.face} size={66} />
        <div>
          <h2>{person(r)}</h2>
          <span>
            {text(m.realm)}
            <i /> {statusOf(r)}
          </span>
        </div>
        <ChevronRight size={17} />
      </button>
      <div className="meters">
        <Meter label="精力" value={m.stamina} max={m.max_stamina ?? 100} />
        <Meter
          label="修为"
          value={m.qi}
          max={m.qi_max ?? m.qi_cap ?? m.breakthrough_qi}
          other={m.rate_h != null ? (m.rate_h >= 0 ? '+' : '') + fmt(m.rate_h) + '/时' : undefined}
          gold
        />
      </div>
      <div className="statGrid">
        {[
          ['灵石', m.stones],
          ['战力', m.power],
          ['肉身', m.physique],
          ['神识', m.soul_power],
        ].map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <strong>{fmt(v)}</strong>
          </div>
        ))}
      </div>
      <HealthBar compact />
      <button className="profileFoot" onClick={() => open('me')}>
        <i />
        角色详情
        <ChevronRight size={14} />
        <i />
      </button>
    </section>
  )
}
export function Allies() {
  const { game, go, open, switchTo, r } = useUI()
  const page = usePages(game.allies, 5)
  return (
    <section className="card allies">
      <Title
        icon={Users}
        right={
          <button className="textBtn" onClick={() => open('roles')}>
            管理 <ChevronRight size={13} />
          </button>
        }
      >
        我的角色 <small>{game.allies.length}</small>
      </Title>
      <div className="allyList">
        {page.items.map((a) => (
          <button
            type="button"
            key={a.key}
            className={'ally' + (r === a ? ' active' : '')}
            onClick={() => (a === r ? open('me') : switchTo(a.key))}
          >
            <Portrait n={a.face} size={38} />
            <div>
              <strong>
                {person(a)}
                {r === a && <Tag>当前</Tag>}
              </strong>
              <span>
                {currentZone(a)} · {statusOf(a)}
              </span>
            </div>
            <div className="allyRight">
              <span>
                <Flame size={13} />
                {fmt(a.look.me.stamina)}
              </span>
            </div>
          </button>
        ))}
      </div>
      <Pager state={page} label="我的角色翻页" />
      <Button className="full" icon={Users} onClick={() => go('team')}>
        多号指挥
      </Button>
    </section>
  )
}
export function Neighbors() {
  const { r, open, go } = useUI()
  const n = r.look.zone.neighbors
  const rows = Array.isArray(n)
    ? n.map((v) => (typeof v === 'string' ? r.snap.zones[v] || { id: v } : v))
    : Object.entries(n || {}).map(([id, o]) => ({ id, ...(o && typeof o === 'object' ? o : { cost: o }) }))
  const page = usePages<Data>(rows, 5, r.look.zone.id)
  return (
    <section className="card neighbors">
      <Title
        icon={Footprints}
        right={
          <button className="textBtn" onClick={() => go('map')}>
            全部 <ChevronRight size={14} />
          </button>
        }
      >
        附近地域
      </Title>
      {rows.length ? (
        page.items.map((v: Data, i: number) => {
          const id = v.id || v.zone_id,
            z = { ...r.snap.zones[id], ...v }
          return (
            <button className="neighbor" onClick={() => open('travel', { id })} key={id || i}>
              <MapPin size={15} className={isSafe(z) ? 'ink' : 'rust'} />
              <span>{z.name || id}</span>
              {z.cost != null ? <small>{z.cost} 精</small> : <small>{safety(z)}</small>}
              <ChevronRight size={14} />
            </button>
          )
        })
      ) : (
        <Button kind="link" onClick={() => go('map')}>
          打开山河图 <ArrowRight size={14} />
        </Button>
      )}
      <Pager state={page} label="附近地域翻页" />
    </section>
  )
}

export function WorldMeta() {
  const { r, open } = useUI()
  return (
    <button className="worldMeta" onClick={() => open('world')}>
      <Globe2 size={14} />
      <span>{r.demo ? '本地演练' : r.snap.world_time?.split(' ').at(-1) || '正式服'}</span>
      <i />
      {r.demo
        ? '查看正式服'
        : r.snap.population != null
          ? '在世 ' + fmt(r.snap.population) + ' 人'
          : '世界状态'}
      <ChevronRight size={13} />
    </button>
  )
}
