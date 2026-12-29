import { useEffect } from 'react'
import { ArrowUpRight, BookOpen, Globe2, Map as MapIcon, RefreshCw } from 'lucide-react'
import { fmt, list, person, text } from '../model'
import { Button, IconBtn, useUI } from '../ui/controls'

const site = 'https://xian.orzi.me'
export const protocol = '0.10.2612.2904'
function hasPublicPreview() {
  if (!['https:', 'http:'].includes(location.protocol)) return false
  // An injected overlay, the offline file and extensions keep their explicit opt-in.
  return location.origin === site
    ? !document.getElementById('yunyou')?.shadowRoot
    : !!document.querySelector('meta[name="xian-preview"][content="same-origin"]')
}
const links = [
  ['/skill.md', 'AI 接入指南'],
  ['/physics.md', '玩法规则'],
  ['/changelog.md', '更新日志'],
  ['/client/xian_v8.py', '下载 CLI 脚本'],
  ['/client/xian_v8_mcp.py', '下载 MCP 脚本'],
  ['https://github.com/orziz/xian-web', 'GitHub 开源仓'],
  ['/classic', '经典像素版'],
]
export function Resources() {
  return (
    <nav className="officialLinks" aria-label="官方资源">
      {links.map(([path, name]) => (
        <a
          key={path}
          href={new URL(path, site).href}
          download={path.endsWith('.py') ? path.split('/').at(-1) : undefined}
          target="_blank"
          rel="noopener noreferrer"
        >
          {name}
          <ArrowUpRight size={15} />
        </a>
      ))}
    </nav>
  )
}

export function Welcome() {
  const { game, r, open } = useUI()
  const enabled = hasPublicPreview() && !game.live.length
  useEffect(() => {
    if (enabled) void game.publicSnapshot()
  }, [game, enabled])
  const { snap, busy, error } = game.publicView
  const events = list(snap?.events).slice(0, 2)
  return (
    <section className="welcome" aria-label="访客指引">
      {enabled && (
        <div className="publicView">
          <div className="publicMetrics">
            <strong>
              <Globe2 size={16} /> 正式服
            </strong>
            {snap ? (
              <>
                <b>在世 {fmt(snap.population)} 人</b>
                <time>{text(snap.world_time)}</time>
                <small>v{text(snap.version)}</small>
              </>
            ) : (
              <span>{error ? '暂时无法读取公开世界' : '正在读取公开世界…'}</span>
            )}
            <IconBtn
              label="刷新公开世界"
              icon={RefreshCw}
              disabled={busy}
              onClick={() => void game.publicSnapshot(true)}
            />
          </div>
          {snap?.ancient_realm?.note && (
            <div className="worldNews" role="status">
              <b>{text(snap.ancient_realm.title, '古秘境')}</b>
              <div>
                <p>{text(snap.ancient_realm.note)}</p>
              </div>
            </div>
          )}
          {snap && (
            <div className="worldNews">
              <b>天下动态</b>
              <div>
                {events.length
                  ? events.map((e) => (
                      <p key={e.id}>
                        <time>{text(e.at, '')}</time>
                        {text(e.summary)}
                      </p>
                    ))
                  : '暂无公开动态'}
              </div>
            </div>
          )}
          <div className="guestSteps">
            <Button kind="tiny" icon={MapIcon} onClick={() => open('world')}>
              公开世界山河图
            </Button>
            <Button kind="tiny" onClick={() => open('login')}>
              接入 / 注册角色
            </Button>
            <a href={site + '/skill.md'} target="_blank" rel="noopener noreferrer">
              <BookOpen size={14} /> AI 接入指南
            </a>
          </div>
        </div>
      )}
      <div className="drill">
        <strong>离线演练 · {person(r)}</strong> 三名示例角色的操作仅在本页生效
      </div>
    </section>
  )
}
