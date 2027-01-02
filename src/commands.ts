import { type Data, type Role, type Command, display, list, getQty } from './model'
import { applications, validateEnergy } from './options'
import { land, isEstate, estimateKey, budget, transferable } from './estate'
import { verbs, modeLabel } from './actions/verbs'
import { fields } from './actions/fields'

export function parseMats(raw: string | Data | undefined): Record<string, number> {
  const out: Record<string, number> = Object.create(null)
  if (!raw) return out
  const chunks =
    typeof raw === 'string'
      ? raw
          .replaceAll('：', ':')
          .split(/[,，\n]/)
          .filter((s) => s.trim())
          .map((pair) => pair.split(':').map((s) => s.trim()))
      : Object.entries(raw)
  for (const pair of chunks) {
    const [key, value = 1] = pair
    if (
      pair.length > 2 ||
      !key ||
      /[\s,:]/.test(key) ||
      !Number.isSafeInteger(Number(value)) ||
      Number(value) < 1
    )
      throw new Error('请按「物品编号:正整数」填写材料，多项用逗号分隔。')
    out[key] = (out[key] || 0) + Number(value)
    if (!Number.isSafeInteger(out[key])) throw new Error('数量过大。')
  }
  return out
}
export function command(path: string, v: Data, r: Role): Command {
  const [name, id] = verbs[path],
    b: Data = id ? { [id]: v[id] } : {}
  for (const f of fields(path, v)) {
    const value = typeof v[f.key] === 'string' ? v[f.key].trim() : v[f.key]
    if (f.required && (value === undefined || value === '')) throw new Error('请填写「' + f.label + '」。')
    if (['mats', 'items', 'wanted'].includes(f.kind)) {
      const counts = parseMats(value)
      if (f.kind !== 'wanted')
        for (const [id, n] of Object.entries(counts)) {
          if (id.startsWith('@')) {
            if (f.kind !== 'mats' || !canDraw(path, v)) throw new Error('此处只能选用实物。')
            validateEnergy(r, id, n, canBurn(path, v))
            continue
          }
          if (path === 'train' && v.action === 'meditate') throw new Error('打坐只可引灵，请改选引灵来源。')
          const item = list(r.look.bag).find((b) => b.id === id)
          if (item && getQty(r.look, id) < n) throw new Error(display(item) + ' 库存不足。')
        }
      if (f.kind === 'mats') {
        if (Object.keys(counts).length || ['train', 'make'].includes(path)) b[f.key] = counts
      } else b[f.key] = Object.entries(counts).map(([item_id, qty]) => ({ item_id, qty }))
    } else if (f.kind === 'check') {
      if (value) b[f.key] = true
    } else if (f.kind === 'perms') b[f.key] = (value || '').split(/[,，\s]/).filter(Boolean)
    else if (value !== undefined && value !== '' && value !== null) {
      if (f.kind === 'number') {
        if (!Number.isSafeInteger(Number(value)) || Number(value) < f.min! || Number(value) > f.max!)
          throw new Error('请核对「' + f.label + '」的取值。')
        b[f.key] = Number(value)
      } else b[f.key] = value
    }
  }
  if (path === 'look') b.inspect = true
  if (b.with_item_id?.startsWith('@')) {
    const [source, amount, ...extra] = b.with_item_id.split(':')
    if (extra.length) throw new Error('请重新选择引灵媒介。')
    validateEnergy(r, source, Number(amount), path === 'fight')
  }
  if (path === 'use' && b.mats && b.qi != null) throw new Error('存取真元与投料引灵不能同时使用。')
  if (b.pages) {
    const parts = String(b.pages).split('-').map(Number)
    if (parts.length > 2 || parts.some((n) => !Number.isSafeInteger(n) || n < 1) || parts[0] > parts[1])
      throw new Error('请核对起止页，结束页不能小于起始页。')
  }
  if (b.shape) {
    const parts = String(b.shape).split(',').map(Number)
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n) || n <= 0))
      throw new Error('请将展长、配重和导流都设置为正数。')
  }
  if (path === 'join' && b.action === 'retract') {
    const ticket = applications(r).find((o) => o.id === b.target_id)
    if (!ticket?.org_id) throw new Error('未找到该拜帖，请刷新后重新选择。')
    b.org_id = ticket.org_id
    b.action = 'leave'
    return { path, body: b, title: '撤回拜帖 · ' + ticket.name, risk: '撤回后不再等待该组织答复。' }
  }
  if (path === 'join' && b.action === 'unelect')
    return {
      path,
      body: { action: 'elect', org_id: b.org_id },
      title: '撤回推举',
      risk: '撤回你在所选组织投出的推举票。',
    }
  if (path === 'account/rename' && (Array.from(b.new_name).length < 2 || Array.from(b.new_name).length > 18))
    throw new Error('新道号应为 2 至 18 字。')
  if (path === 'build' && b.charter && Array.from(b.charter).length > 360)
    throw new Error('章程或铭文最多 360 字。')
  if (path === 'build' && b.kind === 'manage' && (b.allow_add || b.allow_remove || b.allow_clear)) {
    if (Object.keys(b).some((k) => !['kind', 'name', 'allow_add', 'allow_remove', 'allow_clear'].includes(k)) ||
        [b.allow_add, b.allow_remove, b.allow_clear].filter(Boolean).length !== 1)
      throw new Error('留门、收回、清空请单独办理，不与其他管理操作合用。')
    if (b.allow_add === r.id) throw new Error('场主无需给自己留门。')
    const place = list(r.look.here.places).find((o) => o.id === b.name)
    if (place && (!['cave', 'room', 'garden'].includes(place.kind) || place.owner?.startsWith('org:')))
      throw new Error('只有个人洞府、内室和药圃可设通行名单。')
  }
  if (path === 'build' && isEstate(b.kind)) {
    if (b.kind === 'plot' && !b.plot_id) {
      b.plot_id = land(r).sites.find((s) => s.tier === 'standard')?.id
      if (!b.plot_id) throw new Error('请先选择可购买的空地。')
    }
    const estimate = budget(r, b)
    if (estimate.problem) throw new Error(estimate.problem)
    if (b.kind === 'garden' && b.root_id) {
      const crop = b.crop || 'spirit_herb',
        root = list(r.look.bag).find((it) => it.id === b.root_id)
      if (!root || (root.key || root.item_key) !== crop || root.qty < 1 || root.eq)
        throw new Error('母本须为行囊中与作物相符的种苗。')
      if ((estimate.extra || estimate.publicFunds) && !transferable(root))
        throw new Error('接建和公产不能使用绑定种苗。')
      if (b.mats && !b.mats[b.root_id]) throw new Error('自选投料须包含指定的母本实物。')
      if (!b.mats) {
        // Pin the chosen lot before the server allocates generic materials.
        if (!estimate.rows?.length || estimate.rows.some((row) => row.need == null))
          throw new Error('请刷新药圃工料表。')
        const bill = Object.fromEntries(estimate.rows.map((row) => [row.key, row.need!]))
        if (!bill[crop]) throw new Error('未查到所选作物的种苗用量。')
        if (--bill[crop] === 0) delete bill[crop]
        bill[b.root_id] = 1
        b.mats = bill
      }
    }
    if (
      b.mats &&
      list(r.look.bag).some(
        (it) => (it.kind === 'deed' || it.key === 'land_deed') && (b.mats[it.id] || b.mats[it.key])
      )
    )
      throw new Error('地契不可投入建造。')
    if (
      b.mats &&
      (estimate.extra || estimate.publicFunds) &&
      list(r.look.bag).some((it) => b.mats[it.id] && !transferable(it))
    )
      throw new Error('接建和公产不能投入绑定赠品。')
    if (b.mats?.land_deed) throw new Error('地契不可投入建造。')
    return { path, body: b, title: '营建 · ' + modeLabel(path, b.kind), estimate: estimateKey(r, b) }
  }
  if (b.goods) {
    b[v.goodsType === 'lot' || (!v.goodsType && b.goods.startsWith('it_')) ? 'item_id' : 'item_key'] = b.goods
    delete b.goods
  }
  if (b.intuition) b.intuition = b.intuition === 'on'
  if (b.clear_memo) {
    b.memo = ''
    delete b.clear_memo
  }
  if (path === 'account/profile' && !Object.keys(b).length) throw new Error('请选择要修改的资料。')
  if (path === 'give' && !b.item_id && !b.stones) throw new Error('请选择要交付的物品或灵石。')
  if (path === 'trade' && b.soul) {
    if (v.my_qi || v.heal || v.inscribe || v.my_stones || v.want_stones ||
        Object.keys(v.my_items || {}).length || Object.keys(v.want_items || {}).length)
      throw new Error('接引只能指定一件随身承魂器，不能夹带其他钱物或传功。')
    if (b.action === 'offer') {
      const it = list(r.look.bag).find((o) => o.id === b.item_id)
      if (!it || !transferable(it) || it.kind === 'deed' || it.key === 'land_deed' || it.qty !== 1)
        throw new Error('请选择随身单件、未绑定的承魂器，地契不可用。')
      if (b.partner_id === r.id) throw new Error('不能接引自己。')
    }
  }
  if (path === 'trade' && b.heal && b.inscribe) throw new Error('渡气疗伤与落纹不能同时进行。')
  if (path === 'trade' && b.action === 'offer' && b.heal && !(b.my_qi >= 50))
    throw new Error('渡气疗伤至少要给出 50 修为。')
  if (path === 'trade' && b.inscribe && b.my_qi) throw new Error('落纹时不能同时给出修为。')
  if (path === 'make' && b.mode === 'copy' && !!b.manual_id === !!b.route)
    throw new Error('请选择一部功法或一份手记。')
  if (path === 'make' && b.mode !== 'copy' && !Object.keys(b.mats || {}).length && !b.base)
    throw new Error('请先选择投料。')
  if (path === 'say' && ['dm', 'anonymous_dm'].includes(b.channel)) {
    const targets = Array.from(
      new Set(
        String(b.target_id || '')
          .split(/[,，]/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    )
    if (!targets.length) throw new Error('请填写「收信人」。')
    if (b.channel === 'anonymous_dm' && targets.length > 1) throw new Error('匿名私信仅支持单人收信。')
    if (targets.length > 6) throw new Error('署名私信单次最多同时发给 6 位修士。')
    b.target_id = targets.join(',')
  }
  if (b.mode === 'guard' && b.target_id.split(',').includes(r.id)) throw new Error('护卫对象不能是自己。')
  if (b.mode === 'guard' && r.look.combat && b.target_id.includes(','))
    throw new Error('战时请只选一位援护对象。')
  const title =
    b.mode === 'guard' && b.target_id === 'stop'
      ? '解除护卫'
      : id
        ? name + ' · ' + modeLabel(path, b[id])
        : name
  return { path, body: b, title, risk: warning(path, b) }
}
export const canDraw = (path: string, v: Data) =>
  path === 'make' ||
  (path === 'use' && ['auto', 'array'].includes(v.mode)) ||
  (path === 'train' && ['meditate', 'study', 'create_manual', 'temper'].includes(v.action))
export const canBurn = (path: string, v: Data) =>
  path !== 'train' || !['study', 'create_manual'].includes(v.action)
export function warning(path: string, b: Data): string | undefined {
  const risk = actionWarning(path, b)
  const self = b.with_item_id?.startsWith('@self:') || b.mats?.['@self'] || (path === 'use' && b.qi > 0)
  return (
    [
      risk,
      self ? '消耗自身修为，会折寿并损伤经脉。' : '',
      b.with_item_id && !b.with_item_id.startsWith('@') ? '使用整件媒介可能消耗原件。' : '',
    ]
      .filter(Boolean)
      .join('') || undefined
  )
}
function actionWarning(path: string, b: Data): string | undefined {
  if (path === 'account/bind-owner') return '将此角色绑定到当前持有者，请核对角色和暗号。'
  if (path === 'join' && b.action === 'leave')
    return b.target_id ? '将撤回拜帖。' : '将退出所选组织。最后一人离开后旧号可能封存，请先核对公产与契约。'
  if (path === 'trade' && b.soul)
    return '残魂签收后即寄入指定器物，器物仍在持器者身上。请先安置残魂的非绑定随身物，器毁风险照旧。'
  if (path === 'build' && (b.allow_remove || b.allow_clear))
    return '下辖内室也会复核通行，失去通行权的住客将停功并被请出。'
  if (path === 'build' && b.allow_add) return '只授予本处通行权，不授予库权、阵权或营建权。'
  if (path === 'build' && b.link_id && !b.demolish)
    return b.link_id === 'off' ? '将解除当前阵路连接。' : '请核对两端场所，互相连接且阵眼供能后才可传送。'
  if (path === 'account/limit') return '这会改动名下角色的每日流转额度。'
  if (path === 'account/rename')
    return '道号会公开变更，旧名永久保留。首改免费，之后每次 200 石，须持主人凭证并遵守 7 天冷却。'
  if (path === 'account/profile' && b.intuition === false) return '关闭识海会清空已积累的直觉记录。'
  if (path === 'account/profile' && b.memo === '') return '将清空服务端玉简。'
  if (b.demolish) return '建筑拆尽后无法恢复。'
  if (b.action === 'reincarnate' || b.mode === 'soul') return '原有肉身、修为或未交接私产可能永久失去。'
  if (path === 'train' && b.action === 'forget')
    return '将彻底清零所选功法的领悟与藏页，并释放识海占用。日后重修须重新凭原本参悟。'
  if (['rob', 'kill', 'siphon', 'seize', 'sacrifice'].includes(b.mode))
    return '危险交锋可能导致死亡、损失财物或永久失去角色。'
  if (b.heal) return '渡气会消耗修为，可能折寿并受伤。'
  if (path === 'trade' || path === 'give' || path === 'contract')
    return '请核对双方、实物、数量和灵石。交割或托管后可能无法撤回。'
  if (path === 'make' && b.base && (b.recast || b.catalyst || b.shape)) return '重铸可能同时毁掉原件和新料。'
  if (path === 'use' && b.mode === 'feed') return '将消耗一份温和草木或丹药温养随身灵宠，饱腹时不会耗材。'
  if (path === 'use' && ['eat', 'inscribe', 'erase'].includes(b.mode))
    return '可能消耗原件、覆盖旧纹或造成伤害。'
  if (
    path === 'join' &&
    ['transfer', 'grant', 'leave', 'elect', 'steward', 'dismiss', 'kick', 'withdraw'].includes(b.action)
  )
    return '请核对所选组织或商号、人员、职权与资产变化。'
  if (b.action === 'breakthrough') return '破境可能失败并危及性命，请先查看预演。'
  if (b.channel?.startsWith('anonymous')) return '匿名传音会消耗符物或媒介，服务器仍可留痕。'
}
