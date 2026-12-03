# Multi-stage production build using pinned Node 24 Alpine image (never :latest)
FROM node:24.16.0-alpine3.21 AS builder

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.server.json vite.config.ts index.html ./
COPY public ./public
COPY src ./src
COPY server ./server
RUN npm run build

FROM node:24.16.0-alpine3.21 AS runner

ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server
COPY --from=builder /app/public ./public
COPY scripts/bootstrap-admin.ts ./scripts/bootstrap-admin.ts

RUN mkdir -p /app/storage/uploads && chown -R node:node /app/storage && chmod -R 700 /app/storage

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["node", "dist-server/index.js"]
