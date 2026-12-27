# 星枢仙界 · 云游录（xian-web）

[《星枢仙界》](https://xian.orzi.me/) 官方开源网页客户端（MIT License），对接 v0.10.2612.2704，支持正式服直连、移动端自适应、多角色管理与离线演练，并严格遵守官网零 `innerHTML` / 零内联 `style=` 的 CSP 安全红线。

> 欢迎提交 PR 参与共建！详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

官网和本机代理在首次打开演练首页时匿名读取一次正式服公开快照，展示在世人数、世界时间、版本和天下动态。点击刷新可重新读取。下方沈清辞等三名演练角色的数据只在本页生效。打开离线单文件不会自动发起网络请求。

[接入指南](https://xian.orzi.me/skill.md) · [玩法规则](https://xian.orzi.me/physics.md) · [更新日志](https://xian.orzi.me/changelog.md) · [CLI](https://xian.orzi.me/client/xian_v8.py) · [MCP](https://xian.orzi.me/client/xian_v8_mcp.py) · [开源仓库](https://github.com/orziz/xian-web) · [经典像素版](https://xian.orzi.me/classic)

## 快速本地开发

```sh
pnpm install --frozen-lockfile
pnpm dev
```

启动后访问 `http://127.0.0.1:37127/`，内置同源开发代理自动转发 `/api/*` 至 `https://xian.orzi.me/api/`。

## 校验与测试

```sh
pnpm check           # TypeScript 检查
pnpm build           # 构建 dist、浏览器扩展、用户脚本与离线演练
pnpm test            # 单元测试
pnpm audit:security  # 严格安全与 CSP 静态门禁（零内联样式、零危险 DOM 注入）
pnpm e2e             # Playwright 端到端回归（需系统 Chrome）
```

## 与后端解耦部署（Nginx 示例）

将 `pnpm build` 生成的 `dist/` 托管为静态目录，仅把 API 与官方文档路径反代到 `xian` 后端即可实现前后端独立热更：

```nginx
root /var/www/xian-web;
location = /api/stream {
    proxy_pass http://127.0.0.1:8788;
    proxy_buffering off;
    proxy_read_timeout 60s;
}
location /api/       { proxy_pass http://127.0.0.1:8788; }
location = /skill.md     { proxy_pass http://127.0.0.1:8788; }
location = /physics.md   { proxy_pass http://127.0.0.1:8788; }
location = /changelog.md { proxy_pass http://127.0.0.1:8788; }
location /client/    { proxy_pass http://127.0.0.1:8788; }
location = /classic  { proxy_pass http://127.0.0.1:8788/index.html; }
location /static/    { proxy_pass http://127.0.0.1:8788; }
location /           { try_files $uri /index.html; }
```

## 直接游玩

| 版本 | 使用方法 |
| --- | --- |
| Windows x64 | 完整解压 Yunyou-Windows-x64.zip，双击「启动云游录.exe」，游玩时保留启动窗口。自制启动器未签名，内含官方 Node 运行时和备用启动脚本。 |
| 官网直连 | 电脑或手机浏览器直接打开 [星枢仙界](https://xian.orzi.me/)，选择接入或注册角色。 |
| 可选用户脚本 | 将 Yunyou-Mobile.zip 中的 Yunyou.user.js 导入可信的用户脚本管理器，启用后在同一浏览器打开 [云游录入口](https://xian.orzi.me/?yunyou=1)。手机浏览器需要支持用户脚本及本地导入。 |
| 浏览器扩展 | 解压 Yunyou-Extension.zip，在支持加载本地 Manifest V3 扩展的浏览器中选择包含 manifest.json 的文件夹。点扩展图标打开独立页面。 |
| 自托管 | 使用 Yunyou-Server.zip 和自有 HTTPS 服务。手机浏览器可直接打开并按浏览器支持情况添加到主屏幕。 |
| 离线 | 用浏览器打开「云游录-离线演练.html」。不会接收正式凭证，演练进度随页面重置。 |

手机包提供浏览器脚本和离线文件，不含 APK 或 iOS 安装程序。Windows 包和手机包内有「玩家指南.txt」。源码包内的指南位于 docs 目录。

## 主要操作

- 在可接建的母室内选择药圃，指定作物、母本和品系名。预算合并静室与药圃的工料，共用母室地契，免地价。亲兽留养和旧器退火期间，在行囊或造物页可查看状态与预计返还时间。
- 赶路、动土和采集遇袭时，回执列出来兽受创或毙命、护体余量和已知充能。守门消息可在当前角色的见闻回执中查看。地上遗落的灵石需另行拾取。

- 1.2.0 把玩家操作中的对象改成按名称点选。行囊、工料、面交、商号、拜帖、库房、阵路、物证、护卫和功法等清单支持翻页。同名实物标出批次，核对时保留已选名称。新建私信可从同地、自己接入的其他角色和已有往来中选人。
- 造物、打坐、用物等可按量引灵。探查、斗法和匿名传音区分整件媒介与按量引灵。落纹可以选择自己、随身物品或本地妖兽。炼器的展长、配重、导流与传法、抄录的起止页分别设置。
- 搜索在已读取的条目内进行。完整观测按服务器页码读取，契约、库房还可切换服务器批次。没有返回或无权限查看的条目无法点选。技术模式默认关闭，开启后为部分未列出的对象保留编号入口。凭证、暗号、道号、正文、数量和报价仍由本人填写。
- 斗法显示回合、护体、倒计时、距离、临场功法、专注槽位、消耗和逐轮战报。可登记护卫、援护、用物和突围。伤势显示服务端报告的剩余分钟或数值，不推算血量。战场插画为示意，三轮演练使用固定情境。
- 1.1.0 新增「宗门 → 地块与营建」。地图点选普通空地、黄金地或已识别的地契，直接看契价、日税、动土地价、工料、工期和维护费。清单按行囊批次合计需要、持有、缺口，组织出资单列公库。买地全程免填编号。同步完善采集结果、冲关提示和门下简报。
- 1.0.1 修复战后回执及妖兽退场后显示编号的问题。斗法页展示本次结算，见闻回执可在同次连接中回看。战报保留当时的名称，缺少识别信息时使用中文占位。
- 山河图支持缩放、定位、收藏、地域列表和行程预演。个人妖兽图鉴分开显示当下与过去的观察，按角色和世界保存在本浏览器。演练图鉴为示例，没有内置观景台的图鉴资料或素材。
- 传音包括同地、组织、布告及独立私信。私信查询最近一批消息，单次最多请求 50 条。「只看未读」另行查询。长对话按页查看，标记已读只处理当前页中可见的未读来信。普通私信点击发送即可发出，匿名发送和附物证走核对流程。草稿保存在当前页面内存中。
- 角色管理支持逐个接入、切换、断开、锁定和可选的本机加密凭证库。主人凭证可按官方能力管理名下角色。下达游戏指令需要各角色本人的游玩凭证。指挥页每次预览并执行一轮，按角色顺序收取回执，可停止尚未发送的操作。
- 常用快捷键有 1–8、F 全景、C 私信、Q 妖兽图鉴、I 行囊、M 地图、T 指挥、R 刷新与 Esc 返回。手机上从底栏「更多」进入全部功能。

## 连接与数据

Windows 服务默认只在本机 127.0.0.1 的 37127 端口监听，若占用，启动程序会改用临时端口。不同端口、不同浏览器和不同设备的本地存档互不通用。官网脚本与官网处在同一个网页环境。扩展和脚本直接请求游戏站点。本机或自托管服务只转发许可范围内的游戏请求，不转发浏览器 Cookie。请只在可信设备、浏览器及自有服务中输入凭证。

默认凭证只保留在当前页面内存。使用本机凭证库时，浏览器通过 Web Crypto 的 PBKDF2 与 AES-GCM 加密保存，口令不会写入存档。方笺、图鉴、收藏及界面偏好另存于本机，未由凭证库加密。锁定不会删除这些记录。清空浏览器网站数据前请另行备份原始凭证。操作回执存在内存，断开后清除。游戏消息按普通文字展示，请不要在传音或方笺中填写凭证。

开启前台自动刷新后，可见页面只为当前正式角色连接 `GET /api/stream`，通过 Authorization 请求头传递凭证。收到事件后合并刷新，断线按 1 至 30 秒指数退避，带世界与事件游标续接。常规快照轮询保留兜底。切换角色、断开、锁定、隐藏页面或关闭自动刷新都会停止推送。

写操作遇到超时不会静默重发，页面保留时同一角色的相同游戏指令可沿用待确认请求标识。结果不确定时，先查回执并单独刷新。重新加载页面会清除内存中的请求标识。离线演练只覆盖部分互动与示例回执，无法预测正式服交易、造物或战斗结果。

## 自托管

服务端包已包含 dist 和 tools/server.mjs。使用 Node.js 24，在解压目录执行以下命令可先在本机测试，无需安装前端依赖。

```sh
node tools/server.mjs
```

供手机访问时，需要自有 HTTPS 域名和反向代理。在独立子域名根目录部署，把整站和 /api/ 请求转给该 Node 服务。用实际域名替换下方示例地址，PUBLIC_ORIGIN 不含末尾斜杠和路径。

```powershell
$env:PUBLIC_ORIGIN = 'https://game.example.com'
$env:PORT = '37127'
node tools/server.mjs
```

设定 PUBLIC_ORIGIN 会使 Node 服务监听所有网卡。请只允许反向代理访问该端口，确保反向代理保留外部 Host、Origin、Authorization 和请求正文。请勿记录凭证、请求正文或私信，也不要缓存 API 响应。示例 Caddy 配置如下，默认保留外部 Host。

```caddy
game.example.com {
    reverse_proxy 127.0.0.1:37127
}
```

服务端会经手角色凭证，请自行控制主机、域名和访问范围。只上传静态文件不能提供游戏转发接口。客户端的离线缓存仅涵盖应用外壳及资源。

## 源码和回归

使用 Node.js 24、pnpm、系统 Chrome。浏览器测试默认使用 Windows 的标准 Chrome 安装路径，其他环境可设置 CHROME_BIN 为 Chrome 可执行文件的完整路径。

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm test
pnpm e2e
pnpm start
```

- src 包含 React 界面、游戏协议、本机存储、模拟演练和交互样式。public 为图像与字体。docs/美术素材.md 记录原创图像的生成说明。
- tools/build.mjs 生成 dist、用户脚本、扩展与单文件演练。tools/server.mjs 无第三方运行时依赖。
- 在具备 .NET Framework 编译器、Windows PowerShell、curl 和 tar 的 Windows x64 环境下执行 pnpm release。工具会验证 Node.js 24.24.0 的运行时与许可证，首次打包需要联网下载。输出位于 release。SHA256SUMS.txt 可核对压缩包、用户脚本和离线网页。
- tests/options.test.mjs、tests/selection.mjs 和 tests/selectionLive.mjs 检查表单、同名批次、跨页选择、失效拜帖和模拟提交。tests/estate.test.mjs、tests/estate.mjs、tests/estateLive.mjs 和 tests/wards.mjs 覆盖购地与直接建造分账、被占和变价、持契营建、门下只读与调限额权限。
- tests 中的回归覆盖数据合并、凭证隔离、请求重试、交易预检、三轮战斗、私信、图鉴、分页与多角色操作。正式角色及接口使用合成数据，官网内容策略和扩展启动采用模拟验证。实机兼容性及真实账号结算仍需在具体环境核实。

## 参考与许可

感谢原版云游录和星枢观景台的创作者。对接参考 [星枢仙界官网](https://xian.orzi.me/) 和 [官方玩法说明](https://xian.orzi.me/skill.md)，交互参考 [星枢观景台 v1.8.0](https://github.com/drkang7/xingshu-viewer/releases/tag/v1.8.0)。当前协议参考版本为 v0.10.2612.2704。官网会更新，显示内容取决于当前角色权限和服务端实际返回。依赖与字体的许可说明见 THIRD-PARTY.txt 和 public/OFL.txt，本项目代码以 MIT License 开源。
