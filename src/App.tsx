import React, { useEffect, useState, useRef, useSyncExternalStore } from 'react'
import { AlertCircle, Check, ChevronLeft, ChevronRight, Flag, X } from 'lucide-react'
import { game } from './store'
import { Welcome } from './shell/Official'
import { CatalogNotice, type UI, type Layer, Button, Ctx, Hint } from './ui/controls'
import { type Page, type Data, panels, currentZone, errText, stored } from './model'
import { Home } from './pages/Home'
import { Allies, Neighbors, Profile, WorldMeta } from './shell/Sidebar'
import { Feed } from './pages/Feed'
import { Atlas } from './pages/Map'
import { Craft } from './actions/Craft'
import { Team } from './roles/Team'
import { Bag } from './pages/Inventory'
import { Training } from './pages/Training'
import { Organizations } from './pages/Organizations'
import { Market } from './pages/Market'
import { Chat } from './pages/Chat'
import { Combat } from './pages/Battle'
import { HealthBar } from './pages/Health'
import { roundKey } from './practice'
import { nav, Header } from './shell/Navigation'
import { Overlay } from './shell/Overlay'

const screens: Record<Page, React.ComponentType> = {
  home: Home,
  map: Atlas,
  train: Training,
  bag: Bag,
  make: Craft,
  market: Market,
  org: Organizations,
  combat: Combat,
  chat: Chat,
  team: Team,
  feed: () => <Feed full />,
}
export class Guard extends React.Component<React.PropsWithChildren, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    return this.state.error ? (
      <div className="card pad">
        <Hint bad>这部分数据暂时无法显示。可刷新当前角色后再试。</Hint>
        <Button onClick={() => this.setState({ error: false })}>重新显示</Button>
      </div>
    ) : (
      this.props.children
    )
  }
}
export function App() {
  useSyncExternalStore(game.subscribe, game.version, game.version)
  const [page, setPage] = useState<Page>('home'),
    [opts, setOpts] = useState<Data>({})
  const [stack, layers] = useState<Layer[]>([])
  const [toast, show] = useState<{ message: string; error: boolean }>()
  const [syncing, wait] = useState(false)
  const uid = useRef(0),
    timer = useRef(0)
  const r = game.role,
    key = r.key,
    panel = panels[page]
  const notify = (message: string, error = false) => {
    clearTimeout(timer.current)
    show({ message, error })
    timer.current = window.setTimeout(() => show(undefined), error ? 6200 : 3400)
  }
  const close = () => layers([])
  const back = () => layers((s) => s.slice(0, -1))
  const open: UI['open'] = (kind, props = {}) => {
    if (key !== game.current) return
    const layer = { kind, props, key, uid: ++uid.current }
    layers((s) => [...s, layer])
  }
  function go(p: Page, options: Data = {}) {
    if (game.sending) {
      notify('请先等待本轮下令完成或停止余下指令。', true)
      return
    }
    close()
    setPage(p)
    setOpts({ ...options, visit: ++uid.current })
    window.scrollTo({ top: 0, behavior: 'instant' })
    const host = document.getElementById('yunyou')
    if (host?.shadowRoot) host.scrollTop = 0
  }
  function switchTo(k: string) {
    if (game.sending || game.busy.size) {
      notify('指令正在执行，请等候回执。', true)
      return
    }
    if (!game.has(k)) {
      notify('该角色已经断开。', true)
      return
    }
    game.choose(k)
    go('home')
  }
  const refresh = async () => {
    if (syncing) return
    wait(true)
    try {
      const updated = await game.sync(key, panel)
      if (updated && key === game.current)
        notify(r.demo ? '演练视图已更新。接入角色可同步正式服。' : '角色状态已更新。')
    } catch (e) {
      if (key === game.current) notify(errText(e), true)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (r.demo || r.invalid) return
    const sync = (delta = true) => game.sync(key, panel, delta).catch(() => {})
    if (r.panel !== panel || Date.now() - r.updated > 5000) sync(false)
    const visible = () => {
      if (!document.hidden && game.auto && Date.now() - r.updated > 5000) sync()
    }
    const ticker = setInterval(
      () => {
        if (!document.hidden && game.auto && !game.sending) sync()
      },
      r.look.combat ? 5000 : 18000
    )
    document.addEventListener('visibilitychange', visible)
    return () => {
      clearInterval(ticker)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [key, panel, !!r.look.combat, game.auto, !!r.invalid])
  useEffect(() => {
    if (r.demo || r.invalid || !game.auto) return
    let stop: (() => void) | undefined
    const leave = () => {
      stop?.()
      stop = undefined
    }
    const visible = () => {
      if (document.hidden) leave()
      else stop ??= game.listen(key)
    }
    visible()
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', visible)
    return () => {
      leave()
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', visible)
    }
  }, [key, game.auto, !!r.invalid])
  useEffect(() => {
    const locked = stack.length > 0
    if (!locked) return
    document.body.classList.add('yy-modal-open')
    return () => {
      document.body.classList.remove('yy-modal-open')
    }
  }, [stack.length > 0])
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || stack.length || e.repeat || game.sending) return
      const target = e.composedPath()[0] as HTMLElement
      if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) return
      const k = e.key.toLowerCase()
      if (k === 'q') open('bestiary')
      if (k === 'f') open('scene')
      if (k === 'c') go('chat', { channel: 'dm' })
      if (k === 'r') refresh()
      if (k === 'm') go('map')
      if (k === 'i') go('bag')
      if (k === 't') go('team')
      if (k === '?') open('settings')
      if (/^[1-8]$/.test(k)) go(nav[Number(k) - 1])
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  })
  const ctx: UI = {
    game,
    r,
    page,
    opts,
    stack,
    go,
    open,
    back,
    close,
    notify,
    switchTo,
    confirm: (cmd) =>
      open('confirm', {
        cmd: ['fight', 'move', 'use'].includes(cmd.path)
          ? { ...cmd, roundKey: cmd.roundKey ?? roundKey(r.look.combat) }
          : cmd,
      }),
    form: (path, values = {}) => open('form', { path, values }),
    target: (o, type) => open('target', { o, type }),
  }
  const Screen = screens[page]
  const expanded = page === 'map' || page === 'team'
  return (
    <Ctx.Provider value={ctx}>
      <div
        className={
          'app' + (stored('quiet') === '1' ? ' quiet' : '') + (stored('large') === '1' ? ' large' : '')
        }
        data-page={page}
      >
        <Header refresh={refresh} syncing={syncing} />
        <div className={'frame' + (expanded ? ' expanded' : '')}>
          <aside className="side left">
            <Profile />
            <Allies />
            <WorldMeta />
          </aside>
          <main>
            {page === 'home' && r.demo && <Welcome />}
            <div className="mobileOnly">
              <HealthBar />
            </div>
            {r.look.combat && page !== 'combat' && page !== 'home' && (
              <div className="warning">
                <Flag size={15} />
                <span>正在交锋 · 第 {r.look.combat.round} 轮</span>
                <Button kind="tiny" onClick={() => go('combat')}>
                  回到战场
                </Button>
              </div>
            )}
            {r.warning && (
              <div className="warning">
                <AlertCircle size={17} />
                <span>{r.warning}</span>
                <Button kind="tiny" onClick={r.invalid ? () => open('login') : refresh}>
                  {r.invalid ? '重新接入' : '刷新'}
                </Button>
              </div>
            )}
            {page !== 'home' && (
              <div className="backHome">
                <button onClick={() => go('home')}>
                  <ChevronLeft size={16} />
                  {currentZone(r)}
                </button>
                <button onClick={() => open('menu')}>
                  全部功能 <ChevronRight size={14} />
                </button>
              </div>
            )}
            {!stack.length && <CatalogNotice />}
            <Guard key={key + page}>
              <Screen key={page === 'chat' || page === 'org' ? opts.visit : page} />
            </Guard>
          </main>
          {!expanded && page !== 'org' && (
            <aside className="side right">
              <Guard key={key + 'side'}>
                {page === 'feed' ? <Neighbors /> : <Feed />}
                {page === 'chat' ? <Neighbors /> : <Chat compact />}
              </Guard>
            </aside>
          )}
          {expanded && (
            <aside className="side right">
              <Guard key={key + 'side2'}>
                <Neighbors />
                <Feed />
              </Guard>
            </aside>
          )}
        </div>
        {stack
          .filter((l) => l.key === key)
          .map((layer) => (
            <Guard key={layer.uid}>
              <Overlay layer={layer} />
            </Guard>
          ))}
        {toast && (
          <button
            role="status"
            className={'toast' + (toast.error ? ' error' : '')}
            onClick={() => show(undefined)}
          >
            {toast.error ? <AlertCircle size={18} /> : <Check size={18} />}
            <span>{toast.message}</span>
            <X size={15} />
          </button>
        )}
      </div>
    </Ctx.Provider>
  )
}
