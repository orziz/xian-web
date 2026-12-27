import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
if (process.platform !== 'win32') throw new Error('请在 Windows 上构建免安装包。')
const out = 'release/Windows'
const target = 'release/Yunyou-Windows-x64.zip'
const runtime = '.work/node.exe'
const license = '.work/NODE-LICENSE.txt'
const archive = '.work/windows-node.tgz'
const version = '24.24.0'
// https://nodejs.org/dist/v24.24.0/SHASUMS256.txt, win-x64/node.exe
const exeSha = '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'
const licenseSha = '0d3371e921ea91519c5fb046f169eb2fb3ac3a9cee53d06a7e87604425dc491b'
const tarSha = '3ZX45wc1m2tT3N/wBIqR2WlsmrdjJXJmjx99iR8PeYEdf0ZnYdSGPXITCanxm9fWG9fGSvi7YePeBhoiM4lqvw=='
const sha256 = input => createHash('sha256').update(input).digest('hex')
const verify = (filename, sha) => fs.existsSync(filename) && sha256(fs.readFileSync(filename)) === sha
const validArchive = () => fs.existsSync(archive)
  && createHash('sha512').update(fs.readFileSync(archive)).digest('base64') === tarSha
const system = name => path.join(process.env.SystemRoot, 'System32', name)
const run = (exe, args) => execFileSync(exe, args, { windowsHide: true, stdio: 'inherit' })
function download(url, file) {
  run(system('curl.exe'), ['--fail', '--location', '--proto', '=https', '--retry', '3',
    '--connect-timeout', '20', '--output', file, url])
}

fs.mkdirSync('.work', { recursive: true })
if (!fs.existsSync('dist/index.html')) throw new Error('请先运行 node tools/build.mjs')
if (!verify(runtime, exeSha)) {
  if (!validArchive()) {
    download('https://registry.npmjs.org/node-win-x64/-/node-win-x64-' + version + '.tgz', archive)
  }
  assert.ok(validArchive(), 'Windows Node.js 压缩包的 SHA-512 不符，已停止。')
  run(system('tar.exe'), ['-xzf', archive, '-C', '.work', '--strip-components', '2', 'package/bin/node.exe'])
}
assert.ok(verify(runtime, exeSha), 'Windows Node.js 的 SHA-256 与官方发布值不符，已停止。')
if (!verify(license, licenseSha)) download('https://raw.githubusercontent.com/nodejs/node/v' + version + '/LICENSE', license)
assert.ok(verify(license, licenseSha), 'Node.js 许可证校验失败。')

// Only include known application assets. Do not package workspace logs, credentials or user files.
const dist = [
  'app.css','app.js','avatars.webp','battle.webp','brush.woff2','icon128.png','icon192.png',
  'icon48.png','icon512.png','icons.webp','index.html','jade.webp','land.webp','manifest.webmanifest',
  'map.webp','mark.svg','OFL.txt','scene.webp','sw.js','THIRD-PARTY.txt'
]
const files = []
function destination(rel) {
  files.push(rel)
  const filename = path.join(out, rel)
  fs.mkdirSync(path.dirname(filename), { recursive: true })
  return filename
}
for (const source of [...dist.map(f => 'dist/' + f), 'tools/server.mjs', 'tools/windows-service.mjs']) {
  fs.copyFileSync(source, destination('app/' + source))
}
fs.copyFileSync(runtime, destination('app/node.exe'))
fs.copyFileSync(license, destination('app/NODE-LICENSE.txt'))
const fallback = [
  '@echo off', 'setlocal', 'chcp 65001 >nul', 'title Yunyou', 'pushd "%~dp0app" || exit /b 1',
  'set "NODE_OPTIONS="', 'set "NODE_PATH="', 'set "PUBLIC_ORIGIN="', 'set "PORT=37127"',
  '".\\node.exe" tools\\server.mjs --open', 'if errorlevel 1 pause', 'popd', ''
]
fs.writeFileSync(destination('备用启动.cmd'), fallback.join('\r\n'))
const manual = [
  '云游录 · 星枢仙界   |   Windows x64 免安装版', '',
  '1. 把整个压缩包解压到同一个文件夹，保留 app 文件夹。',
  '2. 双击「启动云游录.exe」。游戏会在默认浏览器中打开。可先用演练角色熟悉操作。',
  '3. 启动窗口可以最小化。浏览器关闭后，点「打开游戏」可以再次进入。',
  '4. 退出时，请先在游戏内锁定或移除正式角色，再关闭游戏页面并点「停止并退出」。', '',
  '如果启动器不能运行，可双击「备用启动.cmd」，游玩期间保留命令窗口。',
  '只需打开一个启动窗口。同一台电脑、同一浏览器用户和同一端口才能访问原有本机存档。',
  '默认地址为 http://127.0.0.1:37127/，端口被占用时会换用临时端口。',
  '本机服务只监听这台电脑。连接正式服需要联网，操作将影响真实角色。',
  '请使用自己拥有的账号。妥善保存原始凭证和本机解锁口令。', '',
  '此为第三方玩家工具。启动器由项目源码编译，未作代码签名。',
  '内附 Node.js v' + version + '，许可证见 app/NODE-LICENSE.txt。',
  '前端依赖及字体许可证见 app/dist/THIRD-PARTY.txt。', ''
]
fs.writeFileSync(destination('使用说明.txt'), '\ufeff' + manual.join('\r\n'))
const iconPng = fs.readFileSync('dist/icon128.png')
const ico = Buffer.from([0,0,1,0,1,0,128,128,0,0,1,0,32,0,0,0,0,0,22,0,0,0])
ico.writeUInt32LE(iconPng.length, 14)
fs.writeFileSync('.work/windows.ico', Buffer.concat([ico, iconPng]))
fs.writeFileSync(destination('玩家指南.txt'), '\ufeff' + fs.readFileSync('docs/玩家指南.txt','utf8').replace(/\r?\n/g, '\r\n'))
const launcher = destination('启动云游录.exe')
run(path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'), [
  '/nologo', '/codepage:65001', '/target:winexe', '/platform:x64', '/optimize+',
  '/win32icon:' + path.resolve('.work/windows.ico'), '/out:' + path.resolve(launcher), path.resolve('tools/windows.cs')
])
execFileSync(path.resolve(launcher), ['--self-test'], { timeout: 20000, windowsHide: true })

// Exercise the packaged service on an ephemeral loopback port, without contacting the game.
const child = spawn(path.resolve(out, 'app/node.exe'), ['tools/windows-service.mjs', '--self-test'], {
  cwd: path.resolve(out, 'app'), stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true
})
const timer = setTimeout(() => child.kill(), 20000)
const exit = once(child, 'exit')
try {
  const first = await Promise.race([once(child.stdout, 'data'), exit.then(() => {throw new Error('本机服务启动失败。')})])
  const base = first[0].toString().trim()
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/$/)
  for (const name of dist) {
    const res = await fetch(base + name, { signal: AbortSignal.timeout(5000) })
    assert.equal(res.status, 200, name)
    const actual = sha256(Buffer.from(await res.arrayBuffer()))
    assert.equal(actual, sha256(fs.readFileSync('dist/' + name)), name)
  }
  for (const denied of ['node.exe', 'tools/server.mjs', 'NODE-LICENSE.txt']) {
    assert.equal((await fetch(base + denied)).status, 404)
  }
} finally {
  child.stdin.end()
  const [status] = await exit
  clearTimeout(timer)
  assert.equal(status, 0, '本机服务关闭异常。')
}

// Use .NET's UTF-8 zip writer so Windows Explorer retains the Chinese filenames.
const tmp = '.work/windows-' + randomUUID() + '.zip'
const zip = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.IO.Compression',
  'Add-Type -AssemblyName System.IO.Compression.FileSystem',
  '$root = (Resolve-Path -LiteralPath "release/Windows").ProviderPath',
  '$archive = [IO.Compression.ZipFile]::Open("' + tmp + '", [IO.Compression.ZipArchiveMode]::Create, [Text.Encoding]::UTF8)',
  'try {',
  'foreach ($name in @(' + files.map(f => "'" + f + "'").join(',') + ')) {',
  '$source = Join-Path $root $name',
  '[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $source, $name, [IO.Compression.CompressionLevel]::Optimal)',
  '}',
  '} finally { $archive.Dispose() }'
].join('\n')
run(system('WindowsPowerShell/v1.0/powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', zip])
fs.renameSync(tmp, target)
console.log('Windows x64 · 启动器和', dist.length, '项资源通过验证 ·', target, sha256(fs.readFileSync(target)))
