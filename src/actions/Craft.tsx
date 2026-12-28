import { useState } from 'react'
import { Eye, FileText, FlaskConical, Save, Trash2 } from 'lucide-react'
import { type Data, list, save, stored } from '../model'
import { translate } from './verbs'
import { Button, Empty, Hint, IconBtn, Row, Title, Pager, usePages, useUI } from '../ui/controls'
import { Forming } from '../ui/Details'
import { namesFor, describe } from '../names'
import { FormBody } from './FieldControls'
import { useEditor } from './ActionForm'

export function Craft() {
  const { r, opts, open, notify } = useUI()
  const { v, set, error, submit } = useEditor('make', opts.mats ? { mats: opts.mats } : {})
  const storageKey = 'recipes.' + (r.demo ? 'demo' : r.snap.world_epoch) + '.' + r.id
  const [saved, update] = useState<Data[]>(() => {
    try {
      return list(JSON.parse(stored(storageKey, '[]')))
    } catch {
      return []
    }
  })
  const receipts = r.logs.filter((log) => log.data?.experiment)
  const recipePage = usePages(saved, 5),
    receiptPage = usePages(receipts, 5)
  function keep(rows: Data[]) {
    if (!save(storageKey, JSON.stringify(rows))) {
      notify('设备存储不可用。', true)
      return
    }
    update(rows)
  }
  return (
    <div className="sectionStack">
      <section className="card pad">
        <Title
          icon={FlaskConical}
          right={
            <Button
              kind="tiny"
              icon={FileText}
              onClick={() =>
                open('details', {
                  title: '造物工料',
                  data: r.snap.costs || r.look.recipes || { 说明: '请查看完整观测获取当地工料。' },
                })
              }
            >
              工料表
            </Button>
          }
        >
          造物坊
        </Title>
        <Forming data={r.look.forming} />
        <form onSubmit={submit}>
          <FormBody path="make" v={v} set={set} craft />
          {error && <Hint bad>{error}</Hint>}
          <div className="buttonRow end">
            <Button
              icon={Save}
              onClick={() => {
                keep([{ ...v, savedAt: Date.now() }, ...saved].slice(0, 24))
              }}
            >
              存方
            </Button>
            <Button
              icon={Eye}
              onClick={() => open('plan', { plan: 'make', mats: v.mats, target: v.target_key })}
            >
              推演
            </Button>
            <Button type="submit" kind="primary" icon={FlaskConical}>
              核对开工
            </Button>
          </div>
        </form>
      </section>
      <section className="card pad">
        <Title>方笺与实验簿</Title>
        <p className="note">方笺分角色保存在本设备。实验回执仅在本次连接期间保留。</p>
        {!saved.length && !receipts.length && <Empty>尚未保存方笺或收到实验记录</Empty>}
        {recipePage.items.map((s) => (
          <Row
            key={s.savedAt}
            name={s.custom_name || (s.target_key && describe(s.target_key, namesFor(r))) || translate(s.mode)}
            meta={Object.keys(s.mats || {}).length + ' 批 · ' + new Date(s.savedAt).toLocaleDateString()}
            right={
              <>
                <Button
                  kind="tiny"
                  onClick={() => {
                    set(s)
                    notify('方笺已载入，请核对当前库存。')
                  }}
                >
                  载入
                </Button>
                <IconBtn
                  label="删除这份方笺"
                  icon={Trash2}
                  onClick={() => keep(saved.filter((v) => v !== s))}
                />
              </>
            }
          />
        ))}
        <Pager state={recipePage} label="方笺翻页" />
        {receiptPage.items.map((o, i) => (
          <Row
            key={i}
            name={o.title}
            meta={o.at + ' · ' + o.message}
            onClick={() => open('details', { title: '实验回执', data: o.data })}
          />
        ))}
        <Pager state={receiptPage} label="实验翻页" />
      </section>
    </div>
  )
}
