import { Leaf, TriangleAlert } from 'lucide-react'
import { type Data, type Role, fmt, list, text, tr } from '../model'
import { Hint, Line, useUI } from '../ui/controls'

const amount = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined)
const join = (parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' · ')
function harvestText(r: Role, v: unknown) {
  return text(v, '').replace(/\b(pool|beast|it|job|org|pl)_[\w:#-]+/gi, (code, kind) =>
    text(
      [
        ...list(r.look.here.pools),
        ...list(r.look.bag),
        ...list(r.look.here.places),
        ...list(r.look.me.orgs),
      ].find((o) => o.id === code),
      ({ pool: '采点', beast: '妖兽', it: '物品', job: '采集任务', org: '组织', pl: '场所' } as Data)[kind]
    )
  )
}

export function HarvestResult() {
  const { r, open } = useUI()
  const last = r.look.last_harvest
  if (!last || r.look.gathering || last.pending) return null
  const stopped = last.interrupted || last.failed || last.busted
  const data: Data = {}
  const pool = list(r.look.here.pools).find((o) => o.id === last.pool_id)
  const itemText = (it: Data | undefined, qty?: number) => {
    if (!it) return ''
    const key = it.key || it.item_key
    const name = harvestText(
      r,
      it.display_name_ugc ||
        it.display_name ||
        it.name ||
        list(r.look.bag).find((o) => o.id === it.id)?.name ||
        r.snap.item_names?.[key] ||
        (key && tr(key) !== key ? tr(key) : '')
    )
    return (name || (qty != null ? '物品' : '')) + (qty != null ? ' ×' + fmt(qty) : '')
  }
  // A mixed harvest can have a qi-bearing item and a separate ordinary stack.
  // The batch total must not be counted a second time as the first stack.
  const qty = amount(last.item?.gained_qty) ?? (!last.plain_item && !stopped ? amount(last.qty) : undefined)
  const main = itemText(last.item, qty)
  const plain = itemText(last.plain_item, amount(last.plain_item?.gained_qty))
  const note = harvestText(r, last.note)
  const status = last.interrupted ? '中断' : last.empty ? '扑空' : last.busted ? '失手' : last.failed ? '受阻' : ''
  if (status) data.结果 = status
  if (main) data.采得 = main
  if (plain) data.另得 = plain
  if (!stopped && !last.empty && amount(last.qty) != null && (!main || plain)) data.采集总量 = fmt(last.qty) + ' 份'
  if (amount(last.stones_minted) != null) data.所得灵石 = fmt(last.stones_minted) + ' 石'
  if (amount(last.leyline_tithe))
    data.控脉税 = join([fmt(last.leyline_tithe) + ' 石', harvestText(r, last.leyline_org_name)])
  if (amount(last.stored_qi)) data.蕴藏真元 = fmt(last.stored_qi) + ' 点'
  if (amount(last.lost)) data.损伤 = fmt(last.lost) + ' 株'
  if (amount(last.body_gained)) data.炼体积累 = '+' + fmt(last.body_gained)
  if (amount(last.stamina_cost) != null) data.耗费精力 = fmt(last.stamina_cost)
  if (amount(last.fatigue_pct)) data.劳乏加耗 = '+' + fmt(last.fatigue_pct) + '%'
  if (amount(last.stamina_returned)) data.退还精力 = fmt(last.stamina_returned)
  if (amount(last.stock_left) != null) data.采后余量 = fmt(last.stock_left) + ' 份'
  if (note) data.说明 = note
  if (last.beast_ambush?.note) data.妖兽突袭 = harvestText(r, last.beast_ambush.note)
  if (last.trap?.note) data.机关 = harvestText(r, last.trap.note)
  if (!stopped && !Object.keys(data).length) return null
  if (pool?.name) data.采点 = pool.name
  const summary = join([
    status,
    main,
    plain,
    data.所得灵石 && '灵石 +' + fmt(last.stones_minted),
    data.退还精力 && '退还 ' + data.退还精力 + ' 精力',
  ])
  const brief = summary || note || data.妖兽突袭 || data.机关 || data.采集总量 || data.采点
  return (
    <div className="tasks" aria-live="polite">
      <button type="button" onClick={() => open('details', { title: '上次采集', data })}>
        {stopped ? <TriangleAlert size={16} /> : <Leaf size={16} />}
        <span>上次采集{brief ? ' · ' + brief : ''}</span>
        <strong>详情 ›</strong>
      </button>
    </div>
  )
}

export function HarvestPreview({ body }: { body: Data }) {
  const { r } = useUI()
  const p = list(r.look.here.pools).find((o) => o.type === 'resource' && o.id === body.target_id)
  if (!p) return null
  const trip = p.one_trip,
    qty = amount(body.qty),
    stock = amount(p.stock),
    stamina = amount(r.look.me.stamina)
  const work = amount(p.work_sec),
    unit = amount(trip?.work_cost) ?? amount(p.stamina_per_unit)
  const seconds = work != null && qty != null ? work * qty : undefined
  const spend = unit != null && qty != null ? unit * qty : undefined
  const back = amount(trip?.return_cost),
    deadline = amount(p.remaining_min)
  const shelter = text(trip?.shelter, '')
  const facts = join([
    stock != null && '剩 ' + fmt(stock) + ' 份',
    !!amount(p.next_unit_sec) && '约 ' + fmt(p.next_unit_sec) + ' 秒后补货',
    deadline != null && '约 ' + fmt(deadline) + ' 分钟后消散',
  ])
  const yieldInfo = join([
    amount(p.stone_yield) != null &&
      (amount(p.expected_stone_yield) != null
        ? '满成色约 ' +
          fmt(p.stone_yield) +
          ' 石 / 单次预计 ' +
          fmt(p.expected_stone_yield) +
          ' 石（成色 ' +
          fmt(p.readiness_pct) +
          '%，税前）'
        : '下份约 ' + fmt(p.stone_yield) + ' 灵石（税前）'),
    !!p.qi_sign && '可能采得蕴有真元的物品',
  ])
  const time = join([
    work != null && fmt(work) + ' 秒/份',
    seconds != null && qty !== 1 && '共约 ' + fmt(seconds) + ' 秒',
    !!work && (r.demo ? '演练立即结算' : '离场会中断'),
  ])
  const cost = join([
    unit != null && '每份 ' + fmt(unit),
    spend != null && qty !== 1 && '本次约 ' + fmt(spend),
    back != null &&
      '回' +
        (r.snap.zones[shelter]?.name || (/[\u3400-\u9fff]/.test(shelter) ? shelter : '城')) +
        '约 ' +
        fmt(back),
    (unit != null || back != null) && stamina != null && '现有 ' + fmt(stamina),
  ])
  const warnings: string[] = []
  if (stock != null && qty != null && qty > stock)
    warnings.push('采点余量不足，还差 ' + fmt(qty - stock) + ' 份。')
  if (seconds != null && deadline != null && seconds >= deadline * 60) warnings.push('采点可能在完工前消散。')
  if (trip?.warning) warnings.push(harvestText(r, trip.warning))
  if (spend != null && stamina != null && spend > stamina)
    warnings.push('采集精力还差 ' + fmt(spend - stamina) + '。')
  else if (!trip?.warning && back != null && spend != null && stamina != null && back + spend > stamina)
    warnings.push('采完后回城预计还差 ' + fmt(back + spend - stamina) + ' 精力。')
  if (p.disturbs) warnings.push(join(['可能惊动最强兽群', p.disturbs !== true && harvestText(r, p.disturbs)]))
  if (!facts && !yieldInfo && !time && !cost && !warnings.length) return null
  return (
    <>
      {facts && <Line label="采点现况">{facts}</Line>}
      {yieldInfo && <Line label="可能收获">{yieldInfo}</Line>}
      {time && <Line label="采集用时">{time}</Line>}
      {cost && <Line label="精力预算">{cost}</Line>}
      {!!warnings.length && (
        <Hint bad>
          {warnings.map((warning, i) => (
            <div key={i}>{warning}</div>
          ))}
        </Hint>
      )}
    </>
  )
}
