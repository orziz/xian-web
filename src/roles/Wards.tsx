import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { type Data, errText, fmt, list, person, text } from '../model'
import {
  Button,
  Busy,
  Copy,
  Dialog,
  Empty,
  Field,
  Hint,
  IconBtn,
  Row,
  Title,
  Choices,
  Pager,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { command } from '../commands'

function WardRow({ ward: w, hours }: { ward: Data; hours: number }) {
  const { r, open, confirm } = useUI()
  const [editing, edit] = useState(false),
    [limit, setLimit] = useState(''),
    [error, fail] = useState('')
  const cap = w.play_daily_limit === -1 ? '不限' : fmt(w.play_daily_limit) + ' 石'
  const notes = [
    w.realm,
    w.zone_name,
    w.safety === 'safe' ? '安全区' : w.safety === 'wild' ? '荒野' : '',
    w.in_combat ? '交锋中' : '',
    w.injured_min > 0 ? '负伤余 ' + fmt(w.injured_min) + ' 分钟' : '',
  ].filter(Boolean)
  const details = () => {
    const { letter, highlights, events_count, play_daily_limit, ...other } = w
    open('details', {
      title: text(w.name) + ' · 近 ' + hours + ' 小时',
      lead: text(letter, ''),
      data: {
        highlights,
        events_count,
        play_daily_limit: cap,
        ...other,
      },
    })
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!r.look.me.is_owner_token || !w.id) return
    try {
      const cmd = command('account/limit', { target_id: w.id, limit }, r)
      fail('')
      confirm({
        ...cmd,
        title:
          '调整' +
          text(w.name) +
          '的限额 · ' +
          (cmd.body.limit === -1 ? '不限' : fmt(cmd.body.limit) + ' 石/日'),
      })
    } catch (e) {
      fail(errText(e))
    }
  }
  return (
    <Row
      name={text(w.name)}
      onClick={details}
      meta={
        <>
          {notes.join(' · ')}
          <br />
          今日流转 {fmt(w.play_daily_used)} 石 / {cap} · 查看家书与行迹
        </>
      }
      right={
        r.look.me.is_owner_token && w.id ? (
          <Button
            kind="tiny"
            aria-pressed={editing}
            onClick={() => {
              setLimit(String(w.play_daily_limit ?? ''))
              fail('')
              edit(!editing)
            }}
          >
            {editing ? '收起' : '限额'}
          </Button>
        ) : null
      }
      bottom={
        editing && r.look.me.is_owner_token ? (
          <form onSubmit={submit}>
            <Field name={text(w.name) + ' · 每日灵石流转限额'} tip="以灵石为单位，填 -1 表示不限。">
              <input
                type="number"
                min={-1}
                step={1}
                required
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
            </Field>
            <div className="buttonRow">
              <Button onClick={() => setLimit('-1')}>不限</Button>
              <Button type="submit" kind="primary">
                核对操作
              </Button>
            </div>
            {error && <Hint bad>{error}</Hint>}
          </form>
        ) : null
      }
    />
  )
}

export function Wards() {
  const { game, r, form } = useUI()
  const [hours, set] = useState(24)
  const [code, show] = useState(''),
    [waiting, wait] = useState(false),
    [failure, fail] = useState('')
  const { value, busy, error, reload } = useRequest(
    (signal) => (r.demo ? Promise.resolve(null) : game.read(r.key, 'account/wards', { hours }, signal)),
    [r.key, hours]
  )
  const page = usePages(list(value?.wards), 5, r.key + hours)
  async function create() {
    if (waiting || !r.look.me.can_bind_code) return
    wait(true)
    fail('')
    show('')
    try {
      const result = await game.execute(r.key, { path: 'account/bind-code', title: '生成认主暗号', body: {} })
      const next = result.data?.bind_code || result.data?.code
      if (!result.ok) fail(result.message)
      else if (!next) fail('未收到认主暗号，请核对角色状态。')
      else show(next)
    } catch (e) {
      fail(errText(e))
    } finally {
      wait(false)
    }
  }
  return (
    <Dialog title="名下角色" seal={person(r)} wide locked={waiting}>
      <Hint>游玩凭证可查看简报，绑定角色、调整限额需主人凭证。指挥角色时仍需接入各自的凭证。</Hint>
      {r.demo ? (
        <p>请先切换到已连接的正式角色。</p>
      ) : (
        <>
          <Title right={<IconBtn icon={RefreshCw} label="刷新简报" onClick={reload} disabled={busy} />}>
            门下简报
          </Title>
          <Choices
            label="统计范围"
            active={String(hours)}
            onChange={(v) => set(+v)}
            items={[1, 6, 12, 24, 48, 72, 168].map((n) => [String(n), n === 168 ? '7 天' : n + ' 小时'])}
          />
          {busy ? (
            <Busy />
          ) : error ? (
            <Hint bad>{error}</Hint>
          ) : page.total ? (
            <>
              {page.items.map((w) => (
                <WardRow key={w.id} ward={w} hours={value?.window_hours ?? hours} />
              ))}
              <Pager label="名下角色翻页" state={page} />
            </>
          ) : (
            <Empty>暂无绑定角色</Empty>
          )}
          {r.look.me.is_owner_token && (
            <Button onClick={() => form('account/bind-owner')}>使用认主暗号绑定</Button>
          )}
          {r.look.me.can_bind_code && (
            <Button loading={waiting} onClick={create}>
              生成认主暗号
            </Button>
          )}
          {code && (
            <>
              <Hint>认主暗号生成后 30 分钟内有效。请仅交给要绑定的主人。</Hint>
              <div className="secret">
                角色编号 {r.id} <Copy value={r.id} />
              </div>
              <div className="secret">
                认主暗号 {code} <Copy value={code} />
              </div>
            </>
          )}
          {failure && <Hint bad>{failure}</Hint>}
        </>
      )}
    </Dialog>
  )
}
