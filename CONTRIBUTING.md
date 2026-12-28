# 参与共建《星枢仙界》开源网页端（xian-web）

欢迎任何 UI 美化、交互打磨、移动端适配、协议对齐与 Bug 修复 PR！

## 本地开发

建议使用与 CI 一致的 Node.js 22 和 pnpm 10。先查[维护导航](docs/维护导航.md)，按改动找到页面、协议组装和测试入口。

```sh
pnpm install --frozen-lockfile
pnpm build
```

离线查看可打开 `release/云游录-离线演练.html`。如需运行本机代理，构建后用 `pnpm start`，或执行 `pnpm dev` 重新构建并启动。默认访问地址为 `http://127.0.0.1:37127/`。访问首页会匿名读取正式服快照。接入正式角色的操作会产生真实后果，回归测试用本地夹具和合成凭证。

## 提交 PR 前必须通过的门禁

```sh
pnpm check          # TypeScript 类型检查
pnpm build          # 构建 dist、扩展与离线演练
pnpm test           # 单元测试
pnpm run audit:security # 严格安全与 CSP 静态扫描
```

修改页面或交互时，构建后再运行 `pnpm e2e`。浏览器路径与环境配置见 [README](README.md#源码和回归)。

## 安全要求

`tools/audit.mjs` 检查常见不安全写法。评审仍需核对数据流和权限。所有合入 `main` 的代码必须严格遵守官网 CSP（`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'`）：

1. **零危险 DOM 注入**：禁止 `innerHTML`、`outerHTML`、`dangerouslySetInnerHTML`、`document.write`、`eval`、`new Function`。所有服务端 UGC 均按纯文本渲染。
2. **零内联样式**：禁止 React `style={{...}}`、HTML `style="..."`、DOM `.style.*` 与内联事件属性。进度条使用原生 `<progress>`，坐标/图集/尺寸走静态 CSS 类或属性选择器。
3. **加载与传输**：所有脚本、样式、字体、图片均随仓构建同源加载，不加载第三方 CDN 资源。官网与本机代理使用同源 API，扩展和用户脚本仅连接正式游戏站点。官方资源导航可打开独立页面，链接中严禁带上玩家信息或凭证。
4. **凭证保护**：游玩凭证/主人凭证默认仅存内存，本机持久化必须经 Web Crypto（PBKDF2 + AES-GCM）加密，严禁打日志或放进 URL 查询参数。
5. **纯玩家交互客户端**：不接收无人值守全自动挂机脚本或绕过限流的批量刷号功能。
