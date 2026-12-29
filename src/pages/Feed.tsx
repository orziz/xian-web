import { useState } from 'react'
import {
  ChevronRight,
  FlaskConical,
  Landmark,
  MessagesSquare,
  ScrollText,
  Sparkles,
  Swords,
  type LucideIcon,
} from 'lucide-react'
import { Button, Empty, Tabs, Title, Pager, usePages, useUI } from '../ui/controls'
import { type Data, list, text } from '../model'

export function Feed({ full = false }: { full?: boolean }) {
  const { r, go, open, opts, form } = useUI()
  const [tab, set] = useState(full ? opts.tab || 'world' : 'world')
  const entries = tab === 'log' ? r.logs : tab === 'board' ? list(r.snap.board) : list(r.snap.events)
  const page = usePages<Data>(entries, full ? 9 : 5, tab)
  return (
    <section className={'card feed' + (full ? ' feedFull' : '')}>
      <Title
        icon={ScrollText}
        right={
          full ? (
            <Button kind="tiny" onClick={() => open('chronicle')}>
              星枢日报
            </Button>
          ) : (
            <button className="textBtn" onClick={() => go('feed', { tab })}>
              展开 <ChevronRight size={14} />
            </button>
          )
        }
      >
        {r.demo ? '演练见闻' : '仙途见闻'}
      </Title>
      <Tabs
        active={tab}
        small
        items={[
          ['world', '天下'],
          ['board', '布告'],
          ['log', '回执'],
        ]}
        onChange={set}
      />
      {tab === 'board' && full && (
        <Button kind="tiny" onClick={() => form('say', { channel: 'board' })}>
          发布布告
        </Button>
      )}
      <div className="feedList scroll">
        {!entries.length && <Empty>{tab === 'log' ? '行动回执将显示在这里' : '暂无可见消息'}</Empty>}
        {page.items.map((o: Data, i: number) => {
          const words = text(o.message || o.ugc?.text || o.summary)
          const title =
            tab === 'log'
              ? o.title
              : tab === 'board'
                ? o.anonymous
                  ? '无名氏'
                  : o.sender_name
                : o.where || r.snap.zones?.[o.zone_id]?.name || '全境'
          const k = o.kind || ''
          // A public snapshot has only the headline. Match a detailed public push from this role and epoch.
          const field =
            tab === 'world' && o.id
              ? r.logs.find(
                  (log) =>
                    log.epoch === r.snap.world_epoch &&
                    log.data?.visibility === 'public' &&
                    log.data.id === o.id &&
                    log.data.kind === k
                )?.data
              : undefined
          const [tone, Icon] = (
            /fight|hunt|kill|beast|combat/.test(k) || o.ok === false
              ? ['red', Swords]
              : /ancient_realm|secret_realm/.test(k)
                ? ['ochre', Sparkles]
                : /trade|market|auction|contract/.test(k)
                  ? ['ochre', Landmark]
                : /make|forge|craft/.test(k)
                  ? ['blue', FlaskConical]
                  : tab === 'board'
                    ? ['blue', MessagesSquare]
                    : ['green', Sparkles]
          ) as [string, LucideIcon]
          return (
            <button
              type="button"
              className={'event ' + tone}
              key={o.id || i}
              onClick={() =>
                open(tab === 'log' && o.receipt ? 'battleReceipt' : 'details', {
                  receipt: o.receipt,
                  title: title || '详情',
                  data: field || o.data || o,
                  lead: words,
                  reply: tab === 'board' && !o.anonymous ? o.sender_id || o.from_id : undefined,
                  toName: o.sender_name || o.from_name,
                })
              }
            >
              <span className="eventIcon">
                <Icon size={15} />
              </span>
              <div>
                <div className="eventHead">
                  <strong>{text(title)}</strong>
                  <time>{text(o.at).split(' ').at(-1)?.slice(0, 5)}</time>
                </div>
                <p>{words}</p>
              </div>
            </button>
          )
        })}
      </div>
      <Pager state={page} label="见闻翻页" />
    </section>
  )
}
