import { type Data, type Role } from '../model'
import { verbs } from './verbs'

export type FieldSpec = {
  key: string
  label: string
  kind: string
  required?: boolean
  hint?: string
  choices?: string[]
  min?: number
  max?: number
  initial?: any
}
const field = (key: string, label: string, kind = 'text', required = false, hint = ''): FieldSpec => ({
  key,
  label,
  kind,
  required,
  hint,
})
const select = (key: string, label: string, choices: string[], initial?: string): FieldSpec => ({
  key,
  label,
  kind: 'select',
  choices,
  initial,
  required: !!initial,
})
const num = (key: string, label: string, initial?: number, min = 0, max = 9999999999): FieldSpec => ({
  key,
  label,
  kind: 'number',
  initial,
  min,
  max,
})
const check = (key: string, label: string) => field(key, label, 'check')
const item = (key = 'item_id', label = '物品', required = false) => field(key, label, 'bag', required, '')
const mats = field('mats', '选取材料', 'mats')
const qty = num('qty', '数量', 1, 1)
const manual = field('manual_id', '功法', 'manual')
const target = field('target_id', '指定角色', 'contact', true)
const org = field('org_id', '组织', 'org')
const pages = field('pages', '页码范围', 'pages')
const note = field('note', '附言', 'area')
const skill = field('with_item_id', '借用媒介', 'medium')
const tactic = [
  manual,
  { ...num('focus', '专注槽位', 0, 0, 5), hint: '未选功法用 2 槽免费常式，招式耗精 0、借势 0，专注上限 2。3～5 槽或借势须选择已悟功法。' },
]
const elements = ['metal', 'wood', 'water', 'fire', 'earth']
const materialKey = field('item_key', '物品品种', 'key')
const code = field('contract_id', '契约', 'contract', true)
const charge = num('stones', '灵石', 0)
const fee = num('venue_fee_bps', '费率（基点，100 为 1%）', undefined, 0, 10000)
const policy = select('entry_policy', '门禁', ['open', 'org', 'private'])
const seed = [field('crop', '作物', 'key'), item('root_id', '母本实物'), field('cultivar', '品系名')]
const vote = field('target_id', '组织成员', 'member', true)
const name = field('name', '名称', 'text', true)
const template = select(
  'template',
  '契约类型',
  ['sell', 'buy', 'auction', 'bounty', 'deliver', 'vow'],
  'sell'
)
const tradeId = field('trade_id', '面交提案', 'trade', true)
const ref = field('target_id', '对方', 'person')
const heal = check('heal', '同意渡气疗伤')
const inscribe = check('inscribe', '同意落纹')
const soul = check('soul', '接引残魂入器')
const witness = check('witness', '三方见证')
const moneyOrg = [field('place_id', '挂牌场所', 'place'), org, check('org_only', '仅限组织成员')]
export function fields(path: string, v: Data): FieldSpec[] {
  const a = v.action,
    m = v.mode,
    k = v.kind,
    t = v.template || 'sell'
  switch (path) {
    case 'look':
      return [field('target', '探查对象', 'target', false, '留空探查此地'), skill]
    case 'move':
      return [
        field('dest', '目的地', 'dest', true, '可以直接选择地域或场所'),
        check('sneak', '潜行进入'),
        ...tactic,
      ]
    case 'train':
      switch (a) {
        case 'create_manual':
          return [
            name,
            select('slot', '法门', ['gongfa', 'xinfa'], 'gongfa'),
            select('element', '气性', [...elements, 'thunder', 'ice', 'wind', 'none'], 'metal'),
            num('difficulty', '难度', 2, 1, 5),
            field('lore', '口诀', 'area'),
            mats,
          ]
        case 'equip':
          return [{ ...manual, required: true }]
        case 'forget':
          return [
            {
              ...manual,
              required: true,
              hint: '散去旧功法印记，领悟与藏页将彻底清零并释放识海负荷；冲关或交锋中不可用。',
            },
          ]
        case 'impart':
          return [{ ...manual, required: true }, pages, mats]
        case 'study':
          return [{ ...manual, hint: '留空可观天地，也可单独投入材料。' }, mats]
        case 'meditate':
        case 'temper':
        case 'breakthrough':
          return [mats]
        default:
          return []
      }
    case 'use':
      return [
        field('item_id', m === 'feed' ? '温和草木或丹药' : '使用的物品', 'usable', true),
        ...(m === 'feed' ? [field('host_id', '随身灵宠', 'pet', true, '须指定一只随身真灵宠，每次消耗一份，饱腹时不耗材。')] : []),
        ...(m === 'inscribe' ? [field('host_id', '落纹目标', 'host', true)] : []),
        ...(m === 'auto'
          ? [
              {
                ...num('qi', '存取真元', undefined, -99999999),
                hint: '正数存入，负数取出。存取真元和投料引灵只能选一项。',
              },
            ]
          : []),
        ...(['array', 'trap', 'auto'].includes(m) ? [mats] : []),
      ]
    case 'take':
      return [field('target_id', '采点、物品、场所或阵眼', 'take', true), qty]
    case 'give':
      return [field('target_id', '接收方', 'recipient', true), item(), qty, charge, note]
    case 'make': {
      const custom = field('custom_name', '成品名')
      if (m === 'copy')
        return [
          manual,
          field('route', '手记或石碑', 'route'),
          pages,
          custom,
          check('counterfeit', '改写一项条件'),
          mats,
        ]
      return [
        mats,
        select('fire_mode', '火候', ['low', 'mid', 'high'], 'mid'),
        field('target_key', '目标品种', 'key', false, '留空自由混炼'),
        item('tool_id', '器具'),
        custom,
        ...(m === 'forge'
          ? [
              item('base', '修补或重铸的旧器'),
              check('recast', '用余料重铸'),
              field('shape', '兵器形制', 'shape'),
            ]
          : []),
        ...(m === 'breed' ? [] : [item('catalyst', '催化物')]),
        ...(m === 'refine' ? [select('separate', '提纯五行', elements)] : []),
      ]
    }
    case 'fight':
      return [
        field(
          'target_id',
          m === 'guard' ? '保护对象' : '目标',
          m === 'guard' ? 'guard' : m === 'defend' ? 'self' : 'fighter',
          true,
          m === 'guard' ? '战外可点选多位同伴，战时选择一位援护。' : ''
        ),
        ...tactic,
        skill,
        ...(m === 'siphon' ? [item('into_item_id', '承接容器', true)] : []),
        ...(m === 'tame' ? [mats] : []),
      ]
    case 'trade':
      if (a === 'offer' && v.soul)
        return [
          field('partner_id', '未寄器的残魂', 'person', true),
          soul,
          item('item_id', '随身承魂器', true),
        ]
      if (a === 'offer')
        return [
          field('partner_id', '交易对象', 'person', true),
          num('my_stones', '给出灵石', 0),
          num('my_qi', '给出修为', 0),
          field('my_items', '给出物品', 'items'),
          num('want_stones', '索取灵石', 0),
          field('want_items', '索取物品', 'wanted'),
          heal,
          inscribe,
          soul,
        ]
      if (a === 'accept') return v.soul ? [tradeId, soul] : [tradeId, heal, inscribe, soul]
      if (a === 'cancel') return [tradeId]
      return [
        field('partner_id', '商号', 'shop', true),
        ...(a === 'npc_buy'
          ? [field('goods', '选购商品', 'goods', true)]
          : [item('item_id', '出售物品', true)]),
        qty,
      ]
    case 'contract':
      if (a === 'offer')
        return [
          template,
          ...(['sell', 'auction'].includes(t) ? [item('item_id', '托管物品', true), qty] : []),
          ...(t === 'deliver' ? [{ ...ref, label: '收货人' }] : []),
          ...(['deliver', 'buy'].includes(t)
            ? [
                { ...materialKey, required: true },
                qty,
                check('fertile', '要求可育'),
                num('min_condition', '最低完好度', undefined, 0, 100),
              ]
            : []),
          { ...charge, label: t === 'auction' ? '起拍价' : '总价或报酬' },
          field('delivery_zone', '交割地域', 'zone'),
          ...(t === 'bounty' ? [ref, field('hunter_id', '指定猎手', 'person')] : []),
          ...(t === 'vow' ? [ref, witness, field('arbitrator_id', '仲裁人', 'person')] : []),
          ...moneyOrg,
          num('fee_bps', '费用基点', undefined, 0, t === 'vow' ? 5000 : 10000),
          field('title', '标题'),
          note,
          num('ttl_hours', '有效小时', 24, 1),
        ]
      if (a === 'bid') return [code, num('stones', '出价', 1, 1)]
      if (a === 'accept')
        return [code, item('item_id', '履约物品'), num('fill_qty', '部分成交数量', undefined, 1), witness]
      if (a === 'settle') return [code, witness, field('ruling_winner', '裁决胜方', 'winner')]
      if (a === 'cancel') return [code, witness]
      return [code]
    case 'build':
      if (k === 'org')
        return [
          name,
          select(
            'org_type',
            '组织类型',
            ['sect', 'guild', 'auction_house', 'escort', 'alliance', 'custom'],
            'sect'
          ),
          field('charter', '章程', 'area'),
        ]
      if (k === 'manage')
        return [
          field('name', '管理的场所', 'place', true),
          policy,
          fee,
          field('link_id', '连接异地场所', 'link'),
          ...seed,
          mats,
          check('demolish', '拆除建筑'),
          field('allow_add', '允许一人通行', 'contact'),
          field('allow_remove', '收回一人通行', 'contact'),
          check('allow_clear', '清空本处通行名单'),
        ]
      if (k === 'plot') return [field('plot_id', '地块', 'plot'), org]
      return [
        name,
        ...(k === 'stele' || (['room', 'garden'].includes(k) && v.parent_id)
          ? []
          : [field('plot_id', '地块', 'plot')]),
        ...(['room', 'garden'].includes(k) && v.parent_id ? [] : [{ ...org, required: k === 'hall' }]),
        ...(['room', 'garden'].includes(k)
          ? [field('parent_id', '接建母室', 'place', false, '独立建造留空。接建须在母室内，共用地契与产权。')]
          : []),
        ...(k === 'garden' ? seed : []),
        ...(k === 'portal' ? [field('target_zone', '目标地域', 'zone', true)] : []),
        ...(k === 'stele' ? [field('route', '手记或石碑', 'route')] : []),
        policy,
        ...(['venue', 'hall'].includes(k)
          ? [fee]
          : k === 'portal'
            ? [num('venue_fee_bps', '过路费（灵石）', undefined, 0, 500)]
            : []),
        field('charter', '铭文（选填）', 'area'),
        { ...mats, label: '自选全部建材' },
      ]
    case 'join': {
      if (a === 'retract') return [field('target_id', '待答复的拜帖', 'ticket', true)]
      if (a === 'steward' || a === 'dismiss')
        return [
          field('org_id', '商号', 'shop', true),
          ...(a === 'steward' ? [field('target_id', '新任掌柜', 'successor', true)] : []),
        ]
      if (a === 'withdraw')
        return [field('org_id', '组织或商号', 'treasury', true), num('amount', '灵石数额', 1, 1)]
      return [
        { ...org, required: true },
        ...(['approve', 'reject'].includes(a)
          ? [{ ...vote, kind: 'application', label: '入门拜帖' }]
          : ['transfer', 'grant', 'elect', 'kick'].includes(a)
            ? [vote]
            : []),
        ...(a === 'grant'
          ? [
              field('title', '职务', 'text', true),
              field('perms', '授予职权', 'perms', false, '会替换已有授权，全部取消将清除职权。'),
            ]
          : []),
        ...(a === 'deposit' ? [num('amount', '灵石数额', 1, 1)] : []),
      ]
    }
    case 'say':
      return [
        ...(['dm', 'anonymous_dm', 'org'].includes(v.channel)
          ? [
              field(
                'target_id',
                v.channel === 'org' ? '组织' : '收信人',
                v.channel === 'org' ? 'myOrg' : 'contact',
                true,
                v.channel === 'dm'
                  ? '署名私信可点选至多 6 位修士群发（每人耗 1 精）；匿名私信限单人。'
                  : v.channel === 'anonymous_dm'
                    ? '匿名私信仅限单人收信。'
                    : ''
              ),
            ]
          : []),
        field('text', '消息内容', 'area', true),
        field('evidence_id', '引用物证', 'evidence'),
        ...(v.channel?.startsWith('anonymous') ? [skill] : []),
      ]
    case 'account/rename':
      return [field('new_name', '新道号', 'text', true)]
    case 'account/profile':
      return [
        select('gender', '性别', ['male', 'female', 'unspecified']),
        select('intuition', '识海直觉', ['on', 'off']),
        field('memo', '随身玉简', 'area', false, '请勿写入凭证或现实隐私。留空不更改。'),
        check('clear_memo', '清空现有玉简'),
      ]
    case 'account/limit':
      return [target, { ...num('limit', '每日灵石流转限额（-1 表示不限）', undefined, -1), required: true }]
    case 'account/bind-owner':
      return [target, field('code', '认主暗号', 'password', true)]
  }
  return []
}

export function defaults(path: string, initial: Data, r: Role) {
  const [, id, modes] = verbs[path]
  const v = { ...initial }
  if (id && !v[id]) v[id] = modes[0]
  if (path === 'fight' && v.mode === 'defend') v.target_id = r.id
  for (const f of fields(path, v)) if (f.initial !== undefined && v[f.key] === undefined) v[f.key] = f.initial
  return v
}
