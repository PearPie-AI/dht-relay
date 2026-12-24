# dht-relay

Reach the Hyperswarm DHT over a WebSocket or TCP stream, for devices that cannot use UDP: networks that block it (many offices and hospitals) and browsers.

A relay runs an ordinary [`hyperdht`](https://github.com/holepunchto/hyperdht) node and does the UDP on behalf of the clients connected to it. A client gets the same API as `hyperdht`, so it works with Hyperswarm and everything built on it.

## Credit

This is a maintained fork of [`@hyperswarm/dht-relay`](https://github.com/holepunchto/hyperswarm-dht-relay) by Kasper Isager Dalsgarð and the Holepunch team. The design, the protocol and nearly all of the code are theirs. Their repository was archived in October 2026; this fork keeps the package working with current `hyperdht` and `hyperswarm` releases.

It also collects fixes that others wrote for the original: tigthor, lukastanisic99 (peer3to), trulynotafan and Alexander Praetorius (serapath), and Daniel de Souza Neris (ciranda-dev). Their commits are kept under their names.

## Install

```sh
npm install github:PearPie-AI/dht-relay
```

## Use

On the device that cannot use UDP:

```js
import DHT from '@pearpie/dht-relay'
import Stream from '@pearpie/dht-relay/ws'
import Hyperswarm from 'hyperswarm'

const socket = new WebSocket('wss://relay.example.com')
const dht = new DHT(new Stream(true, socket), { keyPair, custodial: false })
const swarm = new Hyperswarm({ dht, keyPair })
```

On the relay:

```js
import DHT from 'hyperdht'
import { WebSocketServer } from 'ws'
import { relay } from '@pearpie/dht-relay'
import Stream from '@pearpie/dht-relay/ws'

const dht = new DHT()
const server = new WebSocketServer({ port: 8080 })

server.on('connection', (socket) => relay(dht, new Stream(false, socket)))
```

`@pearpie/dht-relay/tcp` does the same over a TCP socket.

### Keep your key on the device

Pass `custodial: false`. The default, as in the original, sends the client's secret key to the relay, which then acts for it.

With `custodial: false` the key never leaves the device. Handshakes and announces are signed locally and connections stay encrypted end to end. The relay sees which keys connect to each other, and nothing of what they send.

## Run your own relay

```sh
npx github:PearPie-AI/dht-relay --port 443 --host 0.0.0.0 --dht-port 49739 --cert fullchain.pem --key privkey.pem
```

Or with Docker (e.g. behind Caddy/nginx terminating TLS on `127.0.0.1:8080`):

```sh
docker build -t pearpie-dht-relay .
docker run -d --name dht-relay --restart unless-stopped \
  --network host \
  -e GATEWAY_PORT=8080 -e DHT_PORT=49739 -e MAX_CLIENTS=200 \
  pearpie-dht-relay
```

Flags (also configurable via environment variables):

| Flag | Env | Default | Purpose |
|---|---|---|---|
| `--port <n>` | `GATEWAY_PORT` | `49443` | WebSocket listen port |
| `--host <addr>` | `GATEWAY_HOST` | `127.0.0.1` | WebSocket bind address |
| `--dht-port <n>` | `DHT_PORT` | random | Fixed UDP port for the relay's DHT node |
| `--max-clients <n>` | `MAX_CLIENTS` | `200` | Client cap; excess connections close with `1013` |
| `--max-payload <bytes>` | `MAX_PAYLOAD` | `16842752` (16 MiB + 64 KiB) | Max WS frame size; larger messages close with `1009` |
| `--cert <path>` / `--key <path>` | `TLS_CERT` / `TLS_KEY` | — | Optional TLS cert/key (omit behind a reverse proxy) |

- The relay needs outbound UDP and a TCP port its clients can reach. Port 443 passes most firewalls.
- Logs are structured JSON lines on stdout (`listening`, `Gateway stats`, `client cap reached, rejecting`) and **never log client IP addresses or ports**.
- WebSocket pings run every 30 seconds to keep idle flows alive through strict firewalls; a stream that does not send the relay handshake within 10 seconds is closed, and so is a client that stops answering pings.
- Non-WebSocket HTTP requests receive `426 Upgrade Required`.

When you embed `relay()` in your own server, `relay(dht, stream, { handshakeTimeout })` sets the handshake limit in milliseconds, or import `startGateway` from `@pearpie/dht-relay/gateway`.

## Changes since 0.4.3

- Announcing works with `custodial: false`, so a relayed device can be found by key and by topic.
- Works with `hyperdht` 6.36 and later, which returns peers in announce replies.
- Works with `hyperswarm` 4.11 and later.
- `announce().finished()` and `lookup().finished()` resolve.
- A dropped inbound connection or a late handshake message no longer crashes the relay or the client.
- Idle and unresponsive clients are closed.

The wire protocol is unchanged, so 0.4.3 clients and relays interoperate with this version. It is described in [PROTOCOL.md](PROTOCOL.md).

## License

ISC
