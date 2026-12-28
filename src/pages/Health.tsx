import { useEffect, useState } from 'react'
import { HeartPulse, ChevronRight } from 'lucide-react'
import { type Role, fmt, list, text, tr } from '../model'
import { Button, Dialog, Hint, Tag, Title, Pager, usePages, useUI } from '../ui/controls'

type Effect = { name: string; value: string; note: string; tone: string }
function health(r: Role, now = Date.now()) {
  const l = r.look,
    m = l.me,
    active = r.demo ? l.active_effects || {} : r.effects || l.active_effects || {},
    a = { ...m, ...active }
  const effects: Effect[] = []
  const elapsed = Math.max(0, Math.floor((now - (r.effectsAt || r.updated)) / 60000))
  const time = (v: number) => (v > elapsed ? '约 ' + fmt(v - elapsed) + ' 分钟' : '待复查')
  const add = (name: string, value: string, note: string, tone = 'red') =>
    effects.push({ name, value, note, tone })
  if (a.body_dead) add('残魂', '失去肉身', '查看转世、寄器或夺舍，先核对私产和风险。')
  else if (a.life_expired) add('寿元', '已到大限', '尽快查看自身道籍，核对剩余寿元。')
  const injury = a.injured_min_left ?? a.injured_min
  if (injury > 0) add('受伤', time(injury), '这是剩余伤时。交锋中的护体与受伤时间分开计算。')
  else if (a.injury) add('伤势', text(a.injury), '来自当前角色状态。')
  if (a.body_strain > 0 || a.strain > 0)
    add('劳损', fmt(a.body_strain || a.strain), '休息或补养可缓解，继续淬体前留意负荷。', 'gold')
  if (a.meridians && typeof a.meridians === 'string') add('经脉', a.meridians, '当前经脉状态。', 'gold')
  if (a.demon_taint > 0) add('魔障', fmt(a.demon_taint), '留意研习和使用物品产生的变化。')
  if (a.sha > 0 || a.sha_purge_h || a.sha_gain_h)
    add(
      '煞气',
      fmt(a.sha, '变化中'),
      a.sha_purge_h
        ? '每时可化煞 ' + fmt(a.sha_purge_h)
        : a.sha_gain_h
          ? '每时积煞 ' + fmt(a.sha_gain_h)
          : '当前积累的煞气。',
      'gold'
    )
  if (a.laden) add('重载', '', '出行前检查行囊与路耗。', 'gold')
  if (a.protected_meridians || a.break_bonus_pct)
    add('护脉', a.break_bonus_pct ? '破境 +' + fmt(a.break_bonus_pct) + '%' : '生效中', '经脉受到保护。', '')
  if (a.veil_min_left > 0 || a.veiled)
    add('敛息', a.veil_min_left ? time(a.veil_min_left) : fmt(a.veiled) + ' 阶', '敛息效果正在生效。', '')
  if (a.buff_min_left > 0)
    add(
      '丹药',
      time(a.buff_min_left),
      a.buff_qi_pct ? '行气变化 ' + fmt(a.buff_qi_pct) + '%' : '药力尚在。',
      ''
    )
  for (const e of list(a.debuffs))
    if (e.name)
      add(text(e.name), e.remaining_min ? time(e.remaining_min) : '', text(e.note, '服务端返回的其他状态。'))
  if (typeof active.flow === 'string' && active.flow) add('气机', active.flow, '当前角色的灵力流转。', '')
  if (Array.isArray(a.resonance) && a.resonance.length)
    add('周天', a.resonance.map((v: any) => tr(text(v))).join('、'), '当前生效的周天共鸣。', '')
  return effects
}
function useHealth(r: Role) {
  const [, refresh] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => refresh((v) => v + 1), 15000)
    return () => clearInterval(timer)
  }, [])
  return health(r)
}
export function HealthBar({ compact = false }: { compact?: boolean }) {
  const { r, open } = useUI()
  const rows = useHealth(r)
  if (!rows.length) return null
  const limit = compact ? 2 : 4
  return (
    <button
      className={'healthBar' + (compact ? ' mini' : '')}
      onClick={() => open('health')}
      aria-label="查看伤势与状态"
    >
      <HeartPulse size={16} />
      {rows.slice(0, limit).map((e, i) => (
        <Tag key={i} tone={e.tone}>
          {e.name} {e.value}
        </Tag>
      ))}
      {rows.length > limit && <small>+{rows.length - limit}</small>}
      <ChevronRight size={15} />
    </button>
  )
}
export function HealthDetails() {
  const { r, game, notify, go, form } = useUI()
  const rows = useHealth(r)
  const page = usePages(rows, 6)
  const last = r.look.combat?.last_round || r.look.last_round || r.reports?.[0]
  const report = list(last?.actions).find((o) => o.id === r.id)
  return (
    <Dialog title="伤势与状态">
      <Title icon={HeartPulse}>{r.look.me.name}</Title>
      {page.items.map((e, i) => (
        <div className="condition" key={i}>
          <div className="rowBetween">
            <b>{e.name}</b>
            <Tag tone={e.tone}>{e.value || '生效中'}</Tag>
          </div>
          <p className="note">{e.note}</p>
        </div>
      ))}
      <Pager state={page} label="伤势与状态翻页" />
      {!rows.length && (
        <Hint>
          {r.effects || r.look.active_effects
            ? '当前没有显示的异常或增益。'
            : '暂未取得详细状态，请刷新查看。'}
        </Hint>
      )}
      {!!report?.injury && (
        <Hint bad>
          第 {last.round} 轮受伤记录为 {text(report.injury)}。这是当时的战报，当前伤势请看上方。
        </Hint>
      )}
      {r.effectsError && <Hint bad>本次没有取得新的状态详情。请稍后刷新。</Hint>}
      {rows.some((e) => ['劳损', '受伤', '伤势'].includes(e.name)) && (
        <p className="note">需要他人疗伤时，请与医者在同一地点，请对方发起渡气面交，再到坊市核对提案。</p>
      )}
      <div className="buttonRow">
        <Button kind="primary" onClick={() => go('bag', { tab: '丹药' })}>
          查看丹药
        </Button>
        <Button onClick={() => form('trade', { action: 'offer', heal: true, my_qi: 50 })}>为他人渡气</Button>
        <Button
          onClick={async () => {
            await game.status(r.key)
            notify(r.effectsError ? '暂时未能更新' : '状态已更新', r.effectsError)
          }}
        >
          刷新状态
        </Button>
      </div>
    </Dialog>
  )
}
