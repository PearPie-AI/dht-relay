const { Protocol } = require('./lib/protocol')
const { Node } = require('./lib/node')
const { NodeProxy } = require('./lib/node-proxy')

module.exports = Node

// How long a stream may stay open without the relay handshake.
const HANDSHAKE_TIMEOUT = 10 * 1e3

module.exports.relay = function relay (dht, stream, opts = {}) {
  const protocol = new Protocol(stream)
  const handshakeTimeout = opts.handshakeTimeout || HANDSHAKE_TIMEOUT

  return new Promise((resolve) => {
    // A stream that never sends the handshake would hold its place for as long
    // as the transport stays up.
    const deadline = setTimeout(() => protocol._stream.destroy(), handshakeTimeout)

    protocol._stream.once('close', () => clearTimeout(deadline))

    const onHandshake = (message) => {
      clearTimeout(deadline)

      const node = new NodeProxy(dht, protocol, {
        publicKey: message.publicKey,
        secretKey: message.secretKey
      })

      resolve(node)
    }

    // alive() arms the failsafe from the start, so a peer that never answers a
    // ping is dropped too, not only one that stops answering.
    protocol
      .once('handshake', onHandshake)
      .heartbeat()
      .alive()
  })
}
