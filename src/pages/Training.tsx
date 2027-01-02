import { BookOpen, ChevronRight, Eye, Flower2, RefreshCw } from 'lucide-react'
import { display, fmt, list, text, tr } from '../model'
import {
  Art,
  Button,
  Busy,
  Empty,
  Hint,
  IconBtn,
  Line,
  Row,
  Tag,
  Title,
  Pager,
  usePages,
  useRequest,
  useUI,
} from '../ui/controls'
import { Raw } from '../ui/Details'
import { Tasks } from './Home'

export function Training() {
  const { r, form, open, game } = useUI()
  const { busy, value, error, reload } = useRequest(
    (signal) => game.read(r.key, 'look', { target: r.id }, signal),
    [r.key, r.logs.length]
  )
  const xp: Record<string, string> = {
    alchemy: '炼丹',
    forging: '炼器',
    talisman: '制符',
    array: '阵法',
    research: '研习',
    building: '营造',
    gardening: '种植',
    husbandry: '驯养',
  }
  const manuals = list(value?.manuals || r.look.manuals)
  const page = usePages(manuals, 6)
  return (
    <div className="sectionStack">
      <Tasks />
      <section className="card pad">
        <Title
          icon={Flower2}
          right={
            <Button kind="tiny" icon={Eye} onClick={() => open('plan', { plan: 'train' })}>
              修炼推演
            </Button>
          }
        >
          修行
        </Title>
        <div className="skillGrid">
          {[
            r.look.me.cult ? 'stop' : 'meditate',
            'study',
            'temper',
            'test_root',
            'create_manual',
            'breakthrough',
          ].map((k, i) => (
            <button key={k} onClick={() => form('train', { action: k })}>
              <Art n={[0, 1, 3, 5, 7, 6][i]} size={38} />
              <b>{tr(k)}</b>
              <ChevronRight size={14} />
            </button>
          ))}
        </div>
        <p className="note">
          修为 {fmt(r.look.me.qi)} · 当前每时 {fmt(r.look.me.rate_h)} · 灵根 {text(r.look.me.root)}
        </p>
        <div className="buttonRow">
          <Button onClick={() => form('train', { action: 'impart' })}>传法</Button>
          <Button onClick={() => form('train', { action: 'equip' })}>装配功法</Button>
          <Button onClick={() => form('train', { action: 'forget' })}>忘却功法</Button>
          {r.look.me.body_dead && (
            <Button onClick={() => form('train', { action: 'reincarnate' })}>转世</Button>
          )}
        </div>
      </section>
      <section className="card pad">
        <Title icon={BookOpen} right={<IconBtn label="刷新修行详情" icon={RefreshCw} onClick={reload} />}>
          功法与八艺
        </Title>
        {busy ? (
          <Busy />
        ) : error ? (
          <Hint bad>{error}</Hint>
        ) : (
          <>
            {page.items.map((m) => (
              <Row
                key={m.id}
                name={
                  <>
                    {display(m)} {m.style && <Tag tone="gold">{m.style}</Tag>} {m.equipped && <Tag>已装备</Tag>}
                  </>
                }
                meta={'领悟 ' + fmt(m.comprehension) + '% · ' + fmt(m.pages) + ' 页'}
                left={<Art n={1} />}
                onClick={() => open('details', { data: m, title: display(m) })}
                right={
                  <>
                    <Button
                      kind="tiny"
                      aria-label={'研习' + display(m)}
                      onClick={() => form('train', { action: 'study', manual_id: m.id })}
                    >
                      研习
                    </Button>
                    <Button
                      kind="tiny"
                      aria-label={'装备' + display(m)}
                      onClick={() => form('train', { action: 'equip', manual_id: m.id })}
                    >
                      装备
                    </Button>
                    <Button
                      kind="tiny"
                      aria-label={'忘却' + display(m)}
                      onClick={() => form('train', { action: 'forget', manual_id: m.id })}
                    >
                      忘却
                    </Button>
                  </>
                }
              />
            ))}
            <Pager state={page} label="功法翻页" />
            {!manuals.length && <Empty>尚未返回可见功法</Empty>}
            {value?.craft_xp &&
              Object.entries(xp).map(([k, v]) => (
                <Line key={k} label={v}>
                  心得 {fmt(value.craft_xp[k])} · 下次领悟还需 {fmt(value.craft_work_left?.[k])} 工量
                </Line>
              ))}
            <Raw data={value} label="完整角色资料" />
          </>
        )}
      </section>
    </div>
  )
}
