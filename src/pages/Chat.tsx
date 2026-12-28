import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Feather, Mail, MessagesSquare, RefreshCw, Send } from 'lucide-react'
import { type Data, list, text, seedFace } from '../model'
import {
  Button,
  Busy,
  Empty,
  Hint,
  IconBtn,
  Portrait,
  Tabs,
  Tag,
  Title,
  Pager,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { Raw } from '../ui/Details'
import { Picker } from '../actions/Picker'
import { Letters } from './Letters'

export function Chat({ compact = false }: { compact?: boolean }) {
  const { r, game, go, form, opts } = useUI()
  const [channel, set] = useState<string>((!compact && opts.channel) || 'room')
  const [to, target] = useState((!compact && opts.to) || ''),
    [draft, type] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  const fullDM = channel === 'dm' && !compact
  const active = !fullDM && (channel !== 'org' || !!to)
  const { value, busy, error, reload } = useRequest(
    (signal) =>
      active
        ? game.read(
            r.key,
            'messages',
            { channel, limit: compact ? 6 : 30, org_id: channel === 'org' ? to : undefined },
            signal
          )
        : Promise.resolve({} as Data),
    [r.key, channel, channel === 'org' ? to : '', r.logs.length, r.updated]
  )
  const messages = list(value?.messages)
  const entries = messages.length ? messages : channel === 'board' ? list(r.snap.board) : []
  const letters = usePages([...entries].reverse(), compact ? 6 : 10, channel + '|' + to)

  useEffect(() => {
    if (scroll.current && !busy) scroll.current.scrollTop = scroll.current.scrollHeight
  }, [busy, channel, letters.page])
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.trim()) return
    form('say', { channel, target_id: to, text: draft.trim() })
  }
  const lastSay = r.logs.find((l) => l.ok && l.title.startsWith('传音'))
  const last = useRef(lastSay)
  useEffect(() => {
    if (lastSay && last.current !== lastSay) {
      type('')
      last.current = lastSay
    }
  }, [lastSay])
  return (
    <section className={'card chat' + (compact ? ' compact' : ' pad')}>
      <Title
        icon={MessagesSquare}
        right={
          fullDM ? null : compact ? (
            <div className="inline">
              <button className="textBtn" onClick={() => go('chat', { channel: 'dm' })}>
                <Mail size={15} /> 私信
              </button>
              <button className="textBtn" onClick={() => go('chat', { channel })}>
                展开 <ChevronRight size={14} />
              </button>
            </div>
          ) : (
            <div className="inline">
              <IconBtn icon={RefreshCw} label="刷新传音" onClick={reload} />
              <Button kind="tiny" icon={Feather} onClick={() => form('say', { channel, target_id: to })}>
                写信
              </Button>
            </div>
          )
        }
      >
        传音 {r.look.unread_dms > 0 && <Tag tone="red">{r.look.unread_dms} 未读</Tag>}
      </Title>
      {!compact && (
        <Tabs
          active={channel}
          onChange={(k) => {
            set(k)
            target('')
            type('')
          }}
          items={[
            ['room', '同地'],
            ['dm', '私信'],
            ['org', '组织'],
            ['board', '布告'],
          ]}
        />
      )}
      {fullDM ? (
        <Letters key={opts.visit} />
      ) : (
        <>
          {channel === 'org' && (
            <Picker f={{ key: 'org', kind: 'myOrg', label: '组织' }} value={to} set={target} />
          )}
          <div className="messages scroll" ref={scroll}>
            {busy ? (
              <Busy />
            ) : error ? (
              <Hint bad>{error}</Hint>
            ) : !entries.length ? (
              <Empty>{active ? '暂无传音' : '请先选择组织'}</Empty>
            ) : (
              letters.items.reverse().map((m, i) => {
                const anonymous = m.anonymous || String(m.channel || '').startsWith('anonymous')
                const id = m.from_id || m.sender_id,
                  name = anonymous ? '无名氏' : m.outgoing ? '我' : m.from_name || m.sender_name || id
                const reply = !anonymous && id && !m.outgoing
                return (
                  <div className="letter" key={m.id || i}>
                    <Portrait n={m.face ?? seedFace(anonymous ? '' : id || '')} size={compact ? 29 : 36} />
                    <div>
                      <div className="letterName">
                        <button
                          disabled={!reply}
                          onClick={() => go('chat', { channel: 'dm', to: id, toName: name })}
                        >
                          {text(name)}
                        </button>
                        {m.unread && <Tag>未读</Tag>}
                        <time>{text(m.at).split(' ').at(-1)?.slice(0, 5)}</time>
                      </div>
                      <p>{text(m.ugc?.text || m.text || m.content)}</p>
                      {!compact && <Raw data={m} label={m.evidence_id ? '物证与来源' : '来源'} />}
                    </div>
                  </div>
                )
              })
            )}
          </div>
          <Pager state={letters} label="传音记录翻页" />
          <form className="chatSend" onSubmit={submit}>
            <input
              type="text"
              value={draft}
              autoComplete="off"
              placeholder={channel === 'dm' ? '写私信，下一步选收信人' : '说点什么…'}
              aria-label="传音内容"
              onChange={(e) => type(e.target.value)}
            />
            <IconBtn icon={Send} label="撰写传音" type="submit" disabled={!draft.trim()} />
          </form>
        </>
      )}
    </section>
  )
}
