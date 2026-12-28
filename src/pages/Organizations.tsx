import { useState } from 'react'
import { Landmark } from 'lucide-react'
import { display, fmt, list, maybeList, placeSprite, tr } from '../model'
import { Art, Button, Empty, Row, SearchBox, Tabs, Title, Pager, usePages, useUI } from '../ui/controls'
import { translate } from '../actions/verbs'
import { Estate } from './EstateDesk'

export function Organizations() {
  const { r, open, form, target, opts } = useUI(),
    [tab, set] = useState(opts.tab || 'plots')
  const [q, filter] = useState('')
  const rows = (
    tab === 'org'
      ? maybeList(r.snap.orgs)
      : tab === 'mine'
        ? maybeList(r.look.me.orgs)
        : list(r.look.here.places)
  ).filter((o) => (display(o) + o.id).includes(q))
  const page = usePages(rows, 7, tab + q)
  return (
    <div className="sectionStack">
      <section className="card pad estatePage">
        <Title
          icon={Landmark}
          right={
            <div className="estateTools">
              <Button kind="tiny" onClick={() => form('build', { kind: 'org' })}>
                立宗
              </Button>
              <Button kind="tiny" onClick={() => form('join')}>
                组织事务
              </Button>
              <Button kind="tiny" onClick={() => form('build', { kind: 'manage' })}>
                管理产业
              </Button>
            </div>
          }
        >
          宗门与产业
        </Title>
        <Tabs
          active={tab}
          onChange={(k) => {
            set(k)
            filter('')
          }}
          items={[
            ['plots', '地块与营建'],
            ['place', '本地产业'],
            ['mine', '我的组织'],
            ['org', '各方势力'],
          ]}
        />
        {tab === 'plots' ? (
          <Estate key={r.look.zone.id} />
        ) : (
          <>
            <SearchBox value={q} set={filter} />
            {!rows.length ? (
              <Empty>暂无对应记录</Empty>
            ) : (
              page.items.map((o, i) => {
                const meta = [
                  o.org_type || o.kind ? tr(o.org_type || o.kind) : null,
                  (o.members_count ?? o.members) != null ? fmt(o.members_count ?? o.members) + ' 人' : '',
                  o.entry_policy ? translate(o.entry_policy) : null,
                  o.building_rem_min != null ? '在建余 ' + o.building_rem_min + ' 分钟' : '',
                  o.owner_name,
                  (o.treasury ?? o.treasury_stones) != null
                    ? '公库 ' + fmt(o.treasury ?? o.treasury_stones) + ' 石'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <Row
                    key={o.id || i}
                    left={<Art n={placeSprite(o)} />}
                    name={display(o)}
                    meta={meta}
                    onClick={() =>
                      tab === 'place' ? target(o, 'place') : open('lookup', { id: o.id || o.org_id })
                    }
                    right={
                      tab === 'place' ? (
                        <Button kind="tiny" onClick={() => form('build', { kind: 'manage', name: o.id })}>
                          管理
                        </Button>
                      ) : (
                        <Button
                          kind="tiny"
                          onClick={() =>
                            form('join', {
                              org_id: o.id || o.org_id,
                              action: tab === 'mine' ? 'deposit' : 'join',
                            })
                          }
                        >
                          {tab === 'mine' ? '事务' : '入门'}
                        </Button>
                      )
                    }
                  />
                )
              })
            )}
            <Pager state={page} label="宗门翻页" />
          </>
        )}
      </section>
    </div>
  )
}
