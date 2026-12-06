import test from 'brittle'
import DHT from 'hyperdht'
import createTestnet from 'hyperdht/testnet.js'
import { WebSocketServer, WebSocket } from 'ws'

import RelayedDHT, { relay } from '../index.js'
import Stream from '../ws.js'

test('a socket that never sends the handshake is closed at the deadline', async (t) => {
  const testnet = await createTestnet(3)
  const server = new WebSocketServer({ port: 0 })
  t.teardown(async () => {
    server.close()
    await testnet.destroy()
  })

  server.on('connection', (socket) => {
    relay(testnet.createNode(), new Stream(false, socket), { handshakeTimeout: 200 })
  })
  await new Promise((resolve) => server.once('listening', resolve))
  const url = `ws://localhost:${server.address().port}`

  const idle = new WebSocket(url)
  const opened = Date.now()
  await new Promise((resolve) => idle.once('close', resolve))
  t.ok(Date.now() - opened < 2000, 'the idle socket was closed')

  const socket = new WebSocket(url)
  const dht = new RelayedDHT(new Stream(true, socket), { keyPair: DHT.keyPair() })
  await dht.ready()
  await new Promise((resolve) => setTimeout(resolve, 500))
  t.is(socket.readyState, WebSocket.OPEN, 'a client that did the handshake stays connected')
  await dht.destroy()
})
