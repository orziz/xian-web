import { useState } from 'react'
import { ArrowDownUp, Eye, FlaskConical, HandCoins, Package } from 'lucide-react'
import {
  type Data,
  display,
  fmt,
  itemSprite,
  classify,
  list,
  placeSprite,
  text,
  tr,
  seedFace,
} from '../model'
import {
  Art,
  Button,
  Copy,
  Dialog,
  Empty,
  Hint,
  Portrait,
  SearchBox,
  Tabs,
  Tag,
  Title,
  Pager,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { Details, Forming, Raw } from '../ui/Details'
import { translate } from '../actions/verbs'
import { distinguish } from '../options'

export function Bag() {
  const { r, form, open, go, target } = useUI()
  const { opts } = useUI()
  const [tab, choose] = useState(opts.tab || '全部'),
    [q, set] = useState(''),
    [sort, change] = useState(false)
  const bag = distinguish(list(r.look.bag))
  const visible = bag.filter(
    (b) =>
      (display(b) + b.name + b.id + (b.key || '')).toLowerCase().includes(q.trim().toLowerCase()) &&
      (tab === '全部' || (tab === '装备中' && b.eq) || tab === classify(b))
  )
  if (sort) visible.sort((a, b) => b.qty - a.qty)
  const page = usePages(visible, 12, tab + q + sort)
  return (
    <div className="sectionStack">
      <section className="card pad">
        <Title
          icon={Package}
          right={
            <Button kind="tiny" icon={FlaskConical} onClick={() => go('make')}>
              去造物
            </Button>
          }
        >
          随身行囊 <small>{bag.length} 批</small>
        </Title>
        <Forming data={r.look.forming} />
        <div className="bagSearch">
          <SearchBox value={q} set={set} placeholder="搜索物品名称或品种" />
          <Button kind="tiny" icon={ArrowDownUp} onClick={() => change(!sort)}>
            {sort ? '数量优先' : '默认顺序'}
          </Button>
        </div>
        <Tabs
          active={tab}
          onChange={choose}
          items={['全部', '装备中', '材料', '丹药', '器物', '符阵', '典籍', '灵宠']}
        />
        <div className="bagGrid">
          {page.items.map((b) => (
            <button
              key={b.id}
              className={'itemCell' + (b.eq ? ' equipped' : '')}
              onClick={() => target(b, 'item')}
              title={b.selectionLabel}
            >
              {b.eq ? <em>装备</em> : b.bound ? <em>绑定</em> : null}
              <Art n={itemSprite(b)} size={57} />
              <strong>{b.selectionLabel}</strong>
              <small>
                × {fmt(b.qty)}
                {b.condition != null ? ' · ' + b.condition + '%' : ''}
              </small>
            </button>
          ))}
        </div>
        <Pager state={page} label="行囊翻页" />
        {!visible.length && <Empty>{bag.length ? '没有匹配的物品' : '行囊暂无可见物品'}</Empty>}
        <div className="buttonRow">
          <Button onClick={() => form('use')}>使用物品</Button>
          <Button onClick={() => form('give')}>交付</Button>
          <Button onClick={() => open('lookup', { id: r.id })}>查看自身</Button>
        </div>
      </section>
      <section className="card pad">
        <Title icon={HandCoins}>灵石</Title>
        <div className="numbers">
          {[
            ['合计', r.look.me.stones],
            ['流通', Math.max(0, r.look.me.stones - (r.look.me.starter_stones || 0))],
            ['赠石', r.look.me.starter_stones || 0],
          ].map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <b>{fmt(v)}</b>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
const qualityName: Record<string, string> = {
  normal: '普通',
  common: '普通',
  fine: '优良',
  good: '良品',
  poor: '粗制',
  rare: '珍稀',
  epic: '史诗',
  legendary: '传说',
  perfect: '完美',
  excellent: '上品',
}
function Appraisal({ item }: { item: Data }) {
  const { r, game } = useUI()
  const { value, error, busy, reload } = useRequest(
    (signal) => game.read(r.key, 'look', { target: item.id }, signal),
    [r.key, item.id]
  )
  const v = { ...item, ...(value?.item || value || {}) }
  const a = v.authenticity
  const fake = a === false || a === 'fake' || a === 'counterfeit'
  const label = fake
    ? '赝品'
    : a === true || a === 'genuine' || a === 'authentic'
      ? '真品'
      : v.inspected
        ? '真伪未显'
        : '未鉴'
  const props = v.meta?.props || v.props || {}
  const colors: Record<string, string> = {
    metal: '#bc9650',
    wood: '#468c75',
    water: '#4a87a2',
    fire: '#c76746',
    earth: '#9e7852',
  }
  const values = Object.keys(colors).map((key) => props[key] ?? props[tr(key)])
  const max = Math.max(1, ...values.map((v) => Math.abs(Number(v)) || 0))
  return (
    <>
      <div className="buttonRow">
        <Tag>{classify(v)}</Tag>
        <Tag tone="gold">{qualityName[v.quality] || '品阶未显'}</Tag>
        <Tag tone={fake ? 'red' : ''}>{label}</Tag>
        {!!v.eq && <Tag>已装备</Tag>}
        {!!v.bound && <Tag>绑定</Tag>}
        {v.element && <Tag>{tr(v.element)}</Tag>}
      </div>
      <div className="itemStats">
        {[
          ['灵值', v.meta?.val ?? v.val],
          ['战力', v.meta?.power ?? v.power],
          ['完好度', v.condition],
        ].map(([k, x]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>
              {fmt(x)}
              {k === '完好度' && x != null ? '%' : ''}
            </strong>
          </div>
        ))}
      </div>
      {values.some((v) => v != null) ? (
        <div className="properties">
          {Object.keys(colors).map((key, i) => (
            <div key={key}>
              <span>{tr(key)}</span>
              <progress
                className={'propBar prop-' + key}
                max={100}
                value={Math.min(100, Math.max(0, (Math.abs(Number(values[i]) || 0) * 100) / max))}
                aria-label={tr(key)}
              />
              <strong>{fmt(values[i])}</strong>
            </div>
          ))}
        </div>
      ) : (
        <p className="note">{busy ? '正在查看物性…' : '尚无可见的五行物性。可通过探查鉴识进一步了解。'}</p>
      )}
      {error && (
        <Hint bad>
          {error}{' '}
          <button type="button" className="textBtn" onClick={reload}>
            重试
          </button>
        </Hint>
      )}
      {v.meta?.effects && <Details raw={false} data={{ effects: v.meta.effects }} />}
      <Raw data={value} label="物件资料" />
    </>
  )
}
export function ObjectInfo({ o, type }: { o: Data; type: string }) {
  const { r, form, go, open, confirm, game } = useUI(),
    id = o.id
  const isPerson = type === 'person',
    isPlace = type === 'place',
    isItem = type === 'item'
  const action = (label: string, fn: () => void, primary = false) => (
    <Button key={label} kind={primary ? 'primary' : ''} onClick={fn}>
      {label}
    </Button>
  )
  const fight = (mode: string) => action(translate(mode), () => form('fight', { mode, target_id: id }))
  const inspect = action('探查鉴识', () => form('look', { target: id }))
  return (
    <Dialog title={display(o)} wide>
      <div className="author">
        {isPerson ? (
          <Portrait n={o.face ?? seedFace(id)} size={54} />
        ) : (
          <Art n={isPlace ? placeSprite(o) : type === 'beast' ? 12 : itemSprite(o)} size={60} />
        )}
        <div>
          <strong>
            {isItem
              ? display(o)
              : o.kind
                ? tr(o.kind)
                : type === 'pool'
                  ? '采集点'
                  : type === 'beast'
                    ? '妖兽'
                    : o.objectType}{' '}
            {o.qty != null ? ' ×' + o.qty : ''}
          </strong>
          {game.technical && <small className="selectable">{id}</small>}
        </div>
        <Copy value={id} label="复制编号" />
      </div>
      {isItem && <Appraisal item={o} />}
      {o.note && <p>{text(o.note)}</p>}
      <div className="buttonRow">
        <Button icon={Eye} onClick={() => open('lookup', { id })}>
          查看详情
        </Button>
        {isItem && (o.kind === 'deed' || o.key === 'land_deed') && (
          <>
            {action('地块分布图', () => go('org', { plot: o.deed?.plot_id }), true)}
            {action('交付', () => form('give', { item_id: id }))}
            {action('挂卖', () => form('contract', { action: 'offer', template: 'sell', item_id: id }))}
          </>
        )}
        {isItem && o.kind !== 'deed' && o.key !== 'land_deed' && (
          <>
            {action(o.eq ? '卸下' : '使用', () => form('use', { item_id: id, mode: 'auto' }), true)}
            {!o.eq && action('装备', () => form('use', { item_id: id, mode: 'equip' }))}
            {action('投入造物', () => go('make', { mats: { [id]: 1 } }))}
            {action('交付', () => form('give', { item_id: id }))}
            {action('挂卖', () => form('contract', { action: 'offer', template: 'sell', item_id: id }))}
          </>
        )}
        {isPerson && (
          <>
            {o.kind === 'shop' && action('商号买卖', () => open('shop', { o }), true)}
            {action('私信', () =>
              go('chat', {
                channel: 'dm',
                to: o.steward_id || id,
                toName: o.steward_id ? o.steward_name : o.name,
              })
            )}
            {action('面交', () => form('trade', { action: 'offer', partner_id: id }))}
            {action('交付', () => form('give', { target_id: id }))}
            {fight('guard')}
            {fight('spar')}
            {action('其他斗法', () => form('fight', { target_id: id }))}
          </>
        )}
        {isPlace && (
          <>
            {o.kind !== 'stele' &&
              action(
                '进入',
                () => confirm({ path: 'move', title: '进入' + display(o), body: { dest: id } }),
                true
              )}
            {action('管理', () => form('build', { kind: 'manage', name: id }))}
            {action('存入', () => form('give', { target_id: id }))}
            {action('提取', () => form('take', { target_id: id }))}
            {fight('guard')}
            {o.kind === 'stele' && action('誊写', () => form('make', { mode: 'copy', route: id }))}
          </>
        )}
        {type === 'pool' && (
          <>
            {action('采集', () => form('take', { target_id: id }), true)}
            {fight('spar')}
          </>
        )}
        {type === 'beast' && (
          <>
            {action('妖兽图鉴', () => open('bestiary', { id, zone: r.look.zone.id }))}
            {action('推演风险', () => open('plan', { plan: 'fight', target: id }), true)}
            {fight('hunt')}
            {fight('tame')}
            {fight('siphon')}
            {fight('seize')}
          </>
        )}
        {type === 'ground' &&
          (o.objectType === '地块'
            ? action('地块分布图', () => go('org', { plot: id }))
            : action(o.objectType === '阵法' ? '撤阵' : '拾取', () =>
                form('take', { target_id: id, qty: o.qty || 1 })
              ))}
        {inspect}
      </div>
      {!isItem && <Details data={o} />}
    </Dialog>
  )
}
