import { useState } from 'react'
import { Eye } from 'lucide-react'
import { type Data, errText, getQty, list } from '../model'
import { parseMats } from '../commands'
import { Button, Dialog, Hint, Tabs, useUI } from '../ui/controls'
import { Details } from '../ui/Details'
import { namesFor, describe } from '../names'
import { Picker } from './Picker'
import { Materials } from './Ingredients'

export function Planner({ initial }: { initial: Data }) {
  const { r, game, open } = useUI()
  const [plan, choose] = useState(initial.plan || 'train')
  const [input, set] = useState<string>(initial.target || '')
  const [result, show] = useState<Data>(),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const [mats, pick] = useState<Data>(initial.mats || {})
  const spec: Record<string, [string, string, string]> = {
    move: ['行程', 'zone', '留空查询可达范围'],
    train: ['修炼', 'training', '可多选功法与装备，留空按当前配置估算'],
    fight: ['猎妖', 'beast', '可选择当地兽群'],
    make: ['造物', 'key', '选取品种或在下方配料'],
    market: ['坊市', 'market', '选择一个品种，或点选一至两张契约'],
  }
  async function run() {
    wait(true)
    show(undefined)
    fail('')
    try {
      const target = input.trim().replaceAll('，', ',')
      if (plan === 'market' && !target) throw new Error('请先指定商品或契约。')
      if (plan === 'move' && target && r.snap.zones[target]) {
        open('travel', { id: target })
        return
      }
      const facts = await game.read(r.key, 'look', {
        plan,
        ...(['train', 'move', 'market'].includes(plan) && target ? { target } : {}),
      })
      if (facts.plan !== plan) throw new Error('当前服务器没有返回这项推演。')
      if (plan === 'make') {
        const counts = Object.keys(mats).length ? mats : target.includes(':') ? parseMats(target) : {}
        const names = namesFor(r)
        const check = Object.entries(counts).map(([id, n]) =>
          id.startsWith('@')
            ? { 引灵: describe(id + ':' + n, names) }
            : {
                材料: describe(id, names),
                需要: n,
                随身可见: getQty(r.look, id),
                缺口: Math.max(0, Number(n) - getQty(r.look, id)),
              }
        )
        show({
          ...(check.length ? { 所选材料库存核对: check } : target ? { 选定目标: target } : {}),
          ...facts,
        })
      } else if (plan === 'fight' && target) {
        const pool = list(r.look.here.pools).find((o) => o.id === target)
        show({ 所选兽群: pool || target, ...facts })
      } else show(facts)
    } catch (e) {
      fail(errText(e))
    } finally {
      wait(false)
    }
  }
  return (
    <Dialog
      title="行动推演"
      wide
      footer={
        <Button icon={Eye} kind="primary" loading={busy} onClick={run}>
          开始推演
        </Button>
      }
    >
      <p className="note">
        只读查询。修炼、行程与行情使用服务端结果。造物附加可见库存核对，猎妖结合本地兽群观察。
      </p>
      <fieldset disabled={busy}>
        <Tabs
          items={Object.entries(spec).map(([k, v]) => [k, v[0]])}
          active={plan}
          onChange={(k) => {
            choose(k)
            set('')
            show(undefined)
            fail('')
          }}
        />
        <Picker
          f={{ key: 'target', kind: spec[plan][1], label: spec[plan][0] + '目标', hint: spec[plan][2] }}
          value={input}
          set={(v) => {
            set(v)
            show(undefined)
          }}
        />
        {plan === 'make' && (
          <Materials
            path="make"
            value={mats}
            set={(v) => {
              pick(v)
              show(undefined)
            }}
          />
        )}
      </fieldset>
      {error && <Hint bad>{error}</Hint>}
      {result && <Details data={result} />}
    </Dialog>
  )
}
