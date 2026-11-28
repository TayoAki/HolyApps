# Offload server: Node 22 + ffmpeg + Inter and a CJK font for PDFs, running as the unprivileged "node" user.
# Railway: attach a volume at /data (SQLite + files live there) and set the env vars in README.md.

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
# ffmpeg normalises voice notes; tini forwards signals and reaps ffmpeg child processes.
# fonts-inter and fonts-wqy-zenhei are what the PDF renderer embeds (English and Chinese).
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg tini ca-certificates fonts-inter fonts-wqy-zenhei \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PORT=8801 \
    DATA_DIR=/data \
    TMP_DIR=/tmp
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]
USER node
EXPOSE 8801
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/index.js"]
