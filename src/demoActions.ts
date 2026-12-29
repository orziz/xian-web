import { type Role, type Data, baseZones, display, person, tr, list } from './model'
import { practiceStep } from './practice'
import { sampleBuild, sampleExtension, sampleVisit } from './demoEstate'
import { profiles, stock, sampleHere, makeZone } from './demo'

export function demoRead(r: Role, path: string, q: Data): Data {
  const { look: l, snap: s } = r
  if (path === 'messages') {
    const n = Math.max(1, Math.min(50, Number(q.limit) || 50))
    const rows =
      q.channel === 'room'
        ? list(l.messages)
        : q.channel === 'board'
          ? [...list(s.board)].reverse()
          : list(l.demoLetters).filter(
              (m) =>
                m.channel === q.channel &&
                (q.channel !== 'org' || m.to_id === q.org_id) &&
                (!q.unread || m.unread)
            )
    return {
      world_epoch: 'sample',
      unread_only: !!q.unread,
      messages: q.unread ? rows.slice(0, n) : rows.slice(-n),
    }
  }
  if (path === 'contracts')
    return {
      contracts: list(s.contracts).filter(
        (c) =>
          (!q.zone || c.zone_id === q.zone) &&
          (!q.mine || c.creator_id === r.id) &&
          (!q.place || c.place_id === q.place)
      ),
    }
  if (path === 'account/wards') return { wards: [] }
  if (path === 'chronicle') return { events: s.events }
  if (q.target === 'npc_yun' && list(l.here.people).some((o) => o.id === q.target))
    return {
      id: 'npc_yun',
      name: '云游子',
      npc_shop: {
        owner_org_id: 'org_cloud',
        can_appoint_steward: true,
        steward_id: 'demo_3',
        sell_prices: { tea_leaf: 6, spirit_herb: 8, spirit_ore: 12 },
      },
      npc_stock: { tea_leaf: 12, spirit_herb: 16, spirit_ore: 8 },
      npc_lots: [{ id: 'it_shelf', key: 'jade', display_name: '月华玉佩', unit: 50, qty: 1 }],
    }
  if (q.target === 'org_cloud')
    return {
      ...s.orgs[0],
      members: profiles.map(([name, realm], n) => ({ name, realm, actor_id: 'demo_' + (n + 1) })),
      applications: [
        { id: 'petition_mo', actor_id: 'p_mo', name: '墨离' },
        { id: 'petition_su', actor_id: 'p_su', name: '苏望舒' },
      ],
    }
  if (q.target === 'pl_cloud' && list(l.here.places).some((o) => o.id === q.target))
    return {
      ...list(l.here.places).find((o) => o.id === q.target),
      vault_stones: 310,
      vault_items_pages: 2,
      vault_items_page: q.page || 1,
      vault_items_total: 8,
      vault_items: stock
        .slice(q.page === 2 ? 6 : 0, q.page === 2 ? 8 : 6)
        .map(([key, name, kind, qty]) => ({ id: 'it_vault_' + key, key, name, kind, qty })),
    }
  if (q.target === 'p_ning' && list(l.here.people).some((o) => o.id === q.target))
    return {
      ...list(l.here.people).find((o) => o.id === q.target),
      visible_items: stock
        .slice(0, 8)
        .map(([key, name, kind, qty]) => ({ id: 'it_ning_' + key, key, name, kind, qty })),
    }
  if (q.plan)
    return {
      plan: q.plan,
      note: '示例推演只展示操作流程。接入角色后读取正式服数据。',
      ...(q.plan === 'fight'
        ? { pools: l.here.pools }
        : q.plan === 'market'
          ? { contracts: s.contracts }
          : q.plan === 'make'
            ? { bag: l.bag }
            : q.plan === 'move'
              ? { neighbors: l.zone.neighbors }
              : { me: l.me, manuals: l.manuals }),
    }
  if (!q.target || q.target === r.id) return l
  const ps = l.here.plots
  if (ps?.free_std_first === q.target)
    return {
      id: q.target,
      name: '普通空地',
      price: ps.std_deed_price,
      daily_tax: ps.std_daily_tax,
      land_fee: ps.std_land_fee,
    }
  const item = [
    ...Object.values(l.here).flat(),
    ...list(ps?.free_prime),
    ...list(l.bag),
    ...list(s.orgs),
    ...list(s.contracts),
  ].find((o) => o.id === q.target)
  if (!item && baseZones[q.target]) return baseZones[q.target]
  if (!item) throw new Error('演练中查不到这个对象。')
  return item
}
export function demoWrite(r: Role, path: string, b: Data, allies: Role[] = []): Data {
  const l = r.look,
    m = l.me,
    h = l.here
  if (path === 'messages/read') {
    if (b.world_epoch !== r.snap.world_epoch) throw new Error('来信已过期，请重新收信。')
    for (const m of list(l.demoLetters)) if (m.channel === 'dm' && b.ids.includes(m.id)) m.unread = false
    l.unread_dms = list(l.demoLetters).filter((m) => m.channel === 'dm' && m.unread).length
    return { note: '已读' }
  }
  if (path === 'move' && b.preview) {
    const z = baseZones[b.dest]
    if (!z) throw new Error('没有这个示例地域。')
    const cost = r.look.zone.id === z.id ? 0 : 6
    return {
      route: cost ? [{ ...z, cost }] : [],
      ready: cost > 0 && m.stamina >= cost,
      stamina_cost: cost,
      note: '演练行程。真实路线、消耗及风险以服务器推演为准。',
    }
  }
  if (path === 'train' && b.preview)
    return { note: '这是突破流程演示。正式服将返回当前条件与风险。', realm: m.realm, qi: m.qi, mats: b.mats }
  if (l.combat?.drill && ['fight', 'move', 'use'].includes(path)) return practiceStep(r, path, b)
  if (path === 'build' && !['org', 'manage'].includes(b.kind)) return sampleBuild(r, b)
  if (path === 'join' && b.action === 'leave' && b.target_id) {
    const org = list(r.snap.orgs).find((o) => o.id === b.org_id && o.pending === b.target_id)
    if (!org) throw new Error('拜帖已失效。')
    delete org.pending
    return { note: '已撤回向' + org.name + '投递的拜帖。' }
  }
  if (path === 'move') {
    if (b.dest === 'out') delete l.zone.inside
    else if (baseZones[b.dest]) {
      l.here = sampleVisit(r, b.dest, sampleHere)
      l.zone = makeZone(b.dest)
      m.stamina = Math.max(m.stamina - 6, 0)
    } else {
      const p = list(h.places).find((p) => p.id === b.dest)
      const allowed =
        p && (p.owner_id === r.id || list(m.orgs).some((o) => o.id === p.owner_id && o.can_build))
      if (!p || (!allowed && ['org', 'private'].includes(p.entry_policy))) throw new Error('门禁未开放。')
      l.zone.inside = p.id
    }
    sampleExtension(r)
    m.cult = false
    return {
      zone_name: l.zone.name,
      note: b.dest === 'out' ? '已离开场所。' : l.zone.inside ? '已进入场所。' : '抵达' + l.zone.name + '。',
    }
  }
  if (path === 'train') {
    if (b.action === 'meditate') m.cult = true
    if (b.action === 'stop') m.cult = false
    if (b.action === 'equip') for (const a of list(l.manuals)) a.equipped = a.id === b.manual_id
    if (b.action === 'forget') {
      const idx = list(l.manuals).findIndex((a) => a.id === b.manual_id)
      if (idx < 0) throw new Error('尚未掌握此功法。')
      const [removed] = l.manuals.splice(idx, 1)
      return {
        action: 'forget',
        manual_id: removed.id,
        name: removed.name,
        forgotten: true,
        former_comprehension: removed.comprehension ?? 0,
        was_equipped: !!removed.equipped,
        note: '已演示散去《' + display(removed) + '》识海印记，释放识海负荷。',
      }
    }
    if (b.action === 'study')
      return {
        note: '观照天地，感知本地灵气。',
        qi_feel: l.zone.qi_feel,
        地气: { 金: 17, 木: 28, 水: 24, 火: 10, 土: 21 },
      }
    if (b.action === 'test_root') return { note: '灵根为' + m.root, root_name: m.root }
    return {
      note:
        ({ meditate: '开始打坐，可随时收功。', stop: '已收功。' } as Data)[b.action] ||
        '已演示「' + tr(b.action) + '」提交。',
    }
  }
  if (path === 'fight' && b.mode === 'guard') {
    m.guarding = b.target_id === 'stop' ? '' : b.target_id
    return { note: m.guarding ? '已登记随行护卫。' : '已解除护卫。' }
  }
  if (path === 'take') {
    const p = list(h.pools).find((p) => p.id === b.target_id && p.type === 'resource')
    if (p) {
      const qty = b.qty ?? 1
      if (!Number.isSafeInteger(qty) || qty < 1) throw new Error('请填写正整数数量。')
      if (p.stock < qty) throw new Error('余量不足。')
      const stamina_cost = p.stamina_per_unit * qty
      if (m.stamina < stamina_cost) throw new Error('采集精力不足。')
      const last: Data = { action: 'harvest', pool_id: p.id, qty, stamina_cost, stock_left: p.stock - qty }
      if (p.stone_yield != null) {
        last.stones_minted = p.stone_yield * qty
        m.stones += last.stones_minted
      } else {
        const template = stock.find(([, name]) => name === p.name)
        if (!template) throw new Error('暂无此类演练物品。')
        const [key, name, kind, , sprite] = template,
          id = 'it_' + key
        const item = list(l.bag).find((i) => i.id === id)
        if (item) item.qty += qty
        else l.bag!.push({ id, name, key, kind, sprite, qty })
        last.item = { id, display_name: name, gained_qty: qty }
      }
      p.stock = last.stock_left
      m.stamina -= stamina_cost
      last.note =
        '演练立即结算，采集 ' +
        display(p) +
        ' ×' +
        qty +
        (last.stones_minted ? '，获得 ' + last.stones_minted + ' 灵石' : '') +
        '。'
      l.last_harvest = last
      return last
    }
  }
  if (path === 'use') {
    const it = list(l.bag).find((i) => i.id === b.item_id)
    if (it && (b.mode === 'equip' || (b.mode === 'auto' && ['weapon', 'pet', 'tool'].includes(it.kind)))) {
      it.eq = !it.eq
      return { note: it.eq ? '已装备。' : '已卸下。' }
    }
  }
  if (path === 'say') {
    const anonymous = b.channel.startsWith('anonymous_'),
      channel = b.channel.replace(/^anonymous_/, '')
    const ids =
      channel === 'dm'
        ? String(b.target_id || '')
            .split(/[,，]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [b.target_id]
    // Keep the sample timeline independent of the device clock, including after switching roles.
    let id =
      Math.max(
        3,
        ...[r, ...allies]
          .filter((a) => a.demo)
          .flatMap((a) => [
            a.look.messages?.at(-1)?.id || 0,
            a.snap.board?.[0]?.id || 0,
            a.look.demoLetters?.at(-1)?.id || 0,
          ])
      )
    const author = { from_name: person(r), from_id: r.id, face: r.face }
    for (const targetId of ids) {
      id += 1
      const recipient =
        channel === 'dm' ? allies.find((a) => a.demo && a !== r && a.id === targetId) : undefined
      const name = recipient ? person(recipient) : list(l.here.people).find((p) => p.id === targetId)?.name
      const minutes = 9 * 60 + 36 + id - 3
      const at = [Math.floor(minutes / 60) % 24, minutes % 60].map((k) => String(k).padStart(2, '0')).join(':')
      const content = {
        id,
        at,
        channel,
        anonymous,
        ugc: { text: b.text },
        cited_evidence: b.evidence_id ? { id: b.evidence_id } : undefined,
      }
      const entry = { ...content, ...author, outgoing: true, to_id: targetId, to_name: name }
      if (channel === 'room') l.messages.push(entry)
      else if (channel === 'board') r.snap.board.unshift({ ...entry, sender_name: person(r), sender_id: r.id })
      else l.demoLetters = [...list(l.demoLetters), entry]
      if (recipient) {
        const inbox = recipient.look
        inbox.demoLetters = [
          ...list(inbox.demoLetters),
          { ...content, ...(anonymous ? {} : author), outgoing: false, unread: true },
        ]
        inbox.unread_dms = (inbox.unread_dms || 0) + 1
      }
    }
    r.updated = Date.now()
    return {
      recipients: channel === 'dm' ? ids : undefined,
      note:
        channel === 'dm' && ids.length > 1
          ? '已放入本页演练记录（群发 ' + ids.length + ' 人），未发送到外部。'
          : '已放入本页演练记录，未发送到外部。',
    }
  }
  if (path === 'account/rename') m.name = b.new_name
  if (path === 'account/profile') Object.assign(m, b)
  if (path === 'make')
    return {
      note: '已记录一次造物示例。',
      experiment: { mode: b.mode, mats: b.mats, fire_mode: b.fire_mode, zone: l.zone.name },
    }
  if (path === 'look') return { ...demoRead(r, path, b), note: '已完成察看演示。' }
  return { note: '已演示操作流程，未执行正式服结算。', ...b }
}
