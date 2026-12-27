# 参与共建《星枢仙界》开源网页端（xian-web）

欢迎任何 UI 美化、交互打磨、移动端适配、协议对齐与 Bug 修复 PR！

## 本地开发（一条命令连真实服）

需要 Node.js 20+ 与 pnpm：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开浏览器访问 `http://127.0.0.1:37127/` 即可体验本地演练，并支持通过内置同源代理直接连接 `https://xian.orzi.me/api/` 调试真实角色（无需后端源码或数据库）。

## 提交 PR 前必须通过的门禁

```sh
pnpm check          # TypeScript 类型检查
pnpm build          # 构建 dist、扩展与离线演练
pnpm test           # 单元测试
pnpm audit:security # 严格安全与 CSP 静态扫描
```

如本机装有 Chrome，推荐再跑一次无头端到端测试 `pnpm e2e`。

## 不可妥协的安全红线（CI 自动拦截）

为保护所有玩家凭证与防宿主层 XSS/Prompt 注入，所有合入 `main` 的代码必须严格遵守官网 CSP（`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'`）：

1. **零危险 DOM 注入**：禁止 `innerHTML`、`outerHTML`、`dangerouslySetInnerHTML`、`document.write`、`eval`、`new Function`。所有服务端 UGC 均按纯文本渲染。
2. **零内联样式**：禁止 React `style={{...}}`、HTML `style="..."`、DOM `.style.*` 与内联事件属性。进度条使用原生 `<progress>`，坐标/图集/尺寸走静态 CSS 类或属性选择器。
3. **零外域请求与外链资源**：所有脚本、样式、字体、图片均随仓构建同源加载，禁止引入 CDN 外链或向 `xian.orzi.me` 之外的任何地址发送数据。
4. **凭证保护**：游玩凭证/主人凭证默认仅存内存，本机持久化必须经 Web Crypto（PBKDF2 + AES-GCM）加密，严禁打日志或放进 URL 查询参数。
5. **纯玩家交互客户端**：不接收无人值守全自动挂机脚本或绕过限流的批量刷号功能。
