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
npx github:PearPie-AI/dht-relay --port 443 --cert fullchain.pem --key privkey.pem
```

- The relay needs outbound UDP and a TCP port its clients can reach. Port 443 passes most firewalls.
- Clients on locked-down networks and browsers need `wss://`. Pass `--cert` and `--key`, or run the relay behind a reverse proxy that ends TLS and add `--behind-proxy`.
- A stream that does not send the relay handshake within 10 seconds is closed, and so is a client that stops answering pings. Limit connections per address at your proxy or firewall.

When you embed `relay()` in your own server, `relay(dht, stream, { handshakeTimeout })` sets the first limit in milliseconds.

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
