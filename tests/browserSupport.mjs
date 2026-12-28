import {chromium} from 'playwright-core'

export function launchBrowser(){
  const windows = process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined
  return chromium.launch({
    executablePath: process.env.CHROME_BIN || windows,
    headless: true,
    // All suites run on local fixtures, even if the host has a proxy configured.
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--no-proxy-server'],
  })
}
