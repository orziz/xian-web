import {build,transform} from 'esbuild'
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const write=async(p,s)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,s)}
const read=p=>fs.readFile(p,'utf8')
await fs.mkdir('dist',{recursive:true})
await fs.cp('public','dist',{recursive:true})
const marks=await fs.readFile('public/mark.svg')
for(const n of [48,128,192,512])await sharp(marks,{density:600}).resize(n,n).png().toFile('dist/icon'+n+'.png')
const {outputFiles}=await build({entryPoints:['src/main.tsx'],bundle:true,platform:'browser',format:'iife',target:['chrome103','safari15.4','firefox103'],minify:true,legalComments:'inline',write:false,charset:'utf8',define:{'process.env.NODE_ENV':'"production"'}})
const js=outputFiles[0].text
const html=await read('index.html')
const staticRules=[
  ...Array.from({length:6},(_,i)=>`.app .portrait.face-${i}{background-position:${(i%3)*50}% ${Math.floor(i/3)*100}%}`),
  ...Array.from({length:16},(_,i)=>`.app .art.art-${i}{background-position:${((i%4)*100/3).toFixed(4)}% ${(Math.floor(i/4)*100/3).toFixed(4)}%}`),
  ...Array.from({length:49},(_,k)=>`.app .sz-${k+24}{width:${k+24}px;height:${k+24}px}`),
  ...Array.from({length:201},(_,k)=>`.app .pos[data-x="${k}"]{left:${k/2}%}`),
  ...Array.from({length:201},(_,k)=>`.app .pos[data-y="${k}"]{top:${k/2}%}`)
].join('\n')
const raw=(await Promise.all(['base','home','play','battle','letters','bestiary','responsive','choices','estate'].map(k=>read('src/'+k+'.css')))).join('\n')+'\n'+staticRules
const css=(await transform(raw,{loader:'css',minify:true,charset:'utf8',target:['chrome103','safari15.4','firefox103']})).code
const resources=['scene.webp','land.webp','jade.webp','icons.webp','avatars.webp','map.webp','battle.webp','brush.woff2']
function uri(n,b){return 'data:'+(n.endsWith('woff2')?'font/woff2':n.endsWith('svg')?'image/svg+xml':'image/webp')+';base64,'+b.toString('base64')}
let packed=css
for(const n of resources) packed=packed.replaceAll(n,uri(n,await fs.readFile('public/'+n)))
const legal=(await Promise.all(['react','react-dom','lucide-react','scheduler'].map(async p=>{
  const base=p==='scheduler'?path.resolve('node_modules/react-dom','../node_modules/scheduler'):'node_modules/'+p
  let dir=base
  if(p==='scheduler')dir=path.join(path.dirname(await fs.realpath('node_modules/react-dom')),'scheduler')
  const name=(await fs.readdir(dir)).find(n=>/^license(?:\.txt|\.md)?$/i.test(n))
  return p+'\n'+await read(path.join(dir,name))
}))).join('\n\n')+'\n\nMa Shan Zheng\n'+await read('public/OFL.txt')
await write('dist/THIRD-PARTY.txt',legal)
await write('dist/app.css',css)
const buildId=createHash('sha256').update(js+packed+html).digest('hex').slice(0,16)
const sw="if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(()=>{});"
await write('dist/app.js',js+'\n'+sw)
await write('dist/index.html',html)
const shell=['./','./index.html','./app.js','./app.css','./manifest.webmanifest','./icon192.png','./icon512.png','./mark.svg',...resources.map(p=>'./'+p)]
await write('dist/sw.js',`const cache='yunyou-${buildId}',paths=${JSON.stringify(shell)}
self.addEventListener('install',event=>event.waitUntil(caches.open(cache).then(c=>c.addAll(paths)).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('yunyou-')&&k!==cache)await caches.delete(k);await self.clients.claim()})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!paths.some(p=>new URL(p,self.location).href===event.request.url))return
 event.respondWith((async()=>{const c=await caches.open(cache);try{const res=await fetch(event.request);if(res.ok)await c.put(event.request,res.clone());return res}catch{return (await c.match(event.request))||Response.error()}})())
})`)
const single=html.replace(/<link rel="(manifest|apple-touch-icon)"[^\n]+\n/g,'').replace('./mark.svg',uri('mark.svg',marks)).replace('<link rel="stylesheet" href="./app.css">',()=>'<style>'+packed+'</style>').replace('<script src="./app.js" defer></script>','').replace('</body>',()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body>')
await write('release/云游录-离线演练.html',single)
const extension='release/云游录-浏览器扩展/'
await fs.cp('dist',extension,{recursive:true,filter:p=>!['manifest.webmanifest','sw.js'].includes(path.basename(p))})
await write(extension+'index.html',html.replace(/<link rel="manifest"[^\n]+/g,''))
await write(extension+'app.js',js)
await write(extension+'manifest.json',JSON.stringify({
  manifest_version:3,name:'云游录 · 星枢仙界',version:'1.2.0',description:'独立窗口游玩星枢仙界。只连接 xian.orzi.me。',host_permissions:['https://xian.orzi.me/*'],
  icons:{48:'icon48.png',128:'icon128.png'},action:{default_title:'打开云游录'},background:{service_worker:'open.js'},content_security_policy:{extension_pages:"script-src 'self'; object-src 'none'; connect-src https://xian.orzi.me; base-uri 'none'"}
},null,2))
await write(extension+'open.js',"chrome.action.onClicked.addListener(()=>chrome.tabs.create({url:chrome.runtime.getURL('index.html')}));\n")
// Userscript runs only on a dedicated entry URL. It never reads the official site's token.
const userStyle=':host{all:initial;display:block;position:fixed;inset:0;z-index:2147483600;overflow:auto;background:#f2f2ea;}'+packed
const entryStyle=':host{all:initial;position:fixed;z-index:2147483500;bottom:16px;right:16px}a{display:inline-block;background:#165848;color:#fff5d7;border-radius:24px;border:1px solid #d5c08a;box-shadow:0 4px 14px #163b3240;padding:11px 16px;font:15px sans-serif;text-decoration:none}'
const user=`// ==UserScript==
// @name         云游录 · 星枢仙界
// @namespace    yunyou.xingshu.local
// @version      1.2.0
// @description  在星枢首页使用云游录界面。仅访问游戏同源接口。
// @match        https://xian.orzi.me/*
// @run-at       document-end
// @grant        none
// @noframes
// ==/UserScript==
(function(){
'use strict';
if(location.pathname!=='/'||window.top!==window||document.getElementById('yunyou'))return;
if(new URLSearchParams(location.search).get('yunyou')!=='1'){
 const wrap=document.createElement('div');const sr=wrap.attachShadow({mode:'open'});
 if('adoptedStyleSheets' in sr&&'replaceSync' in CSSStyleSheet.prototype){const s=new CSSStyleSheet();s.replaceSync(${JSON.stringify(entryStyle)});sr.adoptedStyleSheets=[s];}
 const entry=document.createElement('a');entry.href='/?yunyou=1';entry.textContent='进入云游录';sr.append(entry);
 document.body.append(wrap);return;
}
const host=document.createElement('div');host.id='yunyou';document.body.append(host);
const scope=host.attachShadow({mode:'open'});
const style=${JSON.stringify(userStyle)};
if('adoptedStyleSheets' in scope&&'replaceSync' in CSSStyleSheet.prototype){
 const sheet=new CSSStyleSheet();sheet.replaceSync(style);scope.adoptedStyleSheets=[sheet];
}else{
 const sheet=document.createElement('style');sheet.textContent=style;scope.append(sheet)
}
for(const node of document.body.children)if(node!==host&&node instanceof HTMLElement)node.hidden=true;
document.title='云游录 · 星枢仙界';
const container=document.createElement('div');container.id='yunyou-root';scope.append(container);
${js}
})();
/* ${legal.replaceAll('*/','* /')} */`
await write('release/Yunyou.user.js',user)
await write('release/THIRD-PARTY.txt',legal)
console.log('Built',buildId,'· JS',Math.round(js.length/1024),'KiB · CSS',Math.round(css.length/1024),'KiB')
