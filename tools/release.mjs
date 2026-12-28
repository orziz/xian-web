import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { crc32, deflateRawSync } from 'node:zlib'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const args = process.argv.slice(2)
if (args.length && (args.length !== 1 || args[0] !== '--pack-only')) {
  throw new Error('用法为 node tools/release.mjs [--pack-only]')
}
if (!args.length) {
  for (const tool of ['tools/build.mjs', 'tools/windows.mjs']) {
    execFileSync(process.execPath, [tool], { stdio: 'inherit', windowsHide: true })
  }
}

// Standard ZIP32, UTF-8 filenames, no external archive utility or runtime dependency.
function uint16(n) {
  const b = Buffer.alloc(2)
  b.writeUInt16LE(n)
  return b
}
function uint32(n) {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(n)
  return b
}
function zip(entries) {
  const files = [], directory = []
  let offset = 0
  for (const [name, file] of entries) {
    const info = lstatSync(file)
    if (!info.isFile()) throw new Error('发布文件异常 ' + file)
    const raw = readFileSync(file)
    const compressed = deflateRawSync(raw, { level: 9 })
    const filename = Buffer.from(name, 'utf8')
    const m = info.mtime
    const time = m.getHours() << 11 | m.getMinutes() << 5 | m.getSeconds() >> 1
    const date = Math.max(0, Math.min(127, m.getFullYear() - 1980)) << 9 | (m.getMonth() + 1) << 5 | m.getDate()
    const fields = Buffer.concat([
      uint16(20), uint16(0x800), uint16(8), uint16(time), uint16(date), uint32(crc32(raw)),
      uint32(compressed.length), uint32(raw.length), uint16(filename.length), uint16(0)
    ])
    const local = Buffer.concat([uint32(0x04034b50), fields, filename])
    files.push(local, compressed)
    directory.push(uint32(0x02014b50), uint16(20), fields, Buffer.alloc(10), uint32(offset), filename)
    offset += local.length + compressed.length
  }
  const central = Buffer.concat(directory)
  return Buffer.concat([
    ...files, central, uint32(0x06054b50), uint32(0), uint16(entries.length), uint16(entries.length),
    uint32(central.length), uint32(offset), uint16(0)
  ])
}

// Only application files belong in a release. Never recurse into build caches or local profiles.
function sources(dir, pattern) {
  if (!lstatSync(dir).isDirectory()) throw new Error('发布目录异常 ' + dir)
  return readdirSync(dir, { withFileTypes: true })
    .filter(f => f.isFile() && pattern.test(f.name) && !/^(?:tmp|temp|debug|private|local)[._-]/i.test(f.name))
    .map(f => dir + '/' + f.name).sort()
}
const samePath = name => [name, name]
const windows = 'Yunyou-Windows-x64.zip'
const userscript = 'Yunyou.user.js'
const offline = '云游录-离线演练.html'
const guide = '玩家指南.txt'
const mobile = [
  ...[userscript, 'THIRD-PARTY.txt', offline].map(name => [name, 'release/' + name]),
  [guide, 'docs/' + guide]
]
const assets = [
  'avatars.webp', 'battle.webp', 'brush.woff2', 'icons.webp', 'jade.webp', 'land.webp',
  'map.webp', 'mark.svg', 'OFL.txt', 'scene.webp'
]
const shared = [
  ...assets, 'app.css', 'app.js', 'index.html', 'THIRD-PARTY.txt',
  'icon48.png', 'icon128.png', 'icon192.png', 'icon512.png'
]
const extension = [...shared, 'open.js', 'manifest.json'].map(name => [name, 'release/云游录-浏览器扩展/' + name])
const server = [
  ...[...shared, 'manifest.webmanifest', 'sw.js'].map(name => 'dist/' + name),
  'tools/server.mjs', 'LICENSE'
].map(samePath)
server.push(['README.md', 'docs/自托管.md'])
const sourceDirs = ['src', 'src/actions', 'src/pages', 'src/roles', 'src/shell', 'src/ui']
const source = [
  '.gitignore', 'LICENSE', 'README.md', 'CONTRIBUTING.md', 'index.html', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'tsconfig.json',
  ...sourceDirs.flatMap(dir => sources(dir, /^[a-z0-9_-]+\.(?:tsx?|css)$/i)), 'src/zones.json',
  ...sources('tools', /^[a-z0-9_-]+\.(?:mjs|cs)$/i),
  ...sources('tests', /^[a-z0-9_-]+(?:\.test)?\.mjs$/i),
  ...[...assets, 'manifest.webmanifest'].map(name => 'public/' + name),
  'docs/美术素材.md', 'docs/维护导航.md', 'docs/自托管.md', 'docs/' + guide
].map(samePath)
const packages = [
  ['Yunyou-Mobile.zip', mobile],
  ['Yunyou-Extension.zip', extension],
  ['Yunyou-Server.zip', server],
  ['Yunyou-Source.zip', source]
]
const out = name => 'release/' + name
if (!lstatSync(out(windows)).isFile()) throw new Error('请先生成 Windows 免安装包。')
const prepared = packages.map(([name, entries]) => [name, zip(entries)])
for (const [name, data] of prepared) {
  writeFileSync(out(name), data)
  console.log(name, data.length, 'bytes')
}
const artifacts = [windows, ...packages.map(([name]) => name), userscript, offline]
const checksums = artifacts.map(name => {
  const hash = createHash('sha256').update(readFileSync(out(name))).digest('hex')
  return hash + '  ' + name + '\n'
})
writeFileSync(out('SHA256SUMS.txt'), checksums.join(''))
console.log('已为', artifacts.length, '项交付文件生成 release/SHA256SUMS.txt')
