import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  Clock3,
  Crosshair,
  DoorOpen,
  Eye,
  Flame,
  HandHeart,
  History,
  RefreshCw,
  Shield,
  ShieldCheck,
  Swords,
} from 'lucide-react'
import {
  type BattleReceipt,
  battleName as nameOf,
  beginBattle,
  latestReceipt,
  openingStrikes,
} from '../battleHistory'
import { endPractice, roundKey, startPractice } from '../practice'
import {
  type Data,
  display,
  list,
  fmt,
  text,
  tr,
  person,
  getZone,
  seedFace,
  classify,
  isSafe,
} from '../model'
import {
  Button,
  Row,
  Art,
  Portrait,
  Empty,
  Hint,
  Tag,
  Field,
  IconBtn,
  Tabs,
  Pager,
  usePages,
  useUI,
} from '../ui/controls'
import { Raw } from '../ui/Details'
import { Picker } from '../actions/Picker'
import { warning } from '../commands'
import { HealthBar } from './Health'

const modeName = (s: string) =>
  (({ move: '突围', use: '用物', guard: '援护', sacrifice: '燃寿', kill: '斩杀' }) as Data)[s] || tr(s)
const pct = (v: any) => (Number.isFinite(v) && v != null ? fmt(Math.round(Number(v) * 100)) + '%' : '—')
const range = (s: string) => (s === 'far' ? '远距' : s ? '近身' : '距离未知')
function Ward({ v }: { v: number }) {
  return (
    <div className="ward">
      <div>
        <span>护体</span>
        <b>{pct(v)}</b>
      </div>
      <progress
        className="wardBar"
        max={100}
        value={Math.min(100, Math.max(0, Number(v) * 100 || 0))}
        aria-label="护体"
      />
    </div>
  )
}
function BattleLog({ last, opened = true }: { last: Data; opened?: boolean }) {
  const { r } = useUI()
  const page = usePages(list(last.actions), 5, String(last.round))
  return (
    <details className="battleLog" open={opened}>
      <summary>
        <History size={18} />第 {last.round} 轮战报 <Tag>{range(last.range)}</Tag>
        {last.finished && <Tag tone="gold">已结束</Tag>}
        <ChevronDown size={16} />
      </summary>
      {page.items.map((a, i) => {
        const who = (id: string) => nameOf(r, id, last)
        const dice = Array.isArray(a.dice) ? a.dice : []
        const targets = Array.isArray(a.targets)
          ? a.targets.map(who).join('、')
          : a.targets
            ? who(a.targets)
            : ''
        const extras = [
          a.perfect ? '完美' : '',
          a.exposed ? '露出破绽' : '',
          a.soul_pressure ? '神识震慑' : '',
          a.mind_disturbed ? '心神受扰' : '',
          a.timeout ? '超时' : '',
          a.soul_stamina_loss ? '神识耗精 ' + fmt(a.soul_stamina_loss) : '',
          a.injury ? '负伤 ' + a.injury : '',
          a.routed ? '震退至 ' + getZone(r, a.routed) : '',
          a.soul_broken ? '心神溃散' : '',
          a.body_dead ? '肉身陨落' : '',
          a.escape != null ? (a.escape ? '成功脱身' : '突围受阻') + '（' + pct(a.chance) + '）' : '',
        ]
        return (
          <div className="moveLog" key={i}>
            <div className="moveWho">
              <b>{who(a.id)}</b>
              <Tag tone={a.id === r.id ? '' : 'gold'}>{modeName(a.mode) || '行动'}</Tag>
              {targets && <span>→ {targets}</span>}
              <small>
                护体 {pct(a.ward)}
                {a.soul_ward != null ? ' · 识海 ' + pct(a.soul_ward) : ''}
              </small>
            </div>
            {!!dice.length && (
              <div className="diceLine">
                <span className="dice">
                  {dice.map((v: any, j: number) => (
                    <i
                      key={j}
                      title={'第 ' + (j + 1) + ' 槽' + (v ? '成功' : '未成')}
                      className={v ? 'hit' : ''}
                    />
                  ))}
                </span>
                <span>
                  成功 {a.successes ?? dice.filter(Boolean).length}/{dice.length} 槽
                </span>
                {extras.filter(Boolean).map((v, j) => (
                  <strong key={j}>{v}</strong>
                ))}
              </div>
            )}
            {!dice.length && <small>{extras.filter(Boolean).join(' · ')}</small>}
            <small>
              {[
                Array.isArray(a.manuals)
                  ? a.manuals.map((name: any) => who(text(name))).join('、')
                  : text(a.manuals, ''),
                a.weapon_id && who(a.weapon_id),
                a.item_id && who(a.item_id),
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
            {list(a.hits).map((h, j) => (
              <div key={j} className="hitLine">
                {h.pursuit ? '追击 · ' : ''}
                <b className={h.blocked ? 'ink' : 'rust'}>{h.blocked ? '格挡' : '破防'}</b>
                {h.force_break ? '（破巧）' : ''} {who(h.target)} · 冲击 {pct(h.impact)}
                {h.soul_impact ? ' · 识海 ' + pct(h.soul_impact) : ''}
                {Object.entries(h.intercepted || {}).map(([id, n]) => (
                  <span key={id}>
                    {' '}
                    · {who(id)} 代挡 {pct(n)}
                  </span>
                ))}
              </div>
            ))}
            {Object.entries(a.manual_gains || {}).map(([k, v]) => (
              <div key={k} className="ink">
                {who(k)} 领悟 +{fmt(v)}%
              </div>
            ))}
          </div>
        )
      })}
      <Pager state={page} label="本轮行动翻页" />
      <Raw data={last} label="本轮完整记录" />
    </details>
  )
}
function Battlefield({ battle: b }: { battle: Data }) {
  const { r, game, confirm, form, notify } = useUI()
  const members = list(b.members)
  const others = members.filter((m) => m.id !== r.id)
  const self = members.find((m) => m.id === r.id)
  const [id, set] = useState(others.find((o) => o.beast)?.id || others[0]?.id || '')
  const foe = others.find((o) => o.id === id) || others[0]
  const [manual, choose] = useState(''),
    [focus, adjust] = useState(0)
  const [mode, change] = useState('action')
  const [dest, setDest] = useState(''),
    [item, pick] = useState(''),
    [now, tick] = useState(Date.now())

  const until = r.battleUntil ?? r.updated + Number(b.remaining || 0) * 1000
  const seconds = Math.max(0, Math.ceil((until - now) / 1000) || 0)
  const locked = b.submitted || !seconds || game.busy.has(r.key)
  const arts = list(b.manuals),
    m = arts.find((o) => o.id === manual)
  const maxSlots = Math.min(5, Math.max(0, Number(m?.slots ?? 2) || 2))
  const safeFocus = Math.min(focus, maxSlots)
  const rivals = usePages(others, 6),
    skills = usePages(arts, 5)
  const quick = usePages(
    list(r.look.bag).filter((o) => ['丹药', '符阵'].includes(classify(o))),
    5
  )
  const next = foe?.joins && b.round < foe.joins
  const costPer = Number(b.focus_effort ?? 4)
  const lastFetch = useRef(0)
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 300)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (!seconds && !r.demo && game.auto && !document.hidden && Date.now() - lastFetch.current > 4800) {
      lastFetch.current = Date.now()
      game.sync(r.key, 'fight').catch(() => {})
    }
  }, [seconds, game, r.key, game.auto])
  useEffect(() => {
    if (manual && !m) choose('')
  }, [m, manual])
  useEffect(() => {
    if (focus > maxSlots) adjust(maxSlots)
  }, [focus, maxSlots])
  function act(action: string) {
    const path = action === 'move' ? 'move' : action === 'use' ? 'use' : 'fight'
    const target = action === 'defend' || action === 'timeout' ? r.id : foe?.id
    const tactic = { ...(manual ? { manual_id: manual } : {}), focus: safeFocus }
    const body =
      path === 'move'
        ? { dest: dest.trim(), ...tactic }
        : path === 'use'
          ? { item_id: item, mode: 'auto' }
          : { mode: action, target_id: target, ...tactic }
    const name =
      path === 'fight' ? nameOf(r, target) : path === 'move' ? getZone(r, dest.trim()) : nameOf(r, item)
    confirm({
      path,
      body,
      roundKey: roundKey(b),
      title: '第 ' + b.round + ' 轮 · ' + modeName(action) + ' · ' + name,
      risk: action === 'move' ? '突围失败可能遭受追击。' : warning(path, body),
      successPage: 'combat',
    })
  }
  const sync = () => game.sync(r.key, 'fight').catch(() => notify('同步战况失败，请稍后重试。', true))
  return (
    <div className="sectionStack">
      {r.warning && <ResultCard />}
      <section className="card battle">
        <div className="battleArt">
          <div className="battleHead">
            <div>
              <span>{b.drill ? '交锋演练' : '交锋中'}</span>
              <b>
                第 {b.round} 轮{b.drill ? ' / 3' : ''}
              </b>
            </div>
            <div className={'battleClock' + (seconds <= 10 ? ' urgent' : '')} role="timer">
              <Clock3 size={17} />
              <b>{seconds}</b> 秒
            </div>
          </div>
          <div className="battlePair">
            <div>
              <strong>{person(r)}</strong>
              <Ward v={self?.ward} />
              {self?.soul_ward != null && <small>识海 {pct(self.soul_ward)}</small>}
            </div>
            <div className="vs">
              <Swords size={24} />
              <span>{range(b.range)}</span>
            </div>
            <div>
              <strong>{foe ? nameOf(r, foe.id) : '等待入场'}</strong>
              <Ward v={foe?.ward} />
              {foe?.soul_ward != null && <small>识海 {pct(foe.soul_ward)}</small>}
            </div>
          </div>
        </div>
        <div className="battleMetrics">
          <span>
            <Flame size={15} />
            气势 <b>{fmt(b.momentum)}</b>
          </span>
          <span>
            精力 <b>{fmt(r.look.me.stamina)}</b>
          </span>
          <span>
            本场已付 <b>{fmt(b.effort_paid ?? 0)} 精</b>
          </span>
          <IconBtn label="同步战况" icon={RefreshCw} onClick={sync} />
        </div>
        <div className="battleBody">
          {openingStrikes(r).map((line, i) => (
            <Hint key={i}>{line}</Hint>
          ))}
          <div className="battleHealth">
            <HealthBar />
          </div>
          {b.drill && <div className="drillLabel">脚本演练 · 固定示例战报，不消耗真实资源，不预测胜负</div>}
          <div className="rowBetween">
            <h3>选择目标</h3>
            <small>{b.submitted ? '已选' + modeName(b.action) + '，仍可突围' : '全员表态即结算'}</small>
          </div>
          <div className="memberList scroll">
            {rivals.items.map((o, i) => (
              <button key={o.id || i} className={foe?.id === o.id ? 'chosen' : ''} onClick={() => set(o.id)}>
                {o.beast ? <Art n={12} size={36} /> : <Portrait n={seedFace(o.id)} size={34} />}
                <div>
                  <b>{nameOf(r, o.id)}</b>
                  <small>
                    护体 {pct(o.ward)}
                    {o.soul_ward != null ? ' · 识海 ' + pct(o.soul_ward) : ''}
                    {o.joins > b.round ? ' · 第 ' + o.joins + ' 轮入场' : ''}
                  </small>
                </div>
                {o.id === foe?.id && <Crosshair size={15} />}
              </button>
            ))}
          </div>
          <Pager state={rivals} label="参战者翻页" />
          <Tabs
            active={mode}
            onChange={change}
            items={[
              ['action', '招式'],
              ['item', '用物'],
              ['run', '突围'],
            ]}
          />
          {mode !== 'item' ? (
            <>
              <div className="tactics">
                <div className="field">
                  <span>临场功法{m && skills.pages > 1 ? ' · ' + (m.name || nameOf(r, manual)) : ''}</span>
                  <div className="artChoices">
                    <button aria-pressed={!manual} onClick={() => choose('')}>
                      常式（沿用装备）· 2 槽
                    </button>
                    {skills.items.map((o, i) => (
                      <button key={o.id} aria-pressed={manual === o.id} onClick={() => choose(o.id)}>
                        {o.name ||
                          list(r.look.manuals).find((u) => u.id === o.id)?.name ||
                          '招式 ' + ((skills.page - 1) * 5 + i + 1)}
                        {o.style ? ' [' + o.style + ']' : ''} · {fmt(o.slots)} 槽
                      </button>
                    ))}
                  </div>
                  <Pager state={skills} label="临场功法翻页" />
                </div>
                <Field name="专注槽数">
                  <div className="focusSlots">
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        disabled={n > maxSlots}
                        title={n > maxSlots ? '当前招式上限 ' + maxSlots + ' 槽' : undefined}
                        aria-pressed={safeFocus === n}
                        onClick={() => adjust(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
              {m ? (
                <div className="manualStats">
                  {Object.keys(m.elements || {})
                    .map(tr)
                    .join(' / ')}{' '}
                  · 攻 {fmt(m.attack)} · 守 {fmt(m.guard)} · 身 {fmt(m.stride)} · 借势 {fmt(m.charge)} ·
                  首轮另耗 {fmt(m.effort)} 精
                </div>
              ) : (
                <div className="manualStats">
                  常式 · 固定 2 槽 · 0 招式耗精 · 0 借势（用 3～5 槽或借势请选具体功法）
                </div>
              )}
              <p className="note">
                专注每槽首轮另耗 {costPer} 精，已选 {safeFocus}/{maxSlots} 槽。
                {b.effort_paid > 0
                  ? '同档续招免基础耗精，换档由服务器核算差额。'
                  : '实际耗精随对手与招式变化。'}
              </p>
            </>
          ) : null}
          {!seconds && (
            <Hint bad>
              {b.drill
                ? '倒计时已结束。可查看超时战报或结束演练。'
                : '本轮已到时。等待服务器结算，请同步战况。'}
            </Hint>
          )}
          {mode === 'action' && (
            <div className="buttonRow">
              {foe && foe.beast && (
                <Button icon={Swords} kind="primary" disabled={locked || !!next} onClick={() => act('hunt')}>
                  猎妖
                </Button>
              )}
              {foe && !foe.beast && b.source === 'spar' && (
                <Button icon={Swords} kind="primary" disabled={locked || !!next} onClick={() => act('spar')}>
                  切磋
                </Button>
              )}
              {foe && !foe.beast && b.source !== 'spar' && !isSafe(r.look.zone) && !b.drill && (
                <Button icon={Swords} disabled={locked || !!next} onClick={() => act('rob')}>
                  斗法劫掠
                </Button>
              )}
              <Button icon={Shield} disabled={locked} onClick={() => act('defend')}>
                守御蓄势
              </Button>
              {foe && !foe.beast && (
                <Button icon={HandHeart} disabled={locked || !!next} onClick={() => act('guard')}>
                  援护
                </Button>
              )}
              {!b.drill && (
                <Button
                  disabled={locked}
                  onClick={() =>
                    form('fight', {
                      mode: foe?.beast ? 'hunt' : 'guard',
                      target_id: foe?.id,
                      manual_id: manual,
                      focus: safeFocus,
                    })
                  }
                >
                  更多招式
                </Button>
              )}
            </div>
          )}
          {mode === 'item' && (
            <>
              <Picker f={{ key: 'item_id', kind: 'bag', label: '服丹或激符' }} value={item} set={pick} />
              <div className="buttonRow">
                {quick.items.map((o) => (
                  <Button kind="tiny" key={o.id} onClick={() => pick(o.id)}>
                    {display(o)} ×{o.qty}
                  </Button>
                ))}
              </div>
              <Pager state={quick} label="常用丹符翻页" />
              <Button kind="primary full" disabled={!item || locked} onClick={() => act('use')}>
                核对用物
              </Button>
            </>
          )}
          {mode === 'run' && (
            <>
              <Picker f={{ key: 'dest', kind: 'zone', label: '突围地域或星门' }} value={dest} set={setDest} />
              <Button
                kind="primary"
                icon={DoorOpen}
                disabled={!dest.trim() || !seconds}
                onClick={() => act('move')}
              >
                尝试突围
              </Button>
            </>
          )}
          {b.drill ? (
            <div className="buttonRow end">
              {!seconds && <Button onClick={() => act('timeout')}>演示超时</Button>}
              <Button
                kind="link"
                onClick={() => {
                  endPractice(r)
                  game.changed()
                  notify('已退出交锋演练。')
                }}
              >
                退出演练
              </Button>
            </div>
          ) : (
            <div className="buttonRow">
              <Button kind="link" onClick={() => form('say')}>
                喊话
              </Button>
              <Button kind="link" onClick={() => form('trade')}>
                面交
              </Button>
            </div>
          )}
          <Raw data={b} label="当前交锋的完整快照" />
        </div>
      </section>
      <Reports />
    </div>
  )
}
export function ResultCard({ saved }: { saved?: BattleReceipt }) {
  const { r, go } = useUI()
  const receipt = saved || latestReceipt(r)
  const loot = usePages(receipt?.rewards || [], 6)
  if (!receipt) return null
  const { title, won, round, target, at, rewards, note } = receipt
  return (
    <section className={'card battleReceipt' + (won === false ? ' lost' : '')} aria-label="战斗回执">
      <div className="rowBetween">
        <h2>
          <Swords size={21} />
          {title}
        </h2>
        <Tag tone={won === false ? 'red' : 'gold'}>{r.demo ? '演练回执' : '战斗回执'}</Tag>
      </div>
      {receipt.strikes?.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
      <div className="receiptMeta">
        {[target, round ? '第 ' + round + ' 轮' : '', at].filter(Boolean).join(' · ')}
      </div>
      {rewards.length > 0 && (
        <div className="receiptLoot">
          {loot.items.map(({ label, value }, i) => (
            <div key={i}>
              {label} <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      <Pager state={loot} label="战利品翻页" />
      {note && !['战斗已结束', '交锋结束', '本轮已结算'].includes(note) && <p>{note}</p>}
      <div className="rowBetween">
        <small>
          {r.demo
            ? '演练奖励不会带入正式角色。'
            : !rewards.length
              ? '未收到额外的奖励明细。'
              : '按本次结算记录。'}
        </small>
        <Button kind="tiny" onClick={() => go('bag')}>
          查看行囊
        </Button>
      </div>
    </section>
  )
}
function Reports() {
  const { r } = useUI()
  const last = r.look.combat?.last_round || r.look.last_round
  const rows =
    r.demo && list(r.look.practiceHistory).length
      ? list(r.look.practiceHistory)
      : r.reports?.length
        ? r.reports
        : last
          ? [last]
          : []
  const page = usePages(rows, 3, String(rows[0]?.round))
  return rows.length ? (
    <section className="card pad">
      {page.items.map((l, i) => (
        <BattleLog key={l.round + '-' + i} opened={!i} last={l} />
      ))}
      <Pager state={page} label="战报翻页" />
    </section>
  ) : null
}
export function Combat() {
  const { r, open, form, target, go, game } = useUI()
  const l = r.look,
    b = l.combat
  const [tab, choose] = useState('beast')
  const beasts = list(l.here.pools).filter((p) => p.type !== 'resource')
  const shown = tab === 'beast' ? beasts : list(l.here.people)
  const page = usePages(shown, 6, tab)
  if (b) return <Battlefield key={roundKey(b)} battle={b} />
  return (
    <div className="sectionStack">
      <ResultCard />
      <section className="card battle">
        <div className="battleArt idle">
          <div>
            <h2>斗法</h2>
            <span>
              {l.zone.name} · {latestReceipt(r) ? '已离开战场' : '尚未交锋'}
            </span>
          </div>
          {r.demo ? (
            <Button
              icon={Swords}
              onClick={() => {
                startPractice(r)
                beginBattle(r)
                game.changed()
              }}
            >
              演练一场
            </Button>
          ) : (
            <Button icon={Eye} onClick={() => open('plan', { plan: 'fight' })}>
              风险推演
            </Button>
          )}
        </div>
        <div className="battleBody">
          <div className="buttonRow">
            <Button kind="primary" icon={ShieldCheck} onClick={() => form('fight', { mode: 'guard' })}>
              登记护卫
            </Button>
            <Button onClick={() => form('fight')}>选择招式</Button>
            <Button onClick={() => open('plan', { plan: 'fight' })}>风险推演</Button>
            <Button onClick={() => open('bestiary')}>妖兽图鉴</Button>
            <Button onClick={() => go('team')}>多人协同</Button>
            {l.me.guarding && (
              <Button onClick={() => form('fight', { mode: 'guard', target_id: 'stop' })}>解除护卫</Button>
            )}
          </div>
          <p className="note">
            {r.demo
              ? '点击「演练一场」进入三轮教学示例（正式服交锋不限轮数，直至破防或脱身），体验出招、守御、援护、用物和突围。'
              : '遭遇交锋时这里将显示参战者、倒计时和本轮招式。可提前登记随行护卫。'}
          </p>
        </div>
      </section>
      <Reports />
      <section className="card pad">
        <Tabs
          active={tab}
          onChange={choose}
          items={[
            ['beast', '此地妖兽'],
            ['person', '同域修士'],
          ]}
        />
        {page.items.map((o) => (
          <Row
            key={o.id}
            name={display(o)}
            meta={
              tab === 'beast'
                ? ['余 ' + o.stock, o.scattered ? '受惊暂匿' : '', text(o.threat, '威胁未知')]
                    .filter(Boolean)
                    .join(' · ')
                : text(o.realm)
            }
            left={tab === 'beast' ? <Art n={12} /> : <Portrait n={o.face ?? seedFace(o.id)} />}
            onClick={() => target(o, tab)}
          />
        ))}
        <Pager state={page} label="目标翻页" />
        {!shown.length && (
          <Empty extra={<Button onClick={() => go('map')}>查看山河图</Button>}>此地暂无可见目标</Empty>
        )}
      </section>
    </div>
  )
}
