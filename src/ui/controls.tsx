import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy as CopyIcon,
  Inbox,
  LoaderCircle,
  Search,
  X,
  AlertTriangle,
  Info,
  type LucideIcon,
} from 'lucide-react'
import { type Command, type Data, type Page, type Role, errText } from '../model'
import { type Game } from '../store'
import { pendingLists } from '../catalog'

export type Layer = { kind: string; props: Data; uid: number; key: string }
export type UI = {
  game: Game
  r: Role
  page: Page
  opts: Data
  stack: Layer[]
  go: (page: Page, opts?: Data) => void
  switchTo: (key: string) => void
  open: (kind: string, props?: Data) => void
  back: () => void
  close: () => void
  notify: (message: string, error?: boolean) => void
  confirm: (cmd: Command) => void
  form: (path: string, values?: Data) => void
  target: (o: Data, type: string) => void
}
export const Ctx = createContext<UI>(null!)
export const useUI = () => useContext(Ctx)

export function CatalogNotice() {
  const { game, r, stack, page } = useUI()
  const layer = stack.at(-1)
  const needed = layer
    ? layer.kind === 'plan' ||
      (layer.kind === 'form' &&
        ['give', 'use', 'trade', 'make', 'contract', 'fight', 'look', 'train'].includes(layer.props.path))
    : ['bag', 'make', 'train'].includes(page)
  const incomplete =
    !r.demo && !r.invalid && (pendingLists(r.look).length > 0 || (needed && !Array.isArray(r.look.bag)))
  const busy = game.loadingCatalog.has(r.key)
  useEffect(() => {
    if (incomplete && !busy && !r.look.catalogPage && !r.look.catalogError && !game.busy.has(r.key))
      void game.expandCatalog(r)
  }, [incomplete, r.key, r.updated, busy, game.busy.has(r.key)])
  if (!incomplete) return null
  return (
    <div className="note" role="status">
      {busy ? (
        '正在读取更多物品和周遭…'
      ) : (
        <>
          {r.look.catalogError || '仅列出已读取的物品与周遭。'}{' '}
          <Button kind="tiny" onClick={() => game.expandCatalog(r)}>
            {r.look.catalogError ? '重新读取清单' : '读取下一批'}
          </Button>
        </>
      )}
    </div>
  )
}

export function Portrait({ n = 0, size = 42 }: { n?: number; size?: number }) {
  const i = Math.max(0, Math.min(n | 0, 5)),
    s = Math.max(24, Math.min(72, Math.round(size)))
  return <span aria-hidden="true" className={'portrait face-' + i + ' sz-' + s} />
}
export function Art({ n = 0, size = 40 }: { n?: number; size?: number }) {
  const i = (((n | 0) % 16) + 16) % 16,
    s = Math.max(24, Math.min(72, Math.round(size)))
  return <span aria-hidden="true" className={'art art-' + i + ' sz-' + s} />
}
export function Mark() {
  return (
    <svg viewBox="0 0 64 64" className="mark" aria-hidden="true">
      <circle cx="32" cy="32" r="26.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <circle cx="32" cy="32" r="23" stroke="#bc8f48" strokeWidth="1" fill="none" strokeDasharray="1.4 3.1" />
      <path
        fill="currentColor"
        d="M32 0 36 22 54 11 42 28 64 32 42 36 54 53 36 42 32 64 28 42 10 53 22 36 0 32 22 28 10 11 28 22Z"
      />
      <path fill="#e4c485" d="M32 9 35 29 54 32 35 35 32 55 29 35 10 32 29 29Z" />
      <path d="m32 22 8 10-8 10-8-10Z" fill="currentColor" stroke="#f6e3bd" strokeWidth="1.1" />
      <circle fill="#efcf91" cx="32" cy="32" r="3" />
    </svg>
  )
}
export function Button({
  children,
  kind = '',
  icon: Icon,
  loading = false,
  className = '',
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: string; icon?: LucideIcon; loading?: boolean }) {
  return (
    <button type="button" {...p} className={`btn ${kind} ${className}`} disabled={p.disabled || loading}>
      {loading ? <LoaderCircle className="spin" size={16} /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  )
}
export function IconBtn({
  label,
  icon: Icon,
  className = '',
  ...p
}: { label: string; icon: LucideIcon } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" title={label} aria-label={label} className={'iconBtn ' + className} {...p}>
      <Icon size={18} />
    </button>
  )
}
export function Tag({ children, tone = '' }: { children: React.ReactNode; tone?: string }) {
  return <span className={'tag ' + tone}>{children}</span>
}
export function Title({
  children,
  icon: Icon,
  right,
  sub,
}: {
  children: React.ReactNode
  icon?: LucideIcon
  right?: React.ReactNode
  sub?: string
}) {
  return (
    <div className="title">
      <div>
        <h2>
          {Icon ? <Icon size={19} /> : <i className="diamond" />}
          {children}
        </h2>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {right}
    </div>
  )
}
export function Hint({ children, bad = false }: { children: React.ReactNode; bad?: boolean }) {
  return (
    <div role={bad ? 'alert' : 'note'} className={'hint ' + (bad ? 'bad' : '')}>
      {bad ? <AlertTriangle size={16} /> : <Info size={16} />}
      <div>{children}</div>
    </div>
  )
}
export function Empty({
  children = '暂无记录',
  icon: Icon = Inbox,
  extra,
}: {
  children?: React.ReactNode
  icon?: LucideIcon
  extra?: React.ReactNode
}) {
  return (
    <div className="empty">
      <Icon size={26} />
      <span>{children}</span>
      {extra}
    </div>
  )
}
export function Tabs({
  items,
  active,
  onChange,
  small = false,
}: {
  items: (string | [string, React.ReactNode])[]
  active: string
  onChange: (k: any) => void
  small?: boolean
}) {
  return (
    <div className={'tabs' + (small ? ' mini' : '')}>
      {items.map((o) => {
        const [k, label] = typeof o === 'string' ? [o, o] : o
        return (
          <button
            type="button"
            key={k}
            className={active === k ? 'sel' : ''}
            aria-pressed={active === k}
            onClick={() => onChange(k)}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
export function usePages<T>(all: T[], size: number, reset = '', initial = 1) {
  const [state, set] = useState({ reset, page: initial })
  const total = all.length,
    pages = Math.max(1, Math.ceil(total / size))
  const page = state.reset === reset ? Math.min(state.page, pages) : 1
  if (state.reset !== reset || page !== state.page) set({ reset, page })
  const turn = (n: number) => set({ reset, page: Math.max(1, Math.min(n, pages)) })
  return { page, pages, total, turn, items: all.slice((page - 1) * size, page * size) }
}
export function Pager({
  state,
  label = '翻页',
}: {
  state: { page: number; pages: number; total: number; turn: (p: number) => void }
  label?: string
}) {
  const { page, pages, total, turn } = state
  if (pages < 2) return null
  const start = Math.max(1, Math.min(pages - 2, page - 1))
  return (
    <nav aria-label={label} className="pager">
      <button type="button" aria-label="上一页" disabled={page === 1} onClick={() => turn(page - 1)}>
        <ArrowLeft size={15} />
      </button>
      {Array.from({ length: Math.min(3, pages) }, (_, i) => i + start).map((n) => (
        <button
          key={n}
          type="button"
          aria-current={page === n ? 'page' : undefined}
          aria-label={'第 ' + n + ' 页'}
          onClick={() => turn(n)}
        >
          {n}
        </button>
      ))}
      <button type="button" aria-label="下一页" disabled={page === pages} onClick={() => turn(page + 1)}>
        <ChevronRight size={17} />
      </button>
      <small aria-live="polite">
        {page}/{pages} 页 · 共 {total}
      </small>
    </nav>
  )
}
export function Choices({
  label,
  items,
  active,
  onChange,
  tip,
}: {
  label: string
  items: [string, React.ReactNode][]
  active: string
  onChange: (v: string) => void
  tip?: string
}) {
  const size = items.length > 10 ? 8 : 10
  const index = items.findIndex(([k]) => k === active)
  const page = usePages(items, size, label, Math.floor(Math.max(index, 0) / size) + 1)
  return (
    <div className="field wide">
      <span>
        {label}
        {page.pages > 1 && index >= 0 && <> · 当前{items[index][1]}</>}
      </span>
      <div className="choices" role="group" aria-label={label}>
        {page.items.map(([k, v]) => (
          <button type="button" key={k} aria-pressed={active === k} onClick={() => onChange(k)}>
            {v}
          </button>
        ))}
      </div>
      <Pager state={page} label={label + '翻页'} />
      {tip && <small>{tip}</small>}
    </div>
  )
}
export function Hours({ value, set }: { value: number; set: (n: number) => void }) {
  return (
    <Choices
      label="统计范围"
      active={String(value)}
      onChange={(v) => set(+v)}
      items={[1, 6, 12, 24, 48, 72].map((n) => [String(n), n + ' 小时'])}
    />
  )
}
export function SearchBox({
  value,
  set,
  placeholder = '搜索名称',
}: {
  value: string
  set: (s: string) => void
  placeholder?: string
}) {
  return (
    <label className="search">
      <Search size={16} />
      <input
        type="search"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </label>
  )
}
export function Field({
  name,
  children,
  tip,
  wide = false,
}: {
  name: string
  children: React.ReactNode
  tip?: string
  wide?: boolean
}) {
  return (
    <label className={'field' + (wide ? ' wide' : '')}>
      <span>{name}</span>
      {children}
      {tip && <small>{tip}</small>}
    </label>
  )
}
export function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="kv">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  )
}
export function Copy({
  value,
  label = '复制',
  compact = false,
}: {
  value: string
  label?: string
  compact?: boolean
}) {
  const { notify } = useUI()
  const [done, set] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      set(true)
      setTimeout(() => set(false), 1400)
    } catch {
      notify('剪贴板不可用，请长按或选中文字复制。', true)
    }
  }
  return (
    <button type="button" className="copy" onClick={copy} title={label} aria-label={label}>
      {done ? <Check size={14} /> : <CopyIcon size={14} />}
      {!compact && (done ? '已复制' : label)}
    </button>
  )
}
export function Dialog({
  title,
  children,
  footer,
  wide = false,
  locked = false,
  seal,
  panorama = false,
}: {
  title: string
  children: React.ReactNode
  footer?: React.ReactNode
  wide?: boolean
  locked?: boolean
  seal?: string
  panorama?: boolean
}) {
  const { back, close, stack } = useUI()
  const ref = useRef<HTMLDivElement>(null)
  const top = stack.at(-1)?.uid
  const self = useRef(top)
  const active = self.current === top
  useEffect(() => {
    if (!active || !ref.current) return
    const root = ref.current.getRootNode() as Document | ShadowRoot
    const prior = root.activeElement as HTMLElement | null
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        if (!locked) back()
      }
      if (e.key === 'Tab' && ref.current) {
        const all = Array.from(
          ref.current.querySelectorAll<HTMLElement>(
            'a[href],button:enabled,input:enabled,textarea:enabled,select:enabled,summary,[tabindex="0"]'
          )
        ).filter((el) => el.getClientRects().length)
        if (!all.length) return
        const first = all[0],
          last = all[all.length - 1]
        if (e.shiftKey && (root.activeElement === first || root.activeElement === ref.current)) {
          e.preventDefault()
          last.focus()
        }
        if (!e.shiftKey && root.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', key, true)
    ref.current.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('keydown', key, true)
      if (prior?.isConnected) prior.focus({ preventScroll: true })
    }
  }, [active, locked])
  return (
    <div
      className={'scrim' + (!active ? ' hidden' : '')}
      onMouseDown={(e) => {
        if (!locked && e.target === e.currentTarget) back()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        className={'dialog' + (wide ? ' dialogWide' : '') + (panorama ? ' panorama' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="dialogTop">
          {stack.length > 1 && (
            <IconBtn label="返回上一步" icon={ArrowLeft} onClick={back} disabled={locked} />
          )}
          <h2>{title}</h2>
          {seal && <Tag>{seal}</Tag>}
          <IconBtn label="关闭" icon={X} onClick={close} disabled={locked} />
        </div>
        <div className="dialogBody">
          {active && ['form', 'plan', 'lookup', 'scene'].includes(stack.at(-1)?.kind || '') && (
            <CatalogNotice />
          )}
          {children}
        </div>
        {footer && <div className="dialogFoot">{footer}</div>}
      </div>
    </div>
  )
}
export function Row({
  left,
  name,
  meta,
  right,
  onClick,
  bottom,
}: {
  left?: React.ReactNode
  name: React.ReactNode
  meta?: React.ReactNode
  right?: React.ReactNode
  onClick?: () => void
  bottom?: React.ReactNode
}) {
  const text = (
    <>
      {left}
      <div className="rowText">
        <strong>{name}</strong>
        {meta && <div className="rowMeta">{meta}</div>}
      </div>
    </>
  )
  return (
    <div className="rowFrame">
      <div className="row">
        {onClick ? (
          <button type="button" className="rowMain" onClick={onClick}>
            {text}
            {!right && <ChevronRight size={16} />}
          </button>
        ) : (
          <div className="rowMain">{text}</div>
        )}
        {right && <div className="rowRight">{right}</div>}
      </div>
      {bottom}
    </div>
  )
}
export function Busy({ label = '读取中…' }: { label?: string }) {
  return (
    <div className="empty">
      <LoaderCircle size={21} className="spin" />
      {label}
    </div>
  )
}
export function useRequest<T>(fn: (signal: AbortSignal) => Promise<T>, deps: React.DependencyList) {
  const [n, change] = useState(0)
  const [state, set] = useState<{ value?: T; error?: string; busy: boolean }>({ busy: true })
  useEffect(() => {
    const ctl = new AbortController()
    set({ busy: true })
    Promise.resolve()
      .then(() => fn(ctl.signal))
      .then((v) => {
        if (!ctl.signal.aborted) set({ value: v, busy: false })
      })
      .catch((e) => {
        if (!ctl.signal.aborted) set({ busy: false, error: errText(e) })
      })
    return () => ctl.abort()
  }, [...deps, n])
  return { ...state, reload: () => change((v) => v + 1) }
}
