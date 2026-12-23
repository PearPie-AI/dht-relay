const http = require('http')
const https = require('https')
const { WebSocketServer } = require('ws')

const { relay } = require('../index.js')
const Stream = require('../ws.js')

// The largest WebSocket message a legitimate client sends; ws closes the
// connection (1009) on anything bigger instead of buffering up to its 100 MiB
// default. One secret-stream frame is at most 3 + 2^24 - 1 bytes plus under
// 16 KiB of earlier frames streamx batched before drain; 64 KiB of headroom.
const MAX_PAYLOAD = 16 * 1024 * 1024 + 64 * 1024

const jsonLog = (level, msg, fields = {}) => {
  console.log(JSON.stringify({ t: new Date().toISOString(), level, msg, ...fields }))
}

/**
 * Start a WebSocket DHT-relay gateway. Never logs client IP addresses or ports.
 *
 * Structured log events:
 *   "listening"                        { port }
 *   "Gateway stats"                    { clients, max_clients }  every statsMs
 *   "client cap reached, rejecting"    { cap }
 */
async function startGateway ({
  dht,
  port = 49443,
  host = '127.0.0.1',
  maxClients = 200,
  maxPayload = MAX_PAYLOAD,
  statsMs = 60_000,
  pingMs = 30_000,
  handshakeTimeout,
  cert = null,
  key = null,
  log = jsonLog
}) {
  if ((cert && !key) || (!cert && key)) {
    throw new Error('Requires both cert and key for TLS')
  }

  let clients = 0
  let httpServer = null
  let wss = null

  if (cert && key) {
    httpServer = https.createServer({ cert, key }, (_req, res) => {
      res.writeHead(426, { 'Content-Type': 'text/plain', Upgrade: 'websocket' })
      res.end('Upgrade Required')
    })
    wss = new WebSocketServer({ server: httpServer, maxPayload })
  } else {
    httpServer = http.createServer((_req, res) => {
      res.writeHead(426, { 'Content-Type': 'text/plain', Upgrade: 'websocket' })
      res.end('Upgrade Required')
    })
    wss = new WebSocketServer({ server: httpServer, maxPayload })
  }

  wss.on('connection', (socket) => {
    if (clients >= maxClients) {
      log('warn', 'client cap reached, rejecting', { cap: maxClients })
      socket.close(1013) // Try Again Later
      return
    }
    clients++
    // Keep idle TCP flows alive through strict corporate/clinic firewalls.
    const keepalive = setInterval(() => {
      if (socket.readyState === socket.OPEN) socket.ping()
    }, pingMs)
    if (keepalive.unref) keepalive.unref()

    socket.on('close', () => {
      clearInterval(keepalive)
      clients--
    })
    socket.on('error', () => {}) // closed right after; error text can carry peer details

    const relayOpts = handshakeTimeout !== undefined ? { handshakeTimeout } : undefined
    relay(dht, new Stream(false, socket), relayOpts)
  })

  await new Promise((resolve, reject) => {
    httpServer.once('listening', resolve)
    httpServer.once('error', reject)
    httpServer.listen(port, host)
  })

  const boundPort = httpServer.address().port
  const stats = setInterval(() => {
    log('info', 'Gateway stats', { clients, max_clients: maxClients })
  }, statsMs)
  if (stats.unref) stats.unref()

  log('info', 'listening', { port: boundPort })

  return {
    port: boundPort,
    get clients () { return clients },
    async close () {
      clearInterval(stats)
      for (const socket of wss.clients) socket.terminate()
      await new Promise((resolve) => wss.close(resolve))
      await new Promise((resolve) => httpServer.close(resolve))
    }
  }
}

module.exports = {
  MAX_PAYLOAD,
  startGateway
}
