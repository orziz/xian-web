import {
  BookOpen,
  ChevronRight,
  Eye,
  Globe2,
  Mountain,
  Map as MapIcon,
  Package,
  FlaskConical,
  Landmark,
  Cloud,
  Swords,
  MessagesSquare,
  Flower2,
  type LucideIcon,
  Menu,
  MoreHorizontal,
  RefreshCw,
  ScrollText,
  Settings2,
  Users,
} from 'lucide-react'
import { Button, Dialog, Hint, IconBtn, Mark, Portrait, useUI } from '../ui/controls'
import { type Page, currentZone, fmt, person, text } from '../model'

const pages: Record<Page, [string, LucideIcon]> = {
  home: ['此间', Mountain],
  map: ['山河图', MapIcon],
  bag: ['行囊', Package],
  make: ['造物', FlaskConical],
  market: ['坊市', Landmark],
  org: ['宗门', Cloud],
  combat: ['斗法', Swords],
  chat: ['传音', MessagesSquare],
  team: ['指挥', Users],
  train: ['修行', Flower2],
  feed: ['见闻', ScrollText],
}

export const nav: Page[] = ['home', 'map', 'train', 'bag', 'make', 'market', 'org', 'combat']
const mobile: Page[] = ['home', 'map', 'bag', 'chat']
function Nav({ items }: { items: Page[] }) {
  const { page, go, r } = useUI()
  return (
    <>
      {items.map((p) => {
        const [label, Icon] = pages[p]
        return (
          <button
            type="button"
            className={'navItem' + (page === p ? ' active' : '')}
            aria-current={page === p ? 'page' : undefined}
            key={p}
            onClick={() => go(p)}
          >
            <Icon size={18} />
            <span>{label}</span>
            {p === 'chat' && r.look.unread_dms > 0 && <i />}
          </button>
        )
      })}
    </>
  )
}
export function Header({ refresh, syncing }: { refresh: () => void; syncing: boolean }) {
  const { r, page, go, open } = useUI()
  return (
    <>
      <header className="appBar">
        <div className="headerIn">
          <button className="brand" onClick={() => go('home')} title="回到此间">
            <Mark />
            <span>星枢仙界</span>
            <b>云游</b>
          </button>
          <nav className="mainNav" aria-label="主导航">
            <Nav items={nav} />
          </nav>
          <div className="headTools">
            <button
              className={'connectBtn' + (!r.demo ? ' online' : '')}
              onClick={() => open(r.demo ? 'login' : 'roles')}
            >
              <i />
              {r.demo ? (
                <>
                  <span>演练</span>
                  <em />
                  接入角色
                </>
              ) : (
                <>
                  已连接
                  <ChevronRight size={14} />
                </>
              )}
            </button>
            <IconBtn
              label="刷新"
              icon={RefreshCw}
              className={syncing ? 'rotating' : ''}
              onClick={refresh}
              disabled={syncing}
            />
            <IconBtn label="官方资源" icon={BookOpen} onClick={() => open('resources')} />
            <IconBtn label="设置与帮助" icon={Settings2} onClick={() => open('settings')} />
            <IconBtn label="全部功能" className="headMenu" icon={Menu} onClick={() => open('menu')} />
          </div>
        </div>
      </header>
      <div className="mobileBar">
        <button onClick={() => open('me')} className="pocket">
          <Portrait n={r.face} size={40} />
          <div>
            <b>{person(r)}</b>
            <span>
              {r.demo ? '演练 · ' : ''}
              {text(r.look.me.realm)}
            </span>
          </div>
        </button>
        <button className="pocketStat" onClick={() => open('me')}>
          <span>
            精力{' '}
            <b>
              {fmt(r.look.me.stamina)}/{fmt(r.look.me.max_stamina ?? 100)}
            </b>
          </span>
          <span>
            灵石 <b>{fmt(r.look.me.stones)}</b>
          </span>
        </button>
        <IconBtn icon={Users} label="角色管理" onClick={() => open('roles')} />
      </div>
      <nav className="mobileNav" aria-label="手机导航">
        <Nav items={mobile} />
        <button
          type="button"
          className={'navItem' + (mobile.includes(page) ? '' : ' active')}
          onClick={() => open('menu')}
        >
          <MoreHorizontal size={20} />
          <span>更多</span>
        </button>
      </nav>
    </>
  )
}
export function MenuSheet() {
  const { r, open } = useUI()
  return (
    <Dialog title="全部功能">
      <div className="menuNav">
        <Nav items={Object.keys(pages) as Page[]} />
      </div>
      <div className="buttonRow">
        <Button icon={Users} onClick={() => open('roles')}>
          角色管理
        </Button>
        <Button icon={Eye} onClick={() => open('plan')}>
          行动推演
        </Button>
        <Button icon={Globe2} onClick={() => open('world')}>
          世界状态
        </Button>
        <Button icon={BookOpen} onClick={() => open('bestiary')}>
          妖兽图鉴
        </Button>
        <Button icon={ScrollText} onClick={() => open('chronicle')}>
          星枢日报
        </Button>
        <Button icon={Settings2} onClick={() => open('settings')}>
          设置与帮助
        </Button>
      </div>
      <Hint>
        当前为{r.demo ? '本地演练' : '正式服'} · {person(r)} · {currentZone(r)}
      </Hint>
    </Dialog>
  )
}
