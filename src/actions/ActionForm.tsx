import { useState, useId } from 'react'
import { ArrowRight, Eye } from 'lucide-react'
import { type Data, errText, person, text, tr } from '../model'
import { defaults, fields } from './fields'
import { verbs } from './verbs'
import { command } from '../commands'
import { Button, Dialog, Hint, Choices, Pager, usePages, useUI } from '../ui/controls'
import { Bill, Ownership } from '../pages/EstateDesk'
import { budget, isEstate, land } from '../estate'
import { Picker } from './Picker'
import { Control, FormBody } from './FieldControls'

export function useEditor(path: string, values: Data) {
  const { r, confirm, open } = useUI()
  const [v, set] = useState(() => defaults(path, values, r))
  const [error, fail] = useState('')
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault()
    try {
      const cmd = command(path, v, r)
      fail('')
      if (path === 'train' && cmd.body.action === 'breakthrough') return open('break', { cmd })
      if (
        path === 'move' &&
        r.snap.zones[cmd.body.dest] &&
        !cmd.body.sneak &&
        !cmd.body.focus &&
        !cmd.body.manual_id
      )
        return open('travel', { id: cmd.body.dest })
      confirm(cmd)
    } catch (e) {
      fail(errText(e))
    }
  }
  return { v, set, error, fail, submit }
}
export function ActionForm({ path, values }: { path: string; values: Data }) {
  if (path === 'build' && isEstate(values.kind)) return <BuildPreview initial={values} />
  return <CommonForm path={path} values={values} />
}
function CommonForm({ path, values }: { path: string; values: Data }) {
  const { r, open } = useUI()
  const { v, set, error, submit } = useEditor(path, values)
  const formId = useId()
  const p = path === 'train' && v.action === 'breakthrough'
  return (
    <Dialog
      title={path === 'build' ? (v.kind === 'org' ? '筹备组织' : '管理产业') : verbs[path][0]}
      seal={person(r)}
      wide
      footer={
        <>
          {path === 'build' && v.kind === 'manage' && v.name && (
            <Button onClick={() => open('lookup', { id: v.name })}>查看通行名单</Button>
          )}
          {path === 'trade' && v.partner_id && (
            <Button onClick={() => open('lookup', { id: v.partner_id })}>查看对方</Button>
          )}
          {path === 'trade' && v.trade_id && (
            <Button onClick={() => open('lookup', { id: v.trade_id })}>核对提案</Button>
          )}
          {path === 'join' && v.org_id && (
            <Button onClick={() => open('lookup', { id: v.org_id })}>查看组织</Button>
          )}
          {path === 'move' && r.snap.zones[v.dest] && (
            <Button onClick={() => open('travel', { id: v.dest })}>推演行程</Button>
          )}
          <Button type="submit" form={formId} kind="primary" icon={p ? Eye : ArrowRight}>
            {p ? '突破预演' : '核对操作'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} id={formId}>
        {path === 'build' && v.kind === 'manage' && (
          <p>个人洞府、内室和药圃各可留门三人。名单一次改一项，逐门通行，无库权。</p>
        )}
        {path === 'trade' && v.soul && (
          <p>同室或同域露天签收。单件真品每 40 灵值可住一灵，不能夹带钱物，器物留在原主身上。</p>
        )}
        <FormBody path={path} v={v} set={set} />
        {error && <Hint bad>{error}</Hint>}
      </form>
    </Dialog>
  )
}

function BuildPreview({ initial }: { initial: Data }) {
  const { r, back } = useUI()
  const { v, set, error, submit, fail } = useEditor('build', initial)
  const [advanced, show] = useState(false)
  const [zone] = useState(r.look.zone.id)
  const q = budget(r, v),
    view = land(r),
    formId = useId()
  const outdated = zone !== r.look.zone.id || (v.plot_id && !q.site) || (q.extra && !view.extension)
  const blocked =
    outdated ||
    !!q.problem ||
    (q.buy && (q.total == null || !q.site)) ||
    (!q.buy && v.kind !== 'stele' && !q.extra && (!q.site || q.site.vacant === false))
  const title = q.buy
    ? '购买地契'
    : (q.extra ? (v.kind === 'garden' ? '接建温室药圃' : '接建静室') : tr(v.kind)) + '预览'
  const change = (key: string, value: any) => {
    set({ ...v, ...(key === 'crop' && value !== v.crop ? { root_id: '' } : {}), [key]: value })
    fail('')
  }
  const specs = fields('build', v)
  const controls = (keys: string[]) =>
    specs
      .filter((f) => keys.includes(f.key))
      .map((f) => (
        <Control key={f.key} path="build" f={f} context={v} value={v[f.key]} set={(x) => change(f.key, x)} />
      ))
  return (
    <Dialog
      title={title}
      wide
      seal={person(r)}
      footer={
        <>
          {error && (
            <span role="alert" className="rust">
              {error}
            </span>
          )}
          <Button onClick={back}>返回选址</Button>
          <Button type="submit" kind="primary" form={formId} disabled={!!blocked} icon={ArrowRight}>
            {q.buy ? '核对购地' : '核对建造'}
          </Button>
        </>
      }
    >
      {outdated ? (
        <Hint bad>位置或地块已变化，请返回分布图重新选址。</Hint>
      ) : (
        <form
          id={formId}
          onSubmit={(e) => {
            e.preventDefault()
            if (!blocked) submit()
          }}
        >
          <Bill values={v} preview />
          {!q.site && !q.extra && v.kind !== 'stele' && <Hint bad>暂未选定可用地块，请先在分布图选址。</Hint>}
          <Ownership
            values={v}
            set={(v) => {
              fail('')
              set(v)
            }}
          />
          {!q.buy && (
            <>
              <div className="formGrid">{controls(['name', 'target_zone'])}</div>
              {v.kind === 'garden' && (
                <>
                  <CropPicker v={v} change={change} />
                  <div className="formGrid">{controls(['root_id', 'cultivar'])}</div>
                </>
              )}
              <Button kind="link" aria-pressed={advanced} onClick={() => show(!advanced)}>
                {advanced ? '收起营建设置' : '门禁、铭文与自选用料'}
              </Button>
              {advanced && (
                <>
                  <p className="note">
                    留空按工料表自动取材。手选时请配齐全部建材，支持的替代品以服务器为准。
                  </p>
                  <div className="formGrid">
                    {controls(['entry_policy', 'venue_fee_bps', 'route', 'charter', 'mats'])}
                  </div>
                </>
              )}
            </>
          )}
        </form>
      )}
    </Dialog>
  )
}
function CropPicker({ v, change }: { v: Data; change: (k: string, x: any) => void }) {
  const { r } = useUI(),
    crops = land(r).crops
  const page = usePages(Object.entries(crops), 6)
  return page.total ? (
    <>
      <Choices
        label="药圃根苗"
        items={page.items.map(([k, name]) => [k, text(name, tr(k))])}
        active={v.crop || 'spirit_herb'}
        onChange={(v) => change('crop', v)}
        tip="默认种两株同种根苗，自选用料可换一株异种。"
      />
      <Pager state={page} label="根苗翻页" />
    </>
  ) : (
    <Picker
      f={{ key: 'crop', kind: 'key', label: '药圃根苗' }}
      value={v.crop}
      set={(x) => change('crop', x)}
    />
  )
}
