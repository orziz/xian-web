import {readdir,readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)

const rules=[
  ['innerHTML / outerHTML sink',/\b(?:innerHTML|outerHTML|dangerouslySetInnerHTML|setHTMLUnsafe)\b/],
  ['document.write sink',/\bdocument\.write\s*\(/],
  ['dynamic code execution',/\b(?:eval|Function)\s*\(/],
  ['inline React style prop',/\bstyle\s*=\s*\{/],
  ['inline HTML style attribute',/<[a-z][^>]*\sstyle\s*=/i],
  ['inline DOM .style mutation',/\.style\s*(?:\.[a-zA-Z_$]|\[)/],
  ['inline HTML event handler',/<[a-z][^>]*\son[a-z]+\s*=\s*["']/i],
  ['external script/stylesheet URL',/<(?:script|link)\b[^>]+(?:src|href)\s*=\s*["']https?:\/\//i],
]

async function walk(dir){
  const out=[]
  for(const ent of await readdir(dir,{withFileTypes:true})){
    const full=path.join(dir,ent.name)
    if(ent.isDirectory())out.push(...await walk(full))
    else if(/\.(?:ts|tsx|js|mjs|html)$/.test(ent.name))out.push(full)
  }
  return out
}

const targets=['index.html',...await walk('src')]
const failures=[]
for(const file of targets){
  const lines=(await readFile(file,'utf8')).split('\n')
  lines.forEach((line,i)=>{
    for(const [label,re] of rules){
      if(re.test(line))failures.push(`${file}:${i+1}: ${label}`)
    }
  })
}

const serverSrc=await readFile('tools/server.mjs','utf8')
if(/unsafe-inline|unsafe-eval/.test(serverSrc)){
  failures.push('tools/server.mjs: CSP must not allow unsafe-inline or unsafe-eval')
}

if(failures.length){
  console.error('Security/CSP audit failed:\n'+failures.map(f=>'  - '+f).join('\n'))
  process.exit(1)
}
console.log(`Security/CSP audit passed (${targets.length} source files checked, zero inline styles or unsafe sinks).`)
