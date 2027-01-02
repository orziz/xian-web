import { tr } from '../model'

export const verbs: Record<string, [string, string, string[]]> = {
  train: [
    '修行',
    'action',
    [
      'meditate',
      'stop',
      'temper',
      'study',
      'equip',
      'forget',
      'impart',
      'test_root',
      'breakthrough',
      'create_manual',
      'reincarnate',
    ],
  ],
  move: ['移动', '', []],
  look: ['探查', '', []],
  use: ['使用物品', 'mode', ['auto', 'equip', 'eat', 'feed', 'array', 'trap', 'inscribe', 'erase', 'soul']],
  make: ['造物', 'mode', ['brew', 'forge', 'refine', 'talisman', 'breed', 'copy']],
  fight: [
    '斗法',
    'mode',
    ['spar', 'guard', 'defend', 'hunt', 'tame', 'rob', 'kill', 'siphon', 'seize', 'sacrifice'],
  ],
  take: ['采集与提取', '', []],
  give: ['交付', '', []],
  trade: ['交易', 'action', ['offer', 'accept', 'cancel', 'npc_buy', 'npc_sell']],
  contract: ['契约', 'action', ['offer', 'accept', 'bid', 'claim', 'settle', 'cancel']],
  build: [
    '营建',
    'kind',
    ['org', 'plot', 'cave', 'room', 'garden', 'hall', 'venue', 'portal', 'stele', 'manage'],
  ],
  join: [
    '组织事务',
    'action',
    [
      'join',
      'leave',
      'retract',
      'approve',
      'reject',
      'open',
      'review',
      'grant',
      'transfer',
      'elect',
      'unelect',
      'steward',
      'dismiss',
      'kick',
      'deposit',
      'withdraw',
    ],
  ],
  say: ['传音', 'channel', ['room', 'dm', 'org', 'board', 'anonymous_dm', 'anonymous_board']],
  'account/rename': ['更改道号', '', []],
  'account/profile': ['道籍设置', '', []],
  'account/limit': ['每日流转限额', '', []],
  'account/bind-owner': ['绑定名下角色', '', []],
}
const moreLabels: Record<string, string> = {
  xinfa: '心法',
  thunder: '雷',
  ice: '冰',
  wind: '风',
  none: '无相',
  sect: '宗门',
  guild: '商会',
  auction_house: '拍卖行',
  escort: '镖局',
  alliance: '联盟',
  custom: '自定',
  org: '组织',
  board: '全界布告',
  room: '同地',
  dm: '私信',
  inscribe: '落纹',
  feed: '温养灵宠',
  on: '开启',
  off: '关闭',
}
export const translate = (key: string) => (Object.hasOwn(moreLabels, key) ? moreLabels[key] : tr(key))
export function modeLabel(path: string, value: string) {
  if (path === 'build' && value === 'plot') return '购买地契'
  if (path === 'build' && value === 'room') return '静室'
  if (path === 'join' && value === 'retract') return '撤回拜帖'
  if (path === 'join' && value === 'unelect') return '撤回推举'
  if (path === 'join' && value === 'dismiss') return '卸任掌柜'
  if (path === 'join' && value === 'withdraw') return '提取结余'
  if (path === 'join' && value === 'leave') return '退出组织'
  if (path === 'join' && value === 'review') return '入门审核'
  if (path === 'use' && value === 'auto') return '按用途使用'
  return translate(value)
}
export const rights: Record<string, string> = {
  can_invite: '收人与委派',
  can_kick: '逐出',
  can_treasury: '支取公库',
  can_vault: '存取库物',
  can_array: '布阵与撤阵',
  can_build: '营建与管理',
  can_succeed: '可继任主事',
}
