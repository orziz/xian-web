// The launcher's redirected input closes when its window or process exits.
import { createServer } from './server.mjs'

const server = await createServer({publicPreview:true})
const host = '127.0.0.1'
let port = process.argv.includes('--self-test') ? 0 : 37127

function stop() {
  server.close()
  server.closeAllConnections()
  process.stdin.destroy()
}
process.stdin.once('end', stop)
process.stdin.resume()
server.on('error', error => {
  if (port && error.code === 'EADDRINUSE') {
    port = 0
    server.listen(port, host)
  } else {
    console.error('无法启动本机服务。')
    process.exitCode = 1
    process.stdin.destroy()
  }
})
server.once('listening', () => {
  console.log('http://' + host + ':' + server.address().port + '/')
})
server.listen(port, host)
