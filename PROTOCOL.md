# Protocol

A reference implementation of the relay protocol can be found in the [`lib/protocol.js`](lib/protocol.js) module. The protocol is versioned and built on top of <https://github.com/mafintosh/protomux>. It is unchanged from `@hyperswarm/dht-relay` 0.4.3, so the two interoperate.

## Messages

All types are specified as their corresponding [compact-encoding](https://github.com/compact-encoding) codec.

### `handshake` (`0`)

1.  `uint8` Flags
    - `custodial`: `1`
2.  `fixed(32)` The public key of the peer
3.  (if `custodial` is set) `fixed(64)` The secret key

### `ping` (`1`)

_Empty_

### `pong` (`2`)

_Empty_

### `connect` (`3`)

1.  `uint8` Flags
    - `custodial`: `1`
2.  `uint32` The alias of the stream
3.  `fixed(32)` The public key of the peer
4.  (if `custodial` is set) `fixed(64)` The secret key
5.  `fixed(32)` The public key of the remote peer

### `connection` (`4`)

1.  `uint8` Flags
    - `custodial`: `1`
2.  `uint32` The alias of the stream
3.  `uint32` The alias of the server
4.  `fixed(32)` The public key of the remote peer
5.  (if `custodial` is set) `fixed(64)` The Noise handshake hash
6.  (if `custodial` is not set) `uint32` The ID of the Noise handshake session

### `connected` (`5`)

1.  `uint32` The alias of the stream
2.  `uint32` The remote alias of the stream

### `incoming` (`6`)

1.  `uint32` The ID of the request
2.  `uint32` The alias of the server
3.  `fixed(32)` The public key of the remote peer
4.  `buffer` The Noise handshake payload

### `deny` (`7`)

1.  `uint32` The ID of the request

### `accept` (`8`)

1.  `uint32` The ID of the request

### `destroy` (`9`)

1.  `uint8` Flags
    - `paired`: `1`
    - `error`: `2`
2.  (if `paired` is set) `uint32` The alias of the stream
2.  (if `paired` is not set) `uint32` The remote alias of the stream
3.  (if `error` is set) `string` The reason the stream was destroyed

### `listen` (`10`)

1.  `uint8` Flags
    - `custodial`: `1`
2.  `uint32` The alias of the server
3.  `fixed(32)` The public key of the server
4.  (if `custodial` is set) `fixed(64)` The secret key

### `listening` (`11`)

1.  `uint32` The alias of the server
2.  `uint32` The remote alias of the server
3.  [`ipv4Address`][ipv4address] The address of the server

### `close` (`12`)

1.  `uint32` The alias of the server

### `closed` (`13`)

1.  `uint32` The alias of the server

### `open` (`14`)

1.  `uint8` Flags
    - `custodial`: `1`
2.  `uint32` The alias of the stream
3.  `uint32` The alias of the server
4.  (if `custodial` is set) `fixed(64)` The Noise handshake hash
5.  (if `custodial` is not set) `uint32` The ID of the Noise handshake session

### `end` (`15`)

1.  `uint32` The alias of the stream

### `data` (`16`)

1.  `uint32` The alias of the stream
2.  `array(buffer)` The data sent

### `result` (`17`)

1.  `uint32` The query ID
2.  `buffer` The query specific data

For `lookup`, `announce` and `unannounce` the data starts with the `fixed(32)` round trip token of the node that replied. A reply to an announce has no token; it is sent as 32 zero bytes.

### `finished` (`18`)

1.  `uint32` The query ID

### `lookup` (`19`)

1.  `uint32` The query ID
2.  `fixed(32)` The topic to look up

### `announce` (`20`)

1.  `uint8` Flags
    - `custodial`: `1`
2.  `uint32` The query ID
3.  `fixed(32)` The topic to announce
4.  `fixed(32)` The public key to announce on
5.  (if `custodial` is set) `fixed(64)` The secret key

### `unannounce` (`21`)

1.  `uint8` Flags
    - `custodial`: `1`
2.  `uint32` The query ID
3.  `fixed(32)` The topic to unannounce
4.  `fixed(32)` The public key that was announced on
5.  (if `custodial` is set) `fixed(64)` The secret key

### `signAnnounce` (`22`)

1.  `uint32` The ID of the request
2.  `uint32` The alias of the signee
3.  `fixed(32)` The roundtrip token of the peer
4.  `buffer` The ID of the peer
5.  `array(`[`ipv4Address`][ipv4address]`)` The addresses that may relay messages

### `signUnannounce` (`23`)

1.  `uint32` The ID of the request
2.  `uint32` The alias of the signee
3.  `fixed(32)` The roundtrip token of the peer
4.  `buffer` The ID of the peer
5.  `array(`[`ipv4Address`][ipv4address]`)` The addresses that may relay messages

### `signature` (`24`)

1.  `uint32` The ID of the request
2.  `buffer` The signature

### `noiseSend` (`25`)

1.  `uint8` Flags
    - `isInitiator`: `1`
2.  `uint32` The ID of the handshake session
3.  (if `isInitiator` is set) The alias of the remote stream
4.  `buffer` The Noise handshake payload

### `noiseReceive` (`26`)

1.  `uint8` Flags
    - `isInitiator`: `1`
2.  `uint32` The ID of the handshake session
3.  (if `isInitiator` is not set) The alias of the server
4.  `buffer` The Noise handshake payload

### `noiseReply` (`27`)

1.  `uint8` Flags
    - `isInitiator`: `1`
    - `complete`: `2`
2.  `uint32` The ID of the handshake session
3.  `buffer` The Noise handshake payload
4.  (if `isInitiator` and `complete` are not set) `fixed(32)` The public key of the remote peer
5.  (if `complete` is set) `fixed(32)` The ID of the remote stream
6.  (if `complete` is set) `fixed(32)` The holepunch secret

[ipv4address]: https://github.com/compact-encoding/compact-encoding-net#ipv4address
