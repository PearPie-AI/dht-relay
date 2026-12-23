FROM node:22-slim

# Some Holepunch native prebuilds link libatomic, which node:*-slim does not ship.
RUN apt-get update \
  && apt-get install -y --no-install-recommends libatomic1 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production

COPY package.json ./
RUN npm install --omit=dev
COPY index.js ws.js tcp.js bin.js LICENSE README.md ./
COPY lib ./lib

USER node

# Default: ws on 127.0.0.1:49443 (override via GATEWAY_PORT / --port and DHT_PORT / --dht-port).
CMD ["node", "bin.js"]
