import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import path from 'node:path'
import {createServer} from '../tools/server.mjs'
import {once} from 'node:events'
const server=await createServer()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/'
const exec=process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)
const browser=await chromium.launch({executablePath:exec,headless:true})
try{
  await mkdir('test-results',{recursive:true})
  for(const [name,width,height] of [['desktop',1440,940],['phone',390,844],['laptop',1280,800],['narrow',360,760],['tablet',920,950]]){
    const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',deviceScaleFactor:1,hasTouch:width<1000,isMobile:width<700,reducedMotion:'reduce',serviceWorkers:'block'})
    page.on('pageerror',e=>console.error(name,e.message))
    page.on('console',m=>{if(m.type()==='error')console.error(name,m.text().slice(0,130))})
    await page.goto(url)
    await page.waitForSelector('.scene',{timeout:5000})
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:path.join('test-results',name+'.png')})
    console.log(name,await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,body:document.body.scrollHeight})))
    await page.close()
  }
}finally{await browser.close();server.close()}
