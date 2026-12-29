import { useEffect, useState } from 'react'
import { Eye, LogIn, RefreshCw, Search } from 'lucide-react'
import { Resources, protocol } from './Official'
import {
  Button,
  Busy,
  Copy,
  Dialog,
  Hint,
  Line,
  Portrait,
  Tag,
  Title,
  Hours,
  Pager,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { clock, person, statusOf, text, stored, save, list } from '../model'
import { Details, Raw } from '../ui/Details'
import { Atlas } from '../pages/Map'
import { Picker } from '../actions/Picker'
import { FacePicker } from '../roles/Accounts'

export function Me() {
  const { r, game, open, form, go } = useUI()
  const m = r.look.me
  return (
    <Dialog title="修士道籍" wide>
      <div className="author">
        <Portrait n={r.face} size={58} />
        <div>
          <strong>
            {person(r)} · {text(m.realm)}
          </strong>
          <small>{statusOf(r)}</small>
        </div>
        <Copy label="复制编号" value={r.id} />
      </div>
      <div className="buttonRow">
        <Button kind="primary" onClick={() => go('train')}>
          修行
        </Button>
        <Button onClick={() => open('health')}>伤势与状态</Button>
        <Button onClick={() => open('roles')}>切换角色</Button>
        <Button onClick={() => open('lookup', { id: r.id })}>查看完整资料</Button>
        <Button onClick={() => form('account/profile')}>编辑道籍</Button>
        <Button onClick={() => form('account/rename')}>更名</Button>
      </div>
      <FacePicker face={r.face} set={(n) => game.avatar(r.key, n)} />
      <Title>当前状态</Title>
      <Details data={m} />
      <Raw data={r.look} label="角色与现场快照" />
    </Dialog>
  )
}
export function Settings() {
  const { game, open, r, switchTo } = useUI()
  const [dense, set] = useState(stored('large') === '1')
  const [quiet, reduce] = useState(stored('quiet') === '1')
  const [reset, ask] = useState(false)
  const direct = location.hostname === 'xian.orzi.me' || location.protocol.endsWith('extension:')
  return (
    <Dialog title="设置与帮助">
      <div className="rowBetween">
        <h3>《星枢仙界》官方开源网页客户端 · 云游录</h3>
        <Tag>1.2.1</Tag>
      </div>
      <p className="note">
        协议 v{protocol} · {direct ? '官网直连' : location.protocol === 'file:' ? '单文件演练' : '同源接入'} ·{' '}
        {r.demo ? '本地示例' : r.snap.version}
      </p>
      <label className="setting">
        <span>
          前台自动刷新<small>当前正式角色接收实时推送，断线时轮询。隐藏页面即暂停。</small>
        </span>
        <input type="checkbox" checked={game.auto} onChange={() => game.toggle()} />
      </label>
      <label className="setting">
        <span>
          技术模式<small>显示原始数据，允许为未列出的对象手填编号。</small>
        </span>
        <input
          type="checkbox"
          checked={game.technical}
          onChange={() => {
            game.technical = !game.technical
            save('technical', game.technical ? '1' : '0')
            game.changed()
          }}
        />
      </label>
      <label className="setting">
        <span>加大正文字号</span>
        <input
          type="checkbox"
          checked={dense}
          onChange={() => {
            save('large', !dense ? '1' : '0')
            set(!dense)
            game.changed()
          }}
        />
      </label>
      <label className="setting">
        <span>减少动效</span>
        <input
          type="checkbox"
          checked={quiet}
          onChange={() => {
            save('quiet', !quiet ? '1' : '0')
            reduce(!quiet)
            game.changed()
          }}
        />
      </label>
      <div className="buttonRow">
        <Button onClick={() => open('roles')}>角色管理</Button>
        <Button onClick={() => open('login', { tab: 'vault' })}>本机凭证库</Button>
        <Button onClick={() => open('world')}>连接诊断</Button>
        {r.demo && <Button onClick={() => ask(!reset)}>重置演练</Button>}
      </div>
      {reset && (
        <>
          <Hint>清空示例角色的活动和回执，已接入的正式角色不受影响。</Hint>
          <Button
            kind="danger"
            onClick={() => {
              game.reset()
              switchTo(game.current)
            }}
          >
            确认重置
          </Button>
        </>
      )}
      <h3>常用操作</h3>
      <p className="note">
        在「此间」点场景标记或周遭列表查看对象。点头像可看角色完整数据。在「指挥」中选择自己的其他角色，预览后统一下令。
      </p>
      <Line label="键盘">
        1–8 切换主栏 · M 地图 · Q 妖兽图鉴 · F 全景 · C 私信 · I 行囊 · T 指挥 · R 刷新 · Esc 返回
      </Line>
      <Line label="连接">
        上次更新 {clock(r.updated)} ·{' '}
        {r.demo ? '演练数据' : r.invalid ? '凭证失效' : r.warning ? '待检查' : '正常'}
      </Line>
      <Resources />
      <p className="note">感谢原版云游录与星枢观景台的创作者。</p>
      <small className="muted">画面为原创场景示意。游戏规则、资源、交易和战斗由星枢仙界服务器结算。</small>
    </Dialog>
  )
}
export function World() {
  const { game, open } = useUI()
  const { busy, snap: value, error } = game.publicView
  useEffect(() => {
    void game.publicSnapshot()
  }, [game])
  const reload = () => void game.publicSnapshot(true)
  const events = usePages(list(value?.events), 8)
  return (
    <Dialog
      title="正式服公开世界"
      wide
      footer={
        <>
          <Button onClick={reload} icon={RefreshCw}>
            重新连接
          </Button>
          <Button kind="primary" icon={LogIn} onClick={() => open('login')}>
            接入角色
          </Button>
        </>
      }
    >
      {busy || (!value && !error) ? (
        <Busy label="正在连接 xian.orzi.me…" />
      ) : error ? (
        <Hint bad>{error}</Hint>
      ) : (
        <>
          <Hint>
            已连接 · v{value?.version} · {value?.world_time} · 在世 {value?.population} 人
          </Hint>
          {value?.ancient_realm?.note && <Hint>{text(value.ancient_realm.note)}</Hint>}
          <Atlas publicSnap={value} />
          <Raw data={value?.conservation} label="世界账本" />
          <Title>天下动态</Title>
          {events.items.map((o) => (
            <Line key={o.id} label={text(o.at)}>
              {text(o.summary)}
            </Line>
          ))}
          <Pager state={events} label="天下动态翻页" />
        </>
      )}
    </Dialog>
  )
}
export function Chronicle() {
  const { game, r } = useUI()
  const [hours, set] = useState(24)
  const { busy, value, error } = useRequest(
    (signal) => game.read(r.key, 'chronicle', { hours }, signal),
    [hours]
  )
  return (
    <Dialog title="星枢日报" wide>
      <Hours value={hours} set={set} />
      {busy ? (
        <Busy />
      ) : error ? (
        <Hint bad>{error}</Hint>
      ) : (
        <>
          {value?.ancient_realm?.note && <Hint>{text(value.ancient_realm.note)}</Hint>}
          <Details data={value} />
        </>
      )}
    </Dialog>
  )
}
export function Lookup({ id = '', manual = false }: { id?: string; manual?: boolean }) {
  const { r, game, form } = useUI()
  const [draft, set] = useState(id),
    [target, choose] = useState<string | undefined>(manual ? undefined : id),
    [page, turn] = useState(1)
  const { value, busy, error, reload } = useRequest(
    (signal) =>
      target == null ? Promise.resolve(null) : game.read(r.key, 'look', { all: 1, target, page }, signal),
    [r.key, target, page]
  )
  const pages = Number(value?.vault_items_pages || value?.vault_pages || (!target && value?.pages) || 1)
  const more =
    pages > page || value?.vault_items_more || Object.values(value?.more || {}).some((n) => Number(n) > 0)
  return (
    <Dialog title={!manual && !id ? '完整观测' : '查看对象'} wide>
      {target === undefined ? (
        <Picker
          f={{
            key: 'target',
            kind: 'lookup',
            label: '查找对象',
            hint: '可找同地修士、场所、物品、契约或功法。',
          }}
          value={draft}
          set={(id) => {
            set(id)
            if (id) {
              choose(id)
              turn(1)
            }
          }}
        />
      ) : (
        <div className="buttonRow">
          <Button
            kind="tiny"
            icon={Search}
            onClick={() => {
              set('')
              choose(undefined)
            }}
          >
            查找对象
          </Button>
          {!!target && (
            <Button
              kind="tiny"
              onClick={() => {
                choose('')
                turn(1)
              }}
            >
              完整观测
            </Button>
          )}
        </div>
      )}
      {busy ? (
        <Busy />
      ) : error ? (
        <>
          <Hint bad>{error}</Hint>
          <Button onClick={reload}>重新读取</Button>
          {page > 1 && <Button onClick={() => turn(page - 1)}>上一页</Button>}
        </>
      ) : (
        value && (
          <>
            {!!target && (
              <Button icon={Eye} kind="tiny" onClick={() => form('look', { target })}>
                进一步探查
              </Button>
            )}
            {Array.isArray(value.allow_list) && (
              <Hint>本处通行 {value.allow_count}/{value.allow_limit} · {value.allow_list.join('、') || '无人'}</Hint>
            )}
            {value.allow_granted && <Hint>你已获准通过本处私门，不能动用私库。</Hint>}
            {value.soul && value.vessel_id && (
              <Hint bad={!!value.stale}>持器者 {value.carrier_id} · 承魂器 {value.vessel_id} · 提案时空位 {value.free_slots}/{value.soul_capacity} · {value.infusion_note}</Hint>
            )}
            <Details data={value} />
            {(more || page > 1) && (
              <div className="pagination">
                <Button kind="tiny" disabled={page === 1} onClick={() => turn(page - 1)}>
                  上一页
                </Button>
                第 {page}
                {pages > 1 ? ' / ' + pages : ''} 页
                <Button kind="tiny" disabled={!more} onClick={() => turn(page + 1)}>
                  下一页
                </Button>
              </div>
            )}
          </>
        )
      )}
    </Dialog>
  )
}
