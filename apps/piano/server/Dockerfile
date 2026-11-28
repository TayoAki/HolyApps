# Keyleaf server: Node 22, ffmpeg (ffmpeg-static) and Basic Pitch on TensorFlow.js.
# Runs as the unprivileged "node" user. Mount a volume at /data for SQLite and song files.

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Installs ffmpeg-static's binary and tfjs-node's libtensorflow (optional; wasm is the fallback).
RUN npm ci --no-audit --no-fund
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends tini ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /data && chown node:node /data
ENV NODE_ENV=production \
    PORT=8803 \
    DATA_DIR=/data \
    TMP_DIR=/tmp
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 8803
VOLUME ["/data"]
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/index.js"]
