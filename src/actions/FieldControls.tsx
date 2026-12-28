import { useState } from 'react'
import { type Data, fmt, list } from '../model'
import { type FieldSpec, defaults, fields } from './fields'
import { verbs, translate, rights, modeLabel } from './verbs'
import { Field, Hint, Tabs, Choices, useUI } from '../ui/controls'
import { TradeRequest } from './TradeRequest'
import { Picker } from './Picker'
import { Materials, Medium, PageRange, Proportions } from './Ingredients'

export function Control({
  f,
  value,
  set,
  org,
  context,
  path,
}: {
  f: FieldSpec
  value: any
  set: (v: any, option?: Data) => void
  org?: string
  context: Data
  path: string
}) {
  const label = f.label + (f.required ? ' *' : '')
  switch (f.kind) {
    case 'select':
      return (
        <Choices
          label={label}
          tip={f.hint}
          items={[...(!f.required ? [''] : []), ...(f.choices || [])].map((k) => [
            k,
            k ? translate(k) : '不指定',
          ])}
          active={value ?? ''}
          onChange={set}
        />
      )
    case 'perms': {
      const current = (value || '').split(',').filter(Boolean)
      return (
        <div className="field wide">
          <span>{label}</span>
          <div className="choices">
            {Object.entries(rights).map(([k, title]) => (
              <button
                type="button"
                aria-pressed={current.includes(k)}
                key={k}
                onClick={() =>
                  set(
                    (current.includes(k) ? current.filter((v: string) => v !== k) : [...current, k]).join(',')
                  )
                }
              >
                {title}
              </button>
            ))}
          </div>
          <small>{f.hint}</small>
        </div>
      )
    }
    case 'check':
      return (
        <label className="check">
          <input type="checkbox" checked={!!value} onChange={(e) => set(e.target.checked)} />
          {f.label}
        </label>
      )
    case 'area':
      return (
        <Field name={label} tip={f.hint} wide>
          <textarea
            rows={3}
            required={f.required}
            value={value ?? ''}
            onChange={(e) => set(e.target.value)}
          />
        </Field>
      )
    case 'pages':
      return <PageRange value={value} set={set} />
    case 'shape':
      return <Proportions value={value} set={set} />
    case 'medium':
      return <Medium value={value} set={set} fight={path === 'fight'} />
    case 'mats':
    case 'items':
      return (
        <Materials
          path={path}
          context={context}
          value={value}
          set={set}
          label={f.label}
          allowDeeds={f.kind === 'items'}
        />
      )
    case 'wanted':
      return (
        <TradeRequest
          key={context.partner_id || ''}
          partner={context.partner_id}
          items={value || {}}
          set={set}
        />
      )
    case 'text':
    case 'number':
    case 'password': {
      const max = f.key === 'focus' && !context.manual_id ? Math.min(f.max ?? 2, 2) : f.max
      return (
        <Field name={label} tip={f.hint}>
          <input
            autoComplete="off"
            type={['number', 'password'].includes(f.kind) ? f.kind : 'text'}
            min={f.min}
            max={max}
            value={value ?? ''}
            required={f.required}
            onChange={(e) => set(e.target.value)}
          />
        </Field>
      )
    }
    default:
      return <Picker f={f} value={value} set={set} org={org} context={context} />
  }
}
const help: Record<string, string> = {
  train: '不投材料也可修行。回到此间可看修行进度。',
  look: '探查可能消耗精力或物件。普通查看请用「查找对象」。',
  take: '在野外采集要守到完工，离场会中断。拾取、提取和撤阵也使用这项操作。',
  give: '面交请核对双方是否同地。也可以将资产存入有权限的库房。',
  make: '开工即投入材料，定形后收取成品。同名材料可按批次选取。',
  use: '按物品本来的用途使用，或改选其他方式。强行吞服可能有害。',
  move: '选取地域时建议先从山河图查看行程。也可以点选场所进出。',
  fight: '选定目标与招式。登记护卫可随行，战时护卫可替同伴挡伤。',
  contract: '交割物、报酬、期限和地点请逐项核对。',
  trade: '面交提案须双方确认。与商号买卖前请先查看当前报价。',
  'account/rename': '新道号 2 至 18 字。首改免费，此后须持主人凭证，每次 200 石，冷却 7 天。旧名永久保留。',
  join: '请先查看组织名册与当前职权，操作结果由服务器判定。',
  say: '传音仅限游戏内交流，请勿发送凭证、联系方式或私人信息。',
}
export function FormBody({
  path,
  v,
  set,
  craft = false,
}: {
  path: string
  v: Data
  set: (v: Data) => void
  craft?: boolean
}) {
  const { r } = useUI()
  const [, id, choices] = verbs[path]
  const change = (k: string, x: any, option?: Data) => {
    if (k === id && id) {
      const keep: Data = {}
      if (path === 'make') Object.assign(keep, { mats: v.mats, custom_name: v.custom_name })
      if (path === 'fight' && !['defend', 'guard'].includes(x) && !['defend', 'guard'].includes(v.mode))
        keep.target_id = v.target_id
      if (path === 'use' && list(r.look.bag).some((o) => o.id === v.item_id)) keep.item_id = v.item_id
      if (path === 'say') {
        keep.text = v.text
        if (['dm', 'anonymous_dm'].includes(x) && ['dm', 'anonymous_dm'].includes(v.channel))
          keep.target_id = v.target_id
      }
      if (path === 'trade' && v.partner_id && v.action?.startsWith('npc_') && x.startsWith('npc_'))
        keep.partner_id = v.partner_id
      if (
        path === 'join' &&
        fields(path, { action: x })[0].kind === fields(path, v)[0].kind &&
        (x === 'join') === (v.action === 'join')
      )
        keep.org_id = v.org_id
      set(defaults(path, { ...keep, [id]: x }, r))
    } else
      set(
        defaults(
          path,
          {
            ...v,
            ...(path === 'make' && v.mode === 'copy' && x && k === 'route'
              ? { manual_id: '', pages: '' }
              : {}),
            ...(path === 'make' && v.mode === 'copy' && x && k === 'manual_id'
              ? { route: '', pages: '' }
              : {}),
            ...(path === 'contract' && k === 'contract_id' && x !== v.contract_id
              ? { ruling_winner: '', item_id: '', witness: !!(option?.terms?.witness || option?.witness) }
              : {}),
            ...(path === 'use' && k === 'item_id' && v.host_id === x ? { host_id: '' } : {}),
            ...(path === 'make' && k === 'mats' && v.catalyst && !x[v.catalyst] ? { catalyst: '' } : {}),
            ...(path === 'join' && k === 'org_id' ? { target_id: '' } : {}),
            ...(path === 'trade' && k === 'partner_id' && x !== v.partner_id
              ? { want_items: {}, goods: '', goodsType: '', item_id: '' }
              : {}),
            ...(path === 'trade' && k === 'trade_id' && v.action === 'accept'
              ? { heal: !!option?.heal, inscribe: !!option?.inscribe, soul: !!option?.soul }
              : {}),
            ...(path === 'trade' && k === 'soul'
              ? { heal: false, inscribe: false, my_qi: 0, my_stones: 0, want_stones: 0, my_items: {}, want_items: {}, item_id: '' }
              : {}),
            ...(path === 'trade' && k === 'goods' ? { goodsType: option?.goodsType } : {}),
            ...(path === 'build' && k === 'name' && v.kind === 'manage'
              ? { link_id: '', demolish: false, allow_add: '', allow_remove: '', allow_clear: false }
              : {}),
            ...(k === 'manual_id' && !x && Number(v.focus) > 2 ? { focus: 2 } : {}),
            [k]: x,
          },
          r
        )
      )
  }
  return (
    <>
      {!!id && path !== 'build' && (
        <Choices
          label={craft ? '造物方式' : '操作方式'}
          items={choices.map((c) => [c, modeLabel(path, c)])}
          active={v[id]}
          onChange={(value) => change(id, value)}
        />
      )}
      {path === 'build' && (
        <Hint>
          {v.kind === 'org'
            ? '立宗耗 20 精，在场筹备 5 分钟，登记时扣 300 石。'
            : '只选场所可耗 16 精修复。修改门禁、收费或拆除前，请核对产权。'}
        </Hint>
      )}
      {help[path] && <p className="note">{help[path]}</p>}
      {path === 'train' && v.action === 'test_root' && (
        <Hint>本地测灵费用为 {fmt(r.look.zone.root_test_cost, '未知')} 灵石，实际按场所结算。</Hint>
      )}
      <FieldPages key={[path, v[id], v.template].join('-')} path={path} v={v} change={change} />
    </>
  )
}
function FieldPages({
  path,
  v,
  change,
}: {
  path: string
  v: Data
  change: (k: string, x: any, option?: Data) => void
}) {
  const [section, switchTo] = useState(0)
  const pageGroups: Record<string, [string, string[]][]> = {
    make: [
      ['投料与火候', ['mats', 'fire_mode', 'separate', 'manual_id', 'route', 'pages']],
      [
        '器具与成品',
        ['target_key', 'tool_id', 'custom_name', 'base', 'recast', 'shape', 'catalyst', 'counterfeit'],
      ],
    ],
    contract: [
      [
        '契约内容',
        [
          'template',
          'item_id',
          'qty',
          'item_key',
          'stones',
          'target_id',
          'hunter_id',
          'arbitrator_id',
          'witness',
          'fertile',
          'min_condition',
        ],
      ],
      ['交割与期限', ['delivery_zone', 'ttl_hours', 'title', 'note']],
      ['挂牌与费用', ['place_id', 'org_id', 'org_only', 'fee_bps']],
    ],
    build: [
      ['场所与管理', ['name', 'entry_policy', 'venue_fee_bps', 'link_id', 'demolish']],
      ['通行名单', ['allow_add', 'allow_remove', 'allow_clear']],
      ['药圃换茬', ['crop', 'root_id', 'cultivar', 'mats']],
    ],
    trade: [
      ['交易双方', ['partner_id', 'my_stones', 'my_qi', 'heal', 'inscribe', 'soul', 'item_id', 'goods', 'qty']],
      ['给出物品', ['my_items']],
      ['希望收到', ['want_stones', 'want_items']],
    ],
  }
  const specs = fields(path, v)
  const grouped =
    (path === 'make' && v.mode !== 'copy') ||
    (path === 'contract' && v.action === 'offer') ||
    (path === 'trade' && v.action === 'offer') ||
    (path === 'build' && specs.length > 4)
  const groups = grouped ? pageGroups[path].filter(([, keys]) => specs.some((f) => keys.includes(f.key))) : []
  const active = groups[section] || groups[0]
  const shown = active ? specs.filter((f) => active[1].includes(f.key)) : specs
  return (
    <>
      {groups.length > 1 && (
        <Tabs
          items={groups.map(([title], i) => [String(i), title])}
          active={String(section)}
          onChange={(v) => switchTo(+v)}
        />
      )}
      <div className="formGrid">
        {shown.map((f) => (
          <Control
            key={f.key}
            path={path}
            f={f}
            org={v.org_id}
            context={v}
            value={v[f.key]}
            set={(x, option) => change(f.key, x, option)}
          />
        ))}
      </div>
    </>
  )
}
