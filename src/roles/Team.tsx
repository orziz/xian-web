import { useEffect, useRef, useState } from 'react'
import { CheckCheck, Eye, Plus, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import {
  type Data,
  type Command,
  type Role,
  type Report,
  currentZone,
  errText,
  fmt,
  getZone,
  list,
  person,
  statusOf,
} from '../model'
import {
  Button,
  Hint,
  IconBtn,
  Portrait,
  Row,
  Tag,
  Title,
  Choices,
  Pager,
  usePages,
  useUI,
} from '../ui/controls'
import { roundKey } from '../practice'
import { Picker } from '../actions/Picker'

const options: Record<string, string> = {
  meditate: '集体打坐',
  stop: '集体收功',
  guard: '护卫指定角色',
  release: '解除护卫',
  move: '一同赶路',
  study: '观照天地',
  temper: '淬体',
  defend: '各自守御',
  take: '同地采集',
}
type Entry = { key: string; cmd: Command; zoneId: string; preview?: Data; skip?: string }
export function Team() {
  const { r, game, open, notify, switchTo } = useUI()
  const [action, set] = useState('meditate')
  const [leader, lead] = useState(r.id),
    [dest, target] = useState(''),
    [pool, resource] = useState('')
  const [selection, choose] = useState<string[]>(
    game.allies.filter((a) => !a.invalid && a !== r).map((a) => a.key)
  )
  const [pending, wait] = useState(false),
    [plan, review] = useState<Entry[]>(),
    [reports, collect] = useState<Report[]>([]),
    [running, send] = useState(false)
  const [done, finish] = useState(false),
    [ack, agree] = useState(false)
  const ctl = useRef<AbortController | null>(null),
    gate = useRef(false)
  useEffect(() => () => ctl.current?.abort(), [])
  function change(k: string) {
    set(k)
    review(undefined)
    collect([])
    finish(false)
    agree(false)
  }
  const allies = game.allies
  const leaders = usePages(allies, 6)
  const page = usePages(allies, 6),
    previewPage = usePages(plan || [], 6, action)
  const allow = (a: Role) => !a.invalid && !(action === 'guard' && a.id === leader)
  const selected = allies.filter((a) => allow(a) && selection.includes(a.key))
  const poolList = list(r.look.here.pools).filter((p) => p.type === 'resource')
  async function syncAll() {
    wait(true)
    let errors = 0
    for (const a of allies) {
      try {
        await game.sync(a.key)
      } catch {
        errors++
      }
    }
    wait(false)
    notify(errors ? '有 ' + errors + ' 个角色未刷新，请检查凭证和网络。' : '角色状态已更新。', !!errors)
  }
  async function prepare() {
    if (gate.current || !selected.length) return
    if (action === 'move' && !r.snap.zones[dest]) {
      notify('请先选择目标地域。', true)
      return
    }
    if (action === 'take' && !pool) {
      notify('请先选择当前采点。', true)
      return
    }
    gate.current = true
    wait(true)
    collect([])
    finish(false)
    agree(false)
    const next: Entry[] = []
    try {
      for (const a of selected) {
        let cmd: Command = { path: 'train', body: { action }, title: options[action] }
        if (['guard', 'release', 'defend'].includes(action))
          cmd = {
            path: 'fight',
            title: options[action],
            body: {
              mode: action === 'defend' ? 'defend' : 'guard',
              target_id: action === 'release' ? 'stop' : action === 'defend' ? a.id : leader,
            },
          }
        if (action === 'move')
          cmd = { path: 'move', title: '前往' + getZone(r, dest), body: { dest }, successPage: 'home' }
        if (action === 'take') cmd = { path: 'take', title: '采集一份', body: { target_id: pool, qty: 1 } }
        const e: Entry = { key: a.key, zoneId: a.look.zone.id, cmd }
        try {
          if (!a.demo) await game.sync(a.key, 'here')
          e.zoneId = a.look.zone.id
          if (cmd.path === 'fight' || cmd.path === 'move') cmd.roundKey = roundKey(a.look.combat)
          if (action === 'defend' && !a.look.combat) e.skip = '未处于交锋中'
          if (action === 'release' && a.look.combat) e.skip = '战时请在斗法界面操作'
          if (action === 'guard' && allies.find((b) => b.id === leader)?.look.zone.id !== a.look.zone.id)
            e.skip = '未与保护对象同域'
          if (action === 'take' && !list(a.look.here.pools).some((p) => p.id === pool && p.stock !== 0))
            e.skip = '当前看不到该采点或余量不足'
          if (action === 'move') {
            if (a.look.zone.id === dest) e.skip = '已经到达'
            else {
              e.preview = await game.preview(a.key, 'move', { dest })
              if (!e.preview.ready || !list(e.preview.route).length) e.skip = e.preview.note || '无法直达'
            }
          }
        } catch (err) {
          e.skip = errText(err)
        }
        next.push(e)
      }
      review(next)
    } finally {
      wait(false)
      gate.current = false
    }
  }
  async function execute() {
    if (!plan || gate.current || done) return
    gate.current = true
    send(true)
    ctl.current = new AbortController()
    try {
      await game.dispatch(
        plan.filter((e) => !e.skip),
        (res) => collect((prev) => [...prev, res]),
        ctl.current.signal
      )
      finish(true)
    } catch (e) {
      notify(errText(e), true)
    } finally {
      send(false)
      gate.current = false
    }
  }
  const valid = plan?.filter((e) => !e.skip) || []
  return (
    <div className="sectionStack">
      <section className="card pad team">
        <Title
          icon={Users}
          right={
            <Button icon={Plus} kind="tiny" onClick={() => open('login')} disabled={running || pending}>
              添加角色
            </Button>
          }
        >
          多号指挥
        </Title>
        <Hint>
          {r.demo
            ? '正在演练。三个示例角色只在本页生效。'
            : '仅操作已接入的自有角色。每个角色使用自己的凭证、精力和库存。'}{' '}
          每次只执行一轮，不自动重复。
        </Hint>
        {!plan ? (
          <fieldset disabled={pending || running}>
            <div className="rowBetween">
              <h3>选择执行角色</h3>
              <div className="inline">
                <button
                  type="button"
                  className="textBtn"
                  onClick={() =>
                    choose(
                      selected.length === allies.filter(allow).length
                        ? []
                        : allies.filter(allow).map((a) => a.key)
                    )
                  }
                >
                  {selected.length && selected.length === allies.filter(allow).length ? '全不选' : '全选'}
                </button>
                <IconBtn label="刷新全部角色" icon={RefreshCw} onClick={syncAll} />
              </div>
            </div>
            {page.items.map((a) => (
              <div
                className={'teamRow' + (allow(a) && selection.includes(a.key) ? ' selected' : '')}
                key={a.key}
              >
                <label>
                  <input
                    type="checkbox"
                    aria-label={'选择' + person(a)}
                    disabled={!allow(a)}
                    checked={allow(a) && selection.includes(a.key)}
                    onChange={(e) =>
                      choose(e.target.checked ? [...selection, a.key] : selection.filter((k) => k !== a.key))
                    }
                  />
                  <Portrait n={a.face} />
                  <div>
                    <b>
                      {person(a)} {a === r && <Tag>当前</Tag>}
                    </b>
                    <small>
                      {currentZone(a)} · {statusOf(a)} · 精力 {fmt(a.look.me.stamina)}
                    </small>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => (a === r ? open('me') : switchTo(a.key))}
                  className="textBtn"
                >
                  {a === r ? '详情' : '切换'}
                </button>
              </div>
            ))}
            <Pager state={page} label="指挥角色翻页" />
            <h3>下达指令</h3>
            <div className="orderGrid">
              {Object.entries(options).map(([k, t]) => (
                <button className={k === action ? 'selected' : ''} key={k} onClick={() => change(k)}>
                  {t}
                </button>
              ))}
            </div>
            {action === 'guard' && (
              <>
                <Choices
                  label="保护对象"
                  tip={
                    '已选 ' +
                    (allies.find((a) => a.id === leader)?.look.me.name || '无') +
                    ' · 仅同域角色可护卫。跨域随行还受精力和活跃时间限制。'
                  }
                  active={leader}
                  onChange={lead}
                  items={leaders.items.map((a) => [
                    a.id,
                    <>
                      <Portrait n={a.face} size={30} />
                      {person(a)} · {currentZone(a)}
                    </>,
                  ])}
                />
                <Pager state={leaders} label="保护对象翻页" />
              </>
            )}
            {action === 'move' && (
              <Picker f={{ key: 'dest', kind: 'zone', label: '共同目的地' }} value={dest} set={target} />
            )}
            {action === 'take' && (
              <Picker
                f={{
                  key: 'pool',
                  kind: 'resource',
                  label: '当前采点',
                  hint: '每位角色采一份，以服务器逐次结算为准。',
                }}
                value={pool}
                set={resource}
              />
            )}
            <Button
              kind="primary full"
              icon={Eye}
              loading={pending}
              disabled={!selected.length}
              onClick={prepare}
            >
              预览指令 · {selected.length} 人
            </Button>
          </fieldset>
        ) : (
          <>
            <div className="rowBetween">
              <h3>{options[action]}</h3>
              <Tag>{valid.length} 人可执行</Tag>
            </div>
            {previewPage.items.map((e) => {
              const a = game.has(e.key) ? game.get(e.key) : null
              const report = reports.find((o) => o.key === e.key)
              return (
                <div className="dispatch" key={e.key}>
                  <Row
                    left={<Portrait n={a?.face} />}
                    name={a ? person(a) : '已断开'}
                    meta={[
                      a && currentZone(a),
                      e.cmd.body.dest && ' → ' + getZone(r, e.cmd.body.dest),
                      action === 'guard'
                        ? allies.find((b) => b.id === leader)?.look.me.name
                        : action === 'take'
                          ? poolList.find((p) => p.id === pool)?.name
                          : null,
                      e.preview?.note,
                      e.skip,
                      report?.message,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    right={
                      <Tag tone={report && !report.ok ? 'red' : e.skip ? 'gold' : ''}>
                        {report
                          ? report.pending
                            ? '待结算'
                            : report.ok
                              ? '完成'
                              : report.unknown
                                ? '待核对'
                                : '失败'
                          : e.skip
                            ? '跳过'
                            : done
                              ? '未发送'
                              : '待执行'}
                      </Tag>
                    }
                  />
                  {e.preview && (
                    <Button
                      kind="link"
                      onClick={() => open('details', { title: '行程与风险', data: e.preview })}
                    >
                      查看行程与风险
                    </Button>
                  )}
                  {report?.data && (
                    <Button
                      kind="link"
                      onClick={() => open('details', { title: '操作回执', data: report.data })}
                    >
                      查看回执
                    </Button>
                  )}
                </div>
              )
            })}
            <Pager state={previewPage} label="指令翻页" />
            {done ? (
              <Hint>
                已完成 {reports.filter((a) => a.ok && !a.pending).length} 个，待结算{' '}
                {reports.filter((a) => a.pending).length} 个，失败或待核对{' '}
                {reports.filter((a) => !a.ok).length} 个，未执行 {plan.length - reports.length} 个。
              </Hint>
            ) : (
              <>
                <Hint bad>
                  将依次执行。中止仅取消尚未发送的指令，已执行的操作不能回滚。
                  {action === 'move' ? '移动会收功，荒野可能遇袭。' : ''}
                </Hint>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={ack}
                    disabled={running}
                    onChange={(e) => agree(e.target.checked)}
                  />
                  我已核对各角色和操作
                </label>
              </>
            )}
            <div className="buttonRow end">
              {running ? (
                <Button kind="danger" onClick={() => ctl.current?.abort()}>
                  停止余下指令
                </Button>
              ) : (
                <Button onClick={() => change(action)}>{done ? '返回指挥' : '返回调整'}</Button>
              )}
              {!done && (
                <Button
                  kind="primary"
                  icon={CheckCheck}
                  disabled={!valid.length || !ack}
                  loading={running}
                  onClick={execute}
                >
                  {r.demo ? '确认演练' : '确认下令'} · {valid.length} 人
                </Button>
              )}
            </div>
          </>
        )}
      </section>
      <section className="card pad">
        <Title icon={ShieldCheck}>授权与管理</Title>
        <div className="buttonRow">
          <Button onClick={() => open('roles')}>角色管理</Button>
          <Button onClick={() => open('wards')}>名下角色</Button>
          <Button onClick={() => open('login', { tab: 'vault' })}>本机凭证库</Button>
        </div>
      </section>
    </div>
  )
}
