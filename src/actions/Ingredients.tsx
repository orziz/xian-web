import { useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { type Data, display, errText, fmt, itemSprite, list } from '../model'
import { Art, Button, Choices, Field, IconBtn, Pager, SearchBox, usePages, useUI } from '../ui/controls'
import { Picker } from './Picker'
import { canBurn, canDraw, parseMats } from '../commands'
import { distinguish, energySources, rememberLabel } from '../options'
import { lotDescription } from '../names'

type Input = { value?: string; set: (value: string) => void }
function Amount({
  label,
  n,
  max,
  put,
}: {
  label: string
  n: number
  max?: number
  put: (n: number) => void
}) {
  return (
    <div className="stepper">
      <IconBtn label={'减少' + label} icon={n <= 1 ? Trash2 : Minus} onClick={() => put(n - 1)} />
      <input
        type="number"
        inputMode="numeric"
        aria-label={label + '用量'}
        min="1"
        max={max}
        value={n || ''}
        onChange={(e) => {
          const num = e.target.valueAsNumber
          if (!e.target.value || (Number.isSafeInteger(num) && num >= 0)) put(num || 0)
        }}
      />
      <IconBtn
        label={'增加' + label}
        icon={Plus}
        disabled={max != null && n >= max}
        onClick={() => put(n + 1)}
      />
    </div>
  )
}
function chosenInfo(id: string, n: number, o?: Data) {
  if (id === '@stones') return fmt(n * 5) + ' 点灵力 · 仅流通石'
  if (id === '@self') return '耗修为 · 折寿伤脉'
  return o?.detail || '来源待核实'
}
export function Medium({ value = '', set, fight }: { fight: boolean } & Input) {
  const { r } = useUI()
  const [tab, change] = useState(value.startsWith('@') ? 'draw' : value ? 'item' : 'none')
  const [id, count] = value.split(':'),
    n = Number(count || 1)
  const sources = energySources(r, fight)
  const current = sources.find((o) => o.id === id)
  return (
    <div className="wide mediaChoice">
      <Choices
        label="借用媒介"
        items={[
          ['none', '不指定'],
          ['item', '使用整件'],
          ['draw', '按量引灵'],
        ]}
        active={tab}
        onChange={(t) => {
          if (t !== tab) {
            change(t)
            set('')
          }
        }}
      />
      {tab !== 'none' && !value && (
        <small className="rust">还没有选中媒介。直接核对将按「不指定」处理。</small>
      )}
      {tab === 'item' && (
        <Picker
          f={{
            key: 'with_item_id',
            label: '整件媒介',
            kind: 'bag',
            hint: '可能消耗整件物品。只取储灵请选择「按量引灵」。',
          }}
          value={value}
          set={set}
        />
      )}
      {tab === 'draw' && (
        <>
          {id && (
            <div className="ingredient">
              <Art n={current?.sprite ?? 4} size={30} />
              <div>
                <b>
                  {current?.name || '来源待核实'} · {current?.unit || '点'}
                </b>
                <small>{chosenInfo(id, n, current)}</small>
              </div>
              <Amount
                label={current?.name || '引灵'}
                n={n}
                max={current?.limit}
                put={(num) => set(num > 0 ? id + ':' + num : '')}
              />
            </div>
          )}
          <Picker
            f={{ key: 'source', label: '引灵来源', kind: 'source' }}
            source={sources}
            value={id}
            set={(k) => set(k ? k + ':1' : '')}
          />
        </>
      )}
    </div>
  )
}

export function Materials({
  value,
  set,
  label = '投料',
  allowDeeds = false,
  path = '',
  context = {},
}: {
  value?: Data
  set: (v: Data) => void
  label?: string
  allowDeeds?: boolean
  path?: string
  context?: Data
}) {
  const { r, game } = useUI(),
    items = value || {}
  const bag = distinguish(
    list(r.look.bag).filter((i) => allowDeeds || (i.kind !== 'deed' && i.key !== 'land_deed'))
  )
  const chosen = usePages(Object.entries(items), 5)
  const [manual, toggle] = useState(false)
  const [q, query] = useState(''),
    [custom, setCustom] = useState(''),
    [err, error] = useState('')
  const [tab, change] = useState('body')
  const only = path === 'train' && context.action === 'meditate'
  const draw = only || (canDraw(path, context) && tab === 'draw')
  const sources = energySources(r, canBurn(path, context))
  const pool = draw ? sources : bag
  const page = usePages(
    pool.filter((o) =>
      [o.name, o.selectionLabel, o.id, o.key, o.detail]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase())
    ),
    6,
    tab + q
  )
  const put = (key: string, n: number) => {
    const copy = { ...items }
    if (n < 0 || !Number.isSafeInteger(n)) return
    if (!n) delete copy[key]
    else copy[key] = n
    const it = bag.find((o) => o.id === key)
    if (it) rememberLabel(r, key, it.selectionLabel)
    set(copy)
  }
  function add() {
    try {
      const m = parseMats(custom),
        next = { ...items }
      for (const [k, n] of Object.entries(m)) next[k] = Number(next[k] || 0) + n
      set(next)
      setCustom('')
      error('')
    } catch (e) {
      error(errText(e))
    }
  }
  return (
    <div className="material wide">
      <div className="matHead">
        <span>
          {only ? '打坐引灵' : label} · {chosen.total ? '已选 ' + chosen.total + ' 项' : '点选添加'}
        </span>
        {game.technical && (
          <button type="button" className="textBtn" aria-pressed={manual} onClick={() => toggle(!manual)}>
            {manual ? '收起输入' : '填编号'}
          </button>
        )}
      </div>
      {chosen.items.map(([k, n]) => {
        const energy = k.startsWith('@')
        const it = (energy ? sources : bag).find((o) => o.id === k)
        const name = it?.selectionLabel || it?.name || (game.technical ? k : '未找到原批次')
        const max = energy ? it?.limit : it?.qty
        return (
          <div className="ingredient" key={k}>
            <Art n={it ? itemSprite(it) : 1} size={32} />
            <div>
              <b>
                {name}
                {energy ? ' · 引灵' + (it?.unit ? '（' + it.unit + '）' : '') : ''}
              </b>
              <small>
                {energy
                  ? chosenInfo(k, n, it)
                  : it
                    ? '持有 ' + it.qty + ' ' + lotDescription(it, bag)
                    : '请核对来源或移除'}
              </small>
            </div>
            <Amount label={name} n={n} max={max} put={(n) => put(k, n)} />
          </div>
        )
      })}
      <Pager state={chosen} label="已选材料翻页" />
      <div className="matBody">
        {!only && canDraw(path, context) && (
          <Choices
            label="投料方式"
            items={[
              ['body', '实物投料'],
              ['draw', '按量引灵'],
            ]}
            active={tab}
            onChange={(t) => {
              change(t)
              query('')
            }}
          />
        )}
        {draw && (
          <small>
            点选来源后可调整用量。取储灵或阵力保留载体，动用自身修为会折寿伤脉。
            {path === 'use' ? '引灵入器损耗两成，溢出散失。' : ''}
          </small>
        )}
        {pool.length ? (
          <>
            <SearchBox value={q} set={query} placeholder={draw ? '搜索引灵来源' : '搜索材料名称'} />
            <div className="matChoices">
              {page.items.map((o) => {
                const max = draw ? o.limit : o.qty
                return (
                  <button
                    key={o.id}
                    type="button"
                    disabled={!!o.disabled || (max != null && Number(items[o.id] || 0) >= max)}
                    onClick={() => put(o.id, (items[o.id] || 0) + 1)}
                  >
                    <Art n={itemSprite(o)} size={30} />
                    <div>
                      <b>{draw ? o.name : display(o) + ' ×' + o.qty}</b>
                      <small>{draw ? o.detail : lotDescription(o, bag)}</small>
                    </div>
                    <Plus size={14} />
                  </button>
                )
              })}
            </div>
            {!page.total && <small>未找到匹配项</small>}
            <Pager state={page} label={(draw ? '引灵来源' : label) + '翻页'} />
          </>
        ) : (
          <small>暂未发现可选材料。</small>
        )}
        {game.technical && manual && (
          <div className="inline manualMats">
            <input
              aria-label="手填材料"
              placeholder="编号:数量，多项用逗号分隔"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  add()
                }
              }}
            />
            <Button kind="tiny" disabled={!custom.trim()} onClick={add}>
              加入
            </Button>
          </div>
        )}
        {err && <small className="rust">{err}</small>}
        {custom.trim() && <small className="rust">手填材料需先点「加入」。</small>}
      </div>
    </div>
  )
}

export function Proportions({ value = '', set }: Input) {
  const parts = value.split(',')
  return (
    <div className="wide">
      <Choices
        label="兵器形制"
        active={value ? 'custom' : ''}
        items={[
          ['', '随材料成形'],
          ['custom', '自定比例'],
        ]}
        onChange={(t) => set(t ? value || '1,1,1' : '')}
      />
      {value && (
        <div className="numberStrip">
          {['展长', '配重', '导流'].map((k, i) => (
            <Field key={k} name={k}>
              <input
                required
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={parts[i] ?? ''}
                onChange={(e) => {
                  parts[i] = e.target.value
                  set(parts.join(','))
                }}
              />
            </Field>
          ))}
        </div>
      )}
    </div>
  )
}
export function PageRange({ value = '', set }: Input) {
  const [selected, select] = useState(value ? (value.includes('-') ? 'range' : 'first') : '')
  const parts = value.split('-'),
    mode = value ? (parts.length === 1 ? 'first' : 'range') : selected
  return (
    <div className="wide">
      <Choices
        label="页码范围"
        active={mode}
        items={[
          ['', '全部已悟'],
          ['first', '从首页起'],
          ['range', '指定起止页'],
        ]}
        onChange={(t) => {
          select(t)
          if (t !== mode) set(t === 'first' ? '1' : t ? '1-1' : '')
        }}
      />
      {mode && (
        <div className="numberStrip">
          {(mode === 'range' ? ['起始页', '结束页'] : ['前几页']).map((k, i) => (
            <Field name={k} key={k}>
              <input
                required
                type="number"
                min="1"
                inputMode="numeric"
                value={parts[i]}
                onChange={(e) => {
                  parts[i] = e.target.value
                  set(parts.join('-'))
                }}
              />
            </Field>
          ))}
        </div>
      )}
    </div>
  )
}
