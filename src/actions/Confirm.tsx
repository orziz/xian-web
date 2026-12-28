import { useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { type Command, type Report, errText, fmt, list, person, text, withoutSecrets } from '../model'
import { fields } from './fields'
import { translate } from './verbs'
import { fieldLines } from '../receipts'
import {
  Button,
  Busy,
  Dialog,
  Hint,
  Line,
  Portrait,
  Tag,
  Pager,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { Details, Raw } from '../ui/Details'
import { labels } from '../ui/labels'
import { namesFor, fieldText, describe } from '../names'
import { review } from '../review'
import { Bill } from '../pages/EstateDesk'
import { HarvestPreview } from '../pages/Harvest'

function Checklist({
  field,
  value,
  label,
  names,
}: {
  field: string
  value: any
  label: string
  names: Map<string, string>
}) {
  const rows =
    field === 'target_id'
      ? String(value)
          .split(',')
          .map((id) => describe(id, names))
      : (Array.isArray(value) ? value.map((o) => [o.item_id, o.qty]) : Object.entries(value)).map(([id, n]) =>
          fieldText('mats', { [id]: n }, names)
        )
  const page = usePages(rows, 6)
  return (
    <Line label={label}>
      {page.items.join('、')}
      <Pager state={page} label={label + '核对翻页'} />
    </Line>
  )
}
export function Confirm({ cmd }: { cmd: Command }) {
  const { game, r, back, go, close, notify } = useUI()
  const [pending, wait] = useState(false),
    [out, set] = useState<Report>(),
    [ack, agree] = useState(false)
  const guard = useRef(false)
  const zone = useRef(r.look.zone.id)
  const isDanger = !!cmd.risk
  const npc = cmd.path === 'trade' && ['npc_buy', 'npc_sell'].includes(cmd.body.action)
  const check = useRequest((signal) => review(game, r, cmd, signal), [r.key, cmd])
  const quote = useRequest(
    async (signal) => {
      const b = cmd.body
      if (!npc || r.demo) return null
      const shop = await game.read(r.key, 'look', { target: b.partner_id }, signal)
      const buying = b.action === 'npc_buy'
      const key = buying ? b.item_key : list(r.look.bag).find((i) => i.id === b.item_id)?.key
      const lot = list(shop.npc_lots).find((o) => (o.id || o.item_id) === b.item_id)
      const bid = shop.npc_lot_bids?.[b.item_id] ?? shop.npc_bids?.[key]
      const unit = buying ? (lot?.unit ?? shop.npc_shop?.sell_prices?.[key]) : bid?.unit
      const limit = buying ? (lot?.qty ?? shop.npc_stock?.[key]) : bid?.demand
      if (limit != null && b.qty > limit)
        throw new Error('数量超出商号当前可交易的 ' + limit + ' 份，请返回调整。')
      if (!Number.isSafeInteger(unit) || unit <= 0)
        throw new Error('商号未对该货报价，请检查商号、货种或原件。')
      return { unit, total: unit * b.qty, limit }
    },
    [r.key, cmd]
  )
  const send = async () => {
    if (guard.current || out || check.busy || check.error) return
    guard.current = true
    wait(true)
    try {
      if (zone.current !== r.look.zone.id) throw new Error('位置已改变，请重新核对操作。')
      if (npc && !r.demo && !quote.value) throw new Error('未取得正式报价。')
      const res = await game.execute(
        r.key,
        quote.value ? { ...cmd, body: { ...cmd.body, expected_unit: quote.value.unit } } : cmd
      )
      if (res.data?.forming || fieldLines(res.data).length) {
        set(res)
        return
      }
      if (
        res.ok &&
        (res.battleReceipt || r.look.combat || res.data?.round_report || res.data?.beast_ambush?.combat) &&
        ['fight', 'move', 'use'].includes(cmd.path)
      ) {
        go('combat')
        if (!res.battleReceipt) notify(res.message)
        return
      }
      if (res.ok && cmd.successPage) {
        go(cmd.successPage)
        notify(res.message)
        return
      }
      if (res.ok && cmd.path === 'say') {
        close()
        notify(res.message)
        return
      }
      set(res)
    } catch (e) {
      set({ key: r.key, ok: false, message: errText(e) })
    } finally {
      wait(false)
      guard.current = false
    }
  }
  const clean = withoutSecrets(cmd.body)
  const names = namesFor(r, game.allies)
  const specs = fields(cmd.path, cmd.body)
  const more = Object.keys(clean).filter(
    (k) =>
      !['action', 'mode', 'channel', 'kind', 'preview'].includes(k) &&
      !(cmd.estimate && k === 'mats') &&
      !(k === 'mats' && !Object.keys(clean[k]).length) &&
      !(Array.isArray(clean[k]) && !clean[k].length && k !== 'perms')
  )
  return (
    <Dialog
      title={out ? (out.ok ? '操作回执' : out.unknown ? '回执待核对' : '操作未完成') : '确认操作'}
      locked={pending}
      footer={
        out ? (
          <>
            {r.look.combat && <Button onClick={() => go('combat')}>查看战场</Button>}
            {!out.ok && <Button onClick={back}>返回检查</Button>}
            <Button kind="primary" onClick={close}>
              完成
            </Button>
          </>
        ) : (
          <>
            <Button disabled={pending} onClick={back}>
              取消
            </Button>
            <Button
              kind={isDanger ? 'danger' : 'primary'}
              loading={pending}
              disabled={check.busy || !!check.error || (isDanger && !ack) || (npc && !r.demo && !quote.value)}
              onClick={send}
              icon={Check}
            >
              {r.demo ? '确认演练' : '确认执行'}
            </Button>
          </>
        )
      }
    >
      <div className="author">
        <Portrait n={r.face} size={46} />
        <div>
          <strong>
            {person(r)} · {cmd.title}
          </strong>
          <small>
            {r.look.me.realm} · {r.look.zone.name}
          </small>
        </div>
        <Tag tone={r.demo ? 'gold' : ''}>{r.demo ? '演练' : '正式服'}</Tag>
      </div>
      {out ? (
        <>
          <Hint bad={!out.ok}>{out.message}</Hint>
          {out.data && <Details data={out.data} />}
        </>
      ) : (
        <>
          {r.demo && <p className="note">演练只作用于本页示例，不向正式服发送操作。</p>}
          {more.map((k) => {
            const v = clean[k]
            const label = specs.find((f) => f.key === k)?.label || labels[k] || '补充信息'
            if (['mats', 'my_items', 'want_items'].includes(k) || (k === 'target_id' && v.includes(',')))
              return <Checklist key={k} field={k} label={label} value={v} names={names} />
            const human =
              k === 'limit' && v === -1
                ? '不限'
                : k === 'name' && cmd.body.kind === 'manage'
                  ? describe(v, names)
                  : fieldText(k, v, names)
            return (
              <Line label={label} key={k}>
                {human}
              </Line>
            )
          })}
          {cmd.path === 'say' && <Line label="频道">{translate(cmd.body.channel)}</Line>}
          {cmd.estimate && <Bill values={cmd.body} />}
          {cmd.path === 'take' && <HarvestPreview body={cmd.body} />}
          {check.busy ? (
            <Busy label="正在核对…" />
          ) : check.error ? (
            <>
              <Hint bad>{check.error}</Hint>
              <Button onClick={check.reload}>重新核对</Button>
            </>
          ) : (
            check.value && <Details raw={false} data={check.value} />
          )}
          {npc &&
            !r.demo &&
            (quote.busy ? (
              <Busy label="正在向商号询价…" />
            ) : quote.error ? (
              <>
                <Hint bad>{quote.error}</Hint>
                <Button onClick={quote.reload}>重新询价</Button>
              </>
            ) : (
              quote.value && (
                <Hint>
                  单价 {quote.value.unit} 石，共 {quote.value.total} 石。当前可交易 {fmt(quote.value.limit)}{' '}
                  份。价格变化将中止交易。
                </Hint>
              )
            ))}
          {cmd.path === 'move' && (r.look.gathering || r.look.me.cult) && (
            <Hint bad>移步会中断当前活动。</Hint>
          )}
          {isDanger && (
            <>
              <Hint bad>{cmd.risk}</Hint>
              <label className="check caution">
                <input type="checkbox" checked={ack} onChange={(e) => agree(e.target.checked)} />
                已核对执行角色、目标及后果
              </label>
            </>
          )}
          <Raw data={clean} label="查看指令参数" />
        </>
      )}
    </Dialog>
  )
}
export function BreakPreview({ cmd }: { cmd: Command }) {
  const { r, game, confirm } = useUI()
  const { value, busy, error } = useRequest(() => game.preview(r.key, 'train', cmd.body), [r.key])
  const prep = value?.prep
  const risks = [prep?.lethal_risk && '可能殒命', prep?.expiry_risk && '可能寿尽'].filter(Boolean).join('、')
  const reason =
    !value || r.demo
      ? ''
      : !prep
        ? '未取得完整冲关预演。'
        : prep.at_max
          ? '已达境界上限。'
          : prep.trial
            ? Object.keys(cmd.body.mats || {}).length
              ? ''
              : '追加灵髓请先投料。'
            : !value.at_bottleneck
              ? '修为圆满后方可冲关。'
              : (prep.requires_essence ?? prep.reference > 0) && !prep.essence
                ? '请先投入灵髓。'
                : ''
  return (
    <Dialog
      title="突破预演"
      wide
      footer={
        <Button
          kind="primary"
          onClick={() => confirm(risks ? { ...cmd, risk: risks + '。' + text(prep.line, '') } : cmd)}
          disabled={!value || !!reason}
        >
          继续核对
        </Button>
      }
    >
      {busy ? (
        <Busy />
      ) : error ? (
        <Hint bad>{error}</Hint>
      ) : (
        <>
          {prep?.line && (
            <Hint bad={!!risks}>
              {risks && risks + ' · '}
              {text(prep.line)}
            </Hint>
          )}
          {reason && <Hint bad>{reason}</Hint>}
          <Details data={value} />
        </>
      )}
    </Dialog>
  )
}
