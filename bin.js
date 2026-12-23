#!/usr/bin/env node

const fs = require('fs')
const DHT = require('hyperdht')
const goodbye = require('graceful-goodbye')

const { MAX_PAYLOAD, startGateway } = require('./lib/gateway.js')

const port = intArg('port', 'GATEWAY_PORT', 49443)
const host = strArg('host', 'GATEWAY_HOST', '127.0.0.1')
const dhtPort = optIntArg('dht-port', 'DHT_PORT')
const maxClients = intArg('max-clients', 'MAX_CLIENTS', 200)
const maxPayload = intArg('max-payload', 'MAX_PAYLOAD', MAX_PAYLOAD)
const certPath = strArg('cert', 'TLS_CERT', null)
const keyPath = strArg('key', 'TLS_KEY', null)

if ((certPath && !keyPath) || (!certPath && keyPath)) {
  throw new Error('Requires both --cert and --key')
}

const cert = certPath ? fs.readFileSync(certPath) : null
const key = keyPath ? fs.readFileSync(keyPath) : null

const dht = new DHT(dhtPort !== undefined ? { port: dhtPort } : {})

startGateway({ dht, port, host, maxClients, maxPayload, cert, key }).then((gateway) => {
  goodbye(async () => {
    await gateway.close()
    await dht.destroy()
  })
}, (err) => {
  console.error(err.message)
  process.exit(1)
})

function strArg (name, envName, fallback) {
  const i = process.argv.indexOf('--' + name)
  if (i > -1 && i < process.argv.length - 1) return process.argv[i + 1]
  const raw = process.env[envName]
  if (raw !== undefined && raw !== '') return raw
  return fallback
}

function intArg (name, envName, fallback) {
  const raw = strArg(name, envName, null)
  if (raw === null) return fallback
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Invalid whole number for --${name} / ${envName}: ${raw}`)
  }
  return Number(raw)
}

function optIntArg (name, envName) {
  const raw = strArg(name, envName, null)
  if (raw === null) return undefined
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Invalid whole number for --${name} / ${envName}: ${raw}`)
  }
  return Number(raw)
}
