import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { text, withoutSecrets, tr } from '../model'
import { namesFor, fieldText } from '../names'
import { custody, fieldLines } from '../receipts'
import { useUI, Tag, Hint, usePages, Pager, Line, Copy } from './controls'
import { labels } from './labels'

function Values({ data, depth = 0, names }: { data: any; depth?: number; names: Map<string, string> }) {
  const { game } = useUI()
  const isList = Array.isArray(data)
  const human = (k: string) =>
    k === 'loot_stones' && data.place_id && data.beast_id
      ? '地上遗落灵石'
      : Object.hasOwn(labels, k)
        ? labels[k]
        : names.get(k) || (/[\u3400-\u9fff]/.test(k) || game.technical ? k : '')
  const entries = Object.entries(data || {}).filter(([k, v]) => {
    if (v == null || v === '') return false
    if (game.technical) return true
    if (k === 'plot_id' || k === 'deed_id') return false
    if (
      !isList &&
      (!human(k) || (k === 'id' && (data.name || data.display_name)) || (k === 'key' && data.name))
    )
      return false
    return typeof v !== 'object' || Object.keys(v).length
  })
  const page = usePages(entries, isList ? 5 : 14)
  if (!data || typeof data !== 'object')
    return <span>{typeof data === 'string' ? tr(data) : text(data)}</span>
  if (!entries.length)
    return <span className="muted">{Object.keys(data).length ? '暂无可展示的详情' : '无'}</span>
  return (
    <div className="values">
      {page.items.map(([k, v]: [string, any]) => {
        const label = isList
          ? v?.name || v?.title_ugc?.text || v?.display_name_ugc?.text || '第 ' + (+k + 1) + ' 项'
          : human(k)
        if (v && typeof v === 'object') {
          if (['ugc', 'display_name_ugc', 'title_ugc', 'summary_ugc'].includes(k) && v.text)
            return (
              <Line key={k} label={label}>
                {text(v)}
              </Line>
            )
          if (Array.isArray(v) && v.length <= 6 && v.every((x) => typeof x !== 'object'))
            return (
              <Line key={k} label={label}>
                {fieldText(k, v, names)}
              </Line>
            )
          return (
            <section className="dataSection" key={k}>
              <h3>
                {text(label)}
                {Array.isArray(v) && <Tag>{v.length}</Tag>}
              </h3>
              {depth < 5 ? (
                <Values data={v} depth={depth + 1} names={names} />
              ) : (
                <span>{text(v, '更多细节请开启技术模式')}</span>
              )}
            </section>
          )
        }
        return (
          <Line key={k} label={text(label)}>
            {fieldText(k, v, names)}
          </Line>
        )
      })}
      <Pager state={page} label="详情翻页" />
    </div>
  )
}
export function Forming({ data }: { data: unknown }) {
  const lots = custody(data)
  const page = usePages(lots, 4)
  if (!lots.length) return null
  return (
    <section className="custody" aria-label="在制与留养">
      <strong>在制与留养 · {lots.length} 批</strong>
      {page.items.map(({ id, title, key, due, ready }, i) => (
        <div key={id || i}>
          <b>{title}</b> {[tr(key), id].filter(Boolean).join(' · ')}
          <small>
            {ready ? '已到期，刷新核对行囊' : due ? '预计 ' + due + '（北京时间）入囊' : '定形后入囊'}
          </small>
        </div>
      ))}
      <Pager state={page} label="在制翻页" />
    </section>
  )
}
export function Details({ data, raw = true }: { data: unknown; raw?: boolean }) {
  const { r, game } = useUI()
  const safe = withoutSecrets(data)
  return (
    <>
      {fieldLines(safe).map((line, i) => (
        <Hint key={i}>{line}</Hint>
      ))}
      {safe?.forming && <Forming data={safe.forming} />}
      <Values data={safe} names={namesFor(r, game.allies)} />
      {raw && <Raw data={safe} />}
    </>
  )
}
export function Raw({ data, label = '完整字段' }: { data: unknown; label?: string }) {
  const [show, set] = useState(false)
  const { game } = useUI()
  if (!game.technical) return null
  const value = show ? JSON.stringify(withoutSecrets(data), null, 2) : ''
  return (
    <div className="raw">
      <button type="button" aria-expanded={show} onClick={() => set((v) => !v)}>
        <ChevronDown size={15} />
        {label}
      </button>
      {show && (
        <>
          <Copy value={value} label="复制数据" />
          <pre>{value}</pre>
        </>
      )}
    </div>
  )
}
