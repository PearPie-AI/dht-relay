import test from 'brittle'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import createTestnet from 'hyperdht/testnet.js'
import WebSocket from 'ws'

import RelayedDHT from '../index.js'
import Stream from '../ws.js'
import { MAX_PAYLOAD, startGateway } from '../lib/gateway.js'

const open = (port) => new Promise((resolve, reject) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`)
  ws.once('open', () => resolve(ws))
  ws.once('error', reject)
})

const closed = (ws) => new Promise((resolve) => ws.once('close', (code) => resolve(code)))

async function helloServer (t) {
  const testnet = await createTestnet(3)
  t.teardown(() => testnet.destroy())
  const server = testnet.nodes[2].createServer((socket) => {
    socket.on('error', () => {})
    socket.end('hello')
  })
  await server.listen()
  return { testnet, server }
}

async function roundTrip (t, gatewayPort, serverKey) {
  const ws = new WebSocket(`ws://127.0.0.1:${gatewayPort}`)
  const client = new RelayedDHT(new Stream(true, ws))
  t.teardown(() => client.destroy())
  const socket = client.connect(serverKey)
  const data = await new Promise((resolve, reject) => {
    socket.once('data', resolve)
    socket.once('error', reject)
  })
  socket.on('error', () => {})
  socket.destroy()
  return data.toString()
}

test('gateway rejects past the cap and never logs a client address or port', async (t) => {
  const testnet = await createTestnet(3)
  t.teardown(() => testnet.destroy())
  const lines = []
  const log = (level, msg, fields) => lines.push(JSON.stringify({ t: new Date().toISOString(), level, msg, ...fields }))

  const gateway = await startGateway({ dht: testnet.nodes[0], port: 0, maxClients: 1, statsMs: 50, log })
  t.teardown(() => gateway.close())

  const first = await open(gateway.port)
  const second = await open(gateway.port)
  t.is(await closed(second), 1013)
  await new Promise((resolve) => setTimeout(resolve, 120))

  const entries = lines.map((l) => JSON.parse(l))
  const listening = entries.find((e) => e.msg === 'listening')
  t.is(listening.level, 'info')
  t.is(listening.port, gateway.port)
  t.ok(entries.some((e) => e.msg === 'client cap reached, rejecting' && e.cap === 1))
  const stats = entries.find((e) => e.msg === 'Gateway stats')
  t.alike([stats.clients, stats.max_clients], [1, 1])

  const clientPorts = [first, second].map((ws) => String(ws._socket?.localPort ?? '')).filter(Boolean)
  for (const line of lines) {
    t.absent(line.includes('127.0.0.1'), 'no IPv4 in log')
    t.absent(line.includes('remote'), 'no remote field in log')
    for (const p of clientPorts) t.absent(line.includes(p), 'no client port in log')
  }
  first.close()
})

test('gateway CLI logs only JSON lines without addresses', async (t) => {
  const binPath = fileURLToPath(new URL('../bin.js', import.meta.url))
  const child = spawn(process.execPath, [binPath], {
    env: { ...process.env, GATEWAY_PORT: '0', DHT_PORT: '0', MAX_CLIENTS: '0' }
  })
  let out = ''
  child.stdout.on('data', (d) => { out += d })

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no listening line: ${out}`)), 10_000)
    child.stdout.on('data', () => {
      if (out.includes('"listening"')) {
        clearTimeout(timer)
        resolve()
      }
    })
  })

  const port = JSON.parse(out.split('\n').find((l) => l.includes('"listening"'))).port
  const ws = await open(port)
  t.is(await closed(ws), 1013)
  await new Promise((resolve) => setTimeout(resolve, 50))
  child.kill('SIGTERM')
  await new Promise((resolve) => child.once('exit', resolve))

  for (const line of out.trim().split('\n')) {
    const entry = JSON.parse(line)
    t.ok(['listening', 'client cap reached, rejecting'].includes(entry.msg))
    t.absent(line.includes('127.0.0.1'))
  }
})

test('gateway relays a client to a DHT peer', async (t) => {
  const { testnet, server } = await helloServer(t)
  const gateway = await startGateway({ dht: testnet.nodes[0], port: 0, log: () => {} })
  t.teardown(() => gateway.close())
  t.is(await roundTrip(t, gateway.port, server.publicKey), 'hello')
})

test('gateway closes an oversized message (1009) and keeps serving', async (t) => {
  const { testnet, server } = await helloServer(t)
  const gateway = await startGateway({ dht: testnet.nodes[0], port: 0, log: () => {} })
  t.teardown(() => gateway.close())

  const bystander = await open(gateway.port)
  const big = await open(gateway.port)
  big.on('error', () => {})
  big.send(Buffer.alloc(MAX_PAYLOAD + 1))
  t.is(await closed(big), 1009)
  await new Promise((resolve) => setTimeout(resolve, 50))
  t.is(gateway.clients, 1)
  t.is(bystander.readyState, WebSocket.OPEN)
  t.is(await roundTrip(t, gateway.port, server.publicKey), 'hello')
  bystander.close()
})
