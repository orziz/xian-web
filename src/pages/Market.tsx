import { useState } from 'react'
import { ChevronRight, Eye, Plus, RefreshCw, ShoppingBasket } from 'lucide-react'
import { type Data, display, fmt, getZone, itemSprite, list, text, tr } from '../model'
import {
  Art,
  Button,
  Busy,
  Dialog,
  Empty,
  Hint,
  IconBtn,
  Row,
  SearchBox,
  Tabs,
  Tag,
  Title,
  Pager,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { Details, Raw } from '../ui/Details'
import { describe, namesFor } from '../names'
import { Picker } from '../actions/Picker'
import { shopGoods, rememberLabel, contractOption, distinguish, proposals } from '../options'

export function Market() {
  const { game, r, open, form } = useUI()
  const [tab, set] = useState('board'),
    [zone, choose] = useState(''),
    [q, filter] = useState('')
  const [trail, turn] = useState<string[]>([''])
  const [mine, own] = useState(false)
  const [area, areas] = useState(false),
    [filterBy, kind] = useState('all')
  const { value, busy, error, reload } = useRequest(
    (signal) =>
      tab === 'board'
        ? game.read(r.key, 'contracts', { zone, mine: mine ? 1 : undefined, cursor: trail.at(-1) }, signal)
        : Promise.resolve({} as Data),
    [r.key, tab, zone, mine, trail, r.logs.length]
  )
  const expires = (o: Data) => Date.parse(String(o.expires_at || '').replace(' ', 'T'))
  const due = (o: Data) => expires(o) > Date.now() && expires(o) - Date.now() <= 3600000
  const orders = list(
    value?.contracts || value?.items || (!mine && !zone && trail.length === 1 ? r.snap.contracts : [])
  )
    .filter(
      (o) =>
        (filterBy === 'all' || o.template === filterBy || (filterBy === 'soon' && due(o))) &&
        JSON.stringify(o).toLowerCase().includes(q.trim().toLowerCase())
    )
    .sort((a, b) => (expires(a) || Infinity) - (expires(b) || Infinity))
  const local = usePages(orders, 7, [tab, zone, q, mine, filterBy, trail.length].join('-'))
  const pending = proposals(r)
  const shops = list(r.look.here.people).filter((o) => o.kind === 'shop')
  const tradePage = usePages(pending, 7),
    shopsPage = usePages(shops, 7)
  return (
    <div className="sectionStack">
      <section className="card pad">
        <Title
          icon={ShoppingBasket}
          right={
            <Button kind="tiny" icon={Eye} onClick={() => open('plan', { plan: 'market' })}>
              行情核算
            </Button>
          }
        >
          坊市
        </Title>
        <div className="buttonRow">
          <Button kind="primary" icon={Plus} onClick={() => form('contract', { action: 'offer' })}>
            发布契约
          </Button>
          <Button onClick={() => form('trade')}>发起面交</Button>
          <Button onClick={() => form('trade', { action: 'offer', soul: true })}>接引残魂</Button>
          <Button onClick={() => form('give')}>交付</Button>
          <Button onClick={() => form('contract', { action: 'accept' })}>选择契约办理</Button>
        </div>
        <Tabs
          active={tab}
          onChange={set}
          items={[
            ['board', '契约集市'],
            ['trade', '面交提案 ' + pending.length],
            ['shop', '本地商号'],
          ]}
        />
        {tab === 'board' ? (
          <>
            <div className="marketFilters">
              <SearchBox value={q} set={filter} placeholder="筛选本页契约" />
              <Button kind="tiny" aria-pressed={area} onClick={() => areas(!area)}>
                {zone ? getZone(r, zone) : '所有地域'}
              </Button>
              <label className="check">
                <input
                  type="checkbox"
                  checked={mine}
                  onChange={(e) => {
                    own(e.target.checked)
                    turn([''])
                  }}
                />
                我的
              </label>
              <IconBtn icon={RefreshCw} label="刷新契约" onClick={reload} />
            </div>
            <div className="filterButtons">
              {['all', 'sell', 'buy', 'auction', 'bounty', 'deliver', 'vow', 'soon'].map((k) => (
                <button type="button" key={k} aria-pressed={filterBy === k} onClick={() => kind(k)}>
                  {k === 'all' ? '全部' : k === 'soon' ? '一小时内到期' : tr(k)}
                </button>
              ))}
            </div>
            {area && (
              <Picker
                f={{ key: 'zone', kind: 'zone', label: '挂牌地' }}
                value={zone}
                set={(z) => {
                  choose(z)
                  turn([''])
                  areas(false)
                }}
              />
            )}
            {busy ? (
              <Busy />
            ) : error ? (
              <Hint bad>{error}</Hint>
            ) : orders.length ? (
              local.items.map((ct) => {
                const t = ct.terms || {},
                  price = t.price ?? t.total_price ?? t.reward ?? ct.escrow_stones
                return (
                  <Row
                    key={ct.id}
                    left={<Tag tone={ct.template === 'buy' ? 'gold' : ''}>{tr(ct.template)}</Tag>}
                    name={
                      text(
                        ct.title_ugc?.text ||
                          t.display_name_ugc?.text ||
                          (t.item_key && describe(t.item_key, namesFor(r))) ||
                          tr(ct.template) + '契约'
                      ) + (t.qty ? ' ×' + t.qty : '')
                    }
                    meta={[
                      getZone(r, ct.delivery_zone || ct.zone_id),
                      ct.status === 'open' ? '在列' : tr(ct.status),
                      ct.expires_at && (due(ct) ? '即将到期 · ' : '到期 ') + ct.expires_at,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    onClick={() => open('contract', { ct })}
                    right={
                      <button className="textBtn" onClick={() => open('contract', { ct })}>
                        {fmt(ct.highest_bid || price)} 石 <ChevronRight size={14} />
                      </button>
                    }
                  />
                )
              })
            ) : (
              <Empty>暂无匹配契约</Empty>
            )}
            <Pager state={local} label="契约翻页" />
            {(trail.length > 1 || !!value?.next_cursor) && (
              <div className="pagination">
                <Button
                  kind="tiny"
                  disabled={busy || trail.length < 2}
                  onClick={() => turn(trail.slice(0, -1))}
                >
                  上一批
                </Button>
                第 {trail.length} 批
                <Button
                  kind="tiny"
                  disabled={busy || !value?.next_cursor || trail.includes(value.next_cursor)}
                  onClick={() => turn([...trail, value!.next_cursor])}
                >
                  下一批
                </Button>
              </div>
            )}
          </>
        ) : tab === 'trade' ? (
          <>
            {!pending.length && <Empty>暂无待处理面交提案</Empty>}
            {tradePage.items.map((t) => (
              <Row
                key={t.id}
                name={t.name}
                meta={
                  describe(t.from || t.party_a || t.from_id || '对方', namesFor(r)) +
                  ' → ' +
                  describe(t.to || t.party_b || t.to_id || '我', namesFor(r))
                }
                onClick={() => open('lookup', { id: t.id })}
                right={
                  <Button
                    kind="tiny"
                    onClick={() =>
                      form('trade', {
                        action: (t.from || t.party_a || t.from_id) === r.id ? 'cancel' : 'accept',
                        trade_id: t.id,
                        heal: t.heal,
                        inscribe: t.inscribe,
                        soul: t.soul,
                      })
                    }
                  >
                    办理
                  </Button>
                }
              />
            ))}
            <Pager state={tradePage} label="提案翻页" />
          </>
        ) : (
          <>
            {shopsPage.items.map((o) => (
              <Row
                key={o.id}
                name={display(o)}
                left={<Art n={9} />}
                meta={o.demeanor}
                onClick={() => open('shop', { o })}
              />
            ))}
            <Pager state={shopsPage} label="商号翻页" />
            {!shops.length && <Empty>本地暂无可见商号</Empty>}
            <Button onClick={() => form('trade', { action: 'npc_buy' })}>选择商号交易</Button>
          </>
        )}
      </section>
    </div>
  )
}
export function Shop({ o }: { o: Data }) {
  const { game, r, form } = useUI()
  const { value, busy, error } = useRequest(
    (signal) => game.read(r.key, 'look', { target: o.id }, signal),
    [r.key, o.id]
  )
  const [q, filter] = useState('')
  const shelf = usePages<Data>(
    distinguish(shopGoods(r, value || {})).filter((o) => (display(o) + o.id).includes(q)),
    7,
    q
  )
  return (
    <Dialog title={display(o)} wide>
      <div className="buttonRow">
        <Button kind="primary" onClick={() => form('trade', { action: 'npc_buy', partner_id: o.id })}>
          购买
        </Button>
        <Button onClick={() => form('trade', { action: 'npc_sell', partner_id: o.id })}>出售</Button>
        {value?.npc_shop?.can_appoint_steward && (
          <Button onClick={() => form('join', { action: 'steward', org_id: o.id })}>任命掌柜</Button>
        )}
        {value?.npc_shop?.can_dismiss_steward && (
          <Button onClick={() => form('join', { action: 'dismiss', org_id: o.id })}>卸任掌柜</Button>
        )}
        {value?.npc_shop?.withdrawable > 0 && (
          <Button onClick={() => form('join', { action: 'withdraw', org_id: o.id })}>提取结余</Button>
        )}
      </div>
      {busy ? (
        <Busy />
      ) : error ? (
        <Hint bad>{error}</Hint>
      ) : (
        <>
          <SearchBox value={q} set={filter} placeholder="搜索商号商品" />
          {shelf.items.map((v) => (
            <Row
              key={v.id}
              name={v.selectionLabel}
              left={<Art n={itemSprite(v)} size={34} />}
              meta={'单价 ' + fmt(v.unit) + ' 石 · 余 ' + fmt(v.qty)}
              right={
                <Button
                  kind="tiny"
                  disabled={v.qty === 0}
                  onClick={() => {
                    rememberLabel(r, v.id, v.selectionLabel)
                    form('trade', {
                      action: 'npc_buy',
                      partner_id: o.id,
                      goods: v.id,
                      goodsType: v.goodsType,
                    })
                  }}
                >
                  买入
                </Button>
              }
            />
          ))}
          <Pager state={shelf} label="商品翻页" />
          {!shelf.items.length && <Empty>没有可见的匹配商品</Empty>}
          <Button kind="link" onClick={() => form('trade', { action: 'npc_sell', partner_id: o.id })}>
            选择行囊物品询价
          </Button>
          <Raw data={value} />
        </>
      )}
    </Dialog>
  )
}
export function Contract({ ct }: { ct: Data }) {
  const { r, form, open } = useUI()
  const mine = ct.creator_id === r.id
  const actions = mine
    ? ['cancel', 'claim', 'settle']
    : ct.template === 'auction'
      ? ['bid', 'claim']
      : ['accept', 'settle', 'claim']
  return (
    <Dialog title={'契约 · ' + tr(ct.template)} wide>
      <div className="buttonRow">
        {actions.map((a) => (
          <Button
            key={a}
            onClick={() => {
              rememberLabel(r, ct.id, contractOption(r, ct).name)
              form('contract', { action: a, contract_id: ct.id, witness: ct.terms?.witness || ct.witness })
            }}
          >
            {tr(a)}
          </Button>
        ))}
        <Button onClick={() => open('plan', { plan: 'market', target: ct.id })}>核算</Button>
        <Button onClick={() => open('lookup', { id: ct.id })}>刷新详情</Button>
      </div>
      <Details data={ct} />
    </Dialog>
  )
}
