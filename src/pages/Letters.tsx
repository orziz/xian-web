import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, CheckCheck, Feather, Mail, RefreshCw, Send, UserPlus, X } from 'lucide-react'
import { type Role, type Data, list, seedFace, errText, person } from '../model'
import {
  Busy,
  Button,
  Empty,
  Hint,
  IconBtn,
  Pager,
  Portrait,
  SearchBox,
  Tag,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { contacts } from '../options'

type Contact = { id: string; name: string; face: number }
type Thread = Contact & { items: Data[]; unread: number; anonymous?: boolean }
type Draft = Contact & { text: string }
// Drafts live in this tab only. Removing a role also releases that role's drafts.
const drafts = new WeakMap<Role, Map<string, Draft>>()
function personalDrafts(role: Role) {
  if (!drafts.has(role)) drafts.set(role, new Map())
  return drafts.get(role)!
}
function body(m: Data) {
  const text = m.ugc?.text || m.text || m.content
  return typeof text === 'string' ? text : ''
}
function highlighted(text: string, term: string) {
  if (!term) return text
  const at = text.toLowerCase().indexOf(term)
  if (at < 0) return text
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + term.length)}</mark>
      {text.slice(at + term.length)}
    </>
  )
}
const time = (m?: Data) => String(m?.at || '').match(/\d\d?:\d\d/)?.[0] || ''
function compare(a?: Data, b?: Data) {
  if (!a || !b) return Number(!!a) - Number(!!b)
  if (typeof a.id === 'number' && typeof b.id === 'number') return a.id - b.id
  return String(a.at || '').localeCompare(String(b.at || ''))
}
export function Letters() {
  const { game, r, opts, notify, form, open, stack } = useUI()
  const [selected, select] = useState<string>(opts.to || ''),
    [q, set] = useState(''),
    [adding, add] = useState(false),
    [manual, input] = useState('')
  const [only, filter] = useState(false)
  const [, change] = useState(0)
  const [sending, send] = useState(false)
  const [focus, locate] = useState({ term: '' }),
    [away, setAway] = useState(false)
  const [mail, update] = useState<Data>({})
  const writing = useRef(false),
    pane = useRef<HTMLDivElement>(null),
    following = useRef(true)
  const composed = useRef<{ id: string; text: string; seen: Set<unknown>; prior: Role['logs'][number] }>()
  const { busy, error, value, reload } = useRequest(
    (signal) =>
      game.read(r.key, 'messages', { channel: 'dm', limit: 50, unread: only ? 1 : undefined }, signal),
    [r.key, r.updated, only]
  )
  useEffect(() => {
    if (value) update(value)
  }, [value])
  const cache = personalDrafts(r)
  const known = new Map<string, Contact>()
  for (const o of cache.values()) known.set(o.id, o)
  if (opts.to && opts.toName) known.set(opts.to, { id: opts.to, name: opts.toName, face: seedFace(opts.to) })
  const nearby = list(r.look.here.people).filter(
    (o) => o.id && o.id !== r.id && !['shop', 'estate'].includes(o.kind)
  )
  for (const o of nearby)
    known.set(o.id, { id: o.id, name: o.name || '同地道友', face: o.face ?? seedFace(o.id) })
  for (const a of game.allies) if (a !== r) known.set(a.id, { id: a.id, name: person(a), face: a.face })
  const records = list(mail.messages).sort(compare)
  const groups = new Map<string, Thread>()
  function group(id: string, anonymous = false) {
    if (!groups.has(id))
      groups.set(id, {
        id,
        anonymous,
        name: anonymous ? '无名传书' : known.get(id)?.name || id,
        face: known.get(id)?.face ?? seedFace(id),
        items: [],
        unread: 0,
      })
    return groups.get(id)!
  }
  for (const m of records) {
    const anonymous = (!!m.anonymous || String(m.channel || '').startsWith('anonymous')) && !m.outgoing
    const id = anonymous ? 'anonymous-' + m.id : m.outgoing ? m.to_id : m.from_id || m.sender_id
    if (!id) continue
    const t = group(id, anonymous)
    const name = m.outgoing ? m.to_name : m.from_name || m.sender_name
    if (typeof name === 'string' && name && !anonymous) t.name = name
    if (m.face != null && !m.outgoing && !anonymous) t.face = m.face
    t.items.push(m)
    if (!m.outgoing && m.unread) t.unread++
  }
  if (selected && !groups.has(selected) && !selected.startsWith('anonymous-')) group(selected)
  for (const id of cache.keys()) group(id)
  const search = q.trim().toLowerCase()
  const rooms = Array.from(groups.values()).filter(
    (t) =>
      (!only || t.unread > 0) &&
      [t.name, t.id, cache.get(t.id)?.text, ...t.items.map(body)].join(' ').toLowerCase().includes(search)
  )
  rooms.sort((a, b) => compare(b.items.at(-1), a.items.at(-1)))
  const active = groups.get(selected)
  const history = usePages([...(active?.items || [])].reverse(), 12, selected + '|' + only)
  const visible = history.items.reverse()
  const unread =
    visible.filter((m) => m.unread && !m.outgoing && m.id != null && body(m)).map((m) => m.id) || []
  const draft = cache.get(selected)?.text || ''
  const type = (v: string) => {
    if (v && active) cache.set(selected, { id: selected, name: active.name, face: active.face, text: v })
    else cache.delete(selected)
    change((x) => x + 1)
  }
  const track = () => {
    const el = pane.current
    if (!el) return
    const near = el.scrollHeight - el.clientHeight - el.scrollTop < 24
    if (following.current !== near) {
      following.current = near
      setAway(!near)
    }
  }
  const latest = () => {
    if (pane.current) pane.current.scrollTop = pane.current.scrollHeight
    track()
  }
  const last = active?.items.at(-1)
  useLayoutEffect(() => {
    const found = focus.term
      ? [...(active?.items || [])].reverse().findIndex((m) => body(m).toLowerCase().includes(focus.term))
      : -1
    history.turn(found < 0 ? 1 : Math.floor(found / 12) + 1)
  }, [selected, focus])
  useLayoutEffect(() => {
    const el = pane.current
    if (!el) return
    const hits = el.querySelectorAll('mark'),
      hit = hits[hits.length - 1]
    if (!hit) {
      latest()
      return
    }
    el.scrollTop += hit.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientHeight / 2
    track()
  }, [selected, adding, focus, history.page])
  // Don't drag an older conversation back to the bottom when a new letter arrives.
  useLayoutEffect(() => {
    if (history.page === 1 && following.current) latest()
  }, [last?.id])
  // The optional editor lets the player change both recipient and text. Remove only a matching draft.
  useEffect(() => {
    const sent = composed.current
    if (!sent || stack.length) return
    if (r.logs[0] === sent.prior || !r.logs[0]?.ok) {
      composed.current = undefined
      return
    }
    if (only) {
      filter(false)
      return
    }
    if (
      !value ||
      !list(value.messages).some(
        (m) => m.outgoing && m.to_id === sent.id && body(m) === sent.text.trim() && !sent.seen.has(m.id)
      )
    )
      return
    if (cache.get(sent.id)?.text === sent.text) {
      cache.delete(sent.id)
      change((n) => n + 1)
    }
    composed.current = undefined
  }, [value, cache, stack.length, only])
  const edit = (channel: string) => {
    if (!active || active.anonymous) return
    composed.current = {
      id: active.id,
      text: draft,
      seen: new Set(active.items.map((m) => m.id)),
      prior: r.logs[0],
    }
    form('say', { channel, target_id: active.id, text: draft })
  }
  const pick = (id: string) => {
    if (adding && only) {
      filter(false)
      update({})
    }
    locate({ term: adding ? '' : search })
    select(id)
    add(false)
    set('')
    input('')
  }
  const submit = async (mark = false) => {
    if (!active || writing.current) return
    if (!mark && (!draft.trim() || active.anonymous)) return
    if (mark && (!unread.length || !mail.world_epoch)) return
    writing.current = true
    send(true)
    try {
      const res = await game.execute(
        r.key,
        mark
          ? { path: 'messages/read', body: { ids: unread, world_epoch: mail.world_epoch }, title: '标为已读' }
          : {
              path: 'say',
              title: '私信 · ' + active.name,
              body: { channel: 'dm', target_id: active.id, text: draft.trim() },
            }
      )
      if (!res.ok) {
        notify(res.message, true)
        return
      }
      if (!mark && cache.get(selected)?.text === draft) {
        type('')
        locate({ term: '' })
      }
      if (only) filter(false)
      // Formal writes already refresh the snapshot. Only retry the mailbox independently if needed.
      if (r.demo || r.warning) reload()
      notify(mark ? '已标为已读' : r.demo ? '已放入演练对话，未对外发送。' : '已发送给' + active.name)
    } catch (e) {
      notify(errText(e), true)
    } finally {
      writing.current = false
      send(false)
    }
  }
  const recipients = new Map<string, string>()
  for (const o of nearby) recipients.set(o.id, '同地')
  for (const a of game.allies) if (a !== r) recipients.set(a.id, '我的角色')
  for (const t of groups.values())
    if (!t.anonymous && t.id !== r.id && !recipients.has(t.id) && (t.items.length || cache.has(t.id))) {
      recipients.set(t.id, t.items.length ? '最近联系' : '草稿')
      known.set(t.id, t)
    }
  for (const c of contacts(r, game.allies))
    if (!recipients.has(c.id)) {
      recipients.set(c.id, c.source || '最近联系')
      known.set(c.id, { id: c.id, name: c.name || '道友', face: c.face ?? seedFace(c.id) })
    }
  const available = Array.from(recipients.keys())
    .map((id) => known.get(id)!)
    .filter((o) => (o.name + o.id).toLowerCase().includes(search))
  const chats = usePages(rooms, 6, search + only)
  const people = usePages(available, 6, search)
  const create = (next: boolean) => {
    add(next)
    set('')
    input('')
  }
  return (
    <div className={'inbox' + (active && !adding ? ' reading' : '')}>
      <div className="contacts">
        <div className="rowBetween">
          <b>{adding ? '选收信人' : '最近私信'}</b>
          <div className="inline">
            {!adding && <IconBtn icon={RefreshCw} label="刷新私信" onClick={reload} disabled={busy} />}
            {adding ? (
              <IconBtn icon={X} label="取消选择" onClick={() => create(false)} />
            ) : (
              <>
                <button className="textBtn" aria-label="群发私信" onClick={() => form('say', { channel: 'dm' })}>
                  <Feather size={15} />
                  群发
                </button>
                <button className="textBtn" aria-label="新建私信" onClick={() => create(true)}>
                  <UserPlus size={16} />
                  写信
                </button>
              </>
            )}
          </div>
        </div>
        <SearchBox value={q} set={set} placeholder={adding ? '搜索收信人' : '搜索联系人或内容'} />
        {adding ? (
          <>
            <div className="contactList">
              {people.items.map((o) => (
                <button key={o.id} onClick={() => pick(o.id)}>
                  <Portrait n={o.face} size={34} />
                  <b>{o.name}</b>
                  <small>{recipients.get(o.id)}</small>
                </button>
              ))}
              {!available.length && <Empty>{search ? '没找到这位道友' : '附近没有可选的道友'}</Empty>}
            </div>
            <Pager state={people} label="收信人翻页" />
            {game.technical && (
              <details className="manualContact">
                <summary>用编号写信</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (manual.trim()) pick(manual.trim())
                  }}
                >
                  <input
                    placeholder="粘贴对方编号"
                    aria-label="收信人编号"
                    value={manual}
                    onChange={(e) => input(e.target.value)}
                  />
                  <Button type="submit" kind="tiny" disabled={!manual.trim()}>
                    写信
                  </Button>
                </form>
              </details>
            )}
          </>
        ) : (
          <>
            <label className="check">
              <input
                type="checkbox"
                checked={only}
                onChange={(e) => {
                  filter(e.target.checked)
                  select('')
                  update({})
                }}
              />
              只看未读
            </label>
            <div className="contactList">
              {chats.items.map((t) => (
                <button key={t.id} aria-pressed={selected === t.id} onClick={() => pick(t.id)}>
                  <Portrait n={t.face} size={36} />
                  <div>
                    <b>{t.name}</b>
                    <small>
                      {cache.has(t.id)
                        ? '草稿 · ' + cache.get(t.id)!.text
                        : body(t.items.at(-1) || {}) || '新对话'}
                    </small>
                  </div>
                  {t.unread > 0 ? <Tag tone="red">{t.unread}</Tag> : <time>{time(t.items.at(-1))}</time>}
                </button>
              ))}
              {busy && !records.length ? (
                <Busy />
              ) : !rooms.length && !error ? (
                <Empty>{search ? '没找到匹配的私信' : only ? '暂无未读' : '最近没有私信'}</Empty>
              ) : null}
            </div>
            <Pager state={chats} label="私信翻页" />
            {records.length >= 50 && <small>{only ? '本次显示前 50 封未读私信' : '最近 50 封私信'}</small>}
          </>
        )}
      </div>
      <div className="conversation">
        {active && !adding ? (
          <>
            <div className="threadHead">
              <IconBtn icon={ArrowLeft} label="返回私信列表" onClick={() => select('')} />
              <div className="threadName">
                <b>{active.name}</b>
                <small>当前角色 · {person(r)}</small>
              </div>
              {!!unread.length && (
                <button
                  className="textBtn"
                  aria-label="本次对话标为已读"
                  disabled={!mail.world_epoch || sending}
                  onClick={() => submit(true)}
                >
                  <CheckCheck size={16} />
                  {history.pages > 1 ? '本页已读' : '标为已读'}
                </button>
              )}
              <IconBtn icon={RefreshCw} label="更新对话" onClick={reload} disabled={busy} />
            </div>
            <div className="threadWindow">
              <div className="threadBody scroll" role="log" aria-label="私信记录" ref={pane} onScroll={track}>
                {visible.map((m, i) => (
                  <div key={m.id ?? i} className={'bubbleRow' + (m.outgoing ? ' mine' : '')}>
                    <div>
                      <div className="bubble">{highlighted(body(m), focus.term) || '正文暂不可见'}</div>
                      {m.cited_evidence?.id && (
                        <button
                          className="textBtn evidence"
                          onClick={() => open('details', { title: '随信物证', data: m.cited_evidence })}
                        >
                          查看随信物证
                        </button>
                      )}
                      <small title={String(m.at || '')}>
                        {time(m)}
                        {m.anonymous && m.outgoing ? ' · 匿名发出' : ''}
                        {m.unread && !m.outgoing ? ' · 未读' : ''}
                        {m.verified_owner ? ' · 已认证主人' : ''}
                      </small>
                    </div>
                  </div>
                ))}
                {!active.items.length &&
                  (busy ? <Busy /> : <Empty icon={Feather}>给{active.name}写第一封信</Empty>)}
              </div>
              {(away || history.page > 1) && (
                <Button
                  className="toLatest"
                  kind="tiny"
                  icon={ArrowDown}
                  onClick={() => {
                    history.turn(1)
                    latest()
                  }}
                >
                  回到最新
                </Button>
              )}
            </div>
            <Pager state={history} label="对话记录翻页" />
            {active.anonymous ? (
              <p className="note">匿名来信不显示寄件人，无法直接回复。</p>
            ) : (
              <div className="compose">
                <textarea
                  rows={2}
                  autoComplete="off"
                  placeholder={'私信 ' + active.name + '…'}
                  aria-label="私信正文"
                  value={draft}
                  onChange={(e) => type(e.target.value)}
                  disabled={sending}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      void submit()
                    }
                  }}
                />
                <div className="rowBetween">
                  <div className="inline">
                    <button className="textBtn" disabled={sending} onClick={() => edit('anonymous_dm')}>
                      匿名
                    </button>
                    <button className="textBtn" disabled={sending} onClick={() => edit('dm')}>
                      附物证
                    </button>
                  </div>
                  <Button
                    kind="primary"
                    title="Ctrl / ⌘ + Enter 发送"
                    icon={Send}
                    loading={sending}
                    disabled={!draft.trim()}
                    onClick={() => submit()}
                  >
                    {r.demo ? '演练发送' : '发送私信'}
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <Empty icon={Mail} extra={!adding && <Button onClick={() => create(true)}>开始写信</Button>}>
            {adding ? '在左侧选择收信人' : '选择一位道友，查看往来'}
          </Empty>
        )}
      </div>
      {error && <Hint bad>{error}</Hint>}
    </div>
  )
}
