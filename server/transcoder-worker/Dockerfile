FROM node:22-alpine AS base
WORKDIR /app
RUN apk add --no-cache ffmpeg
RUN corepack enable && corepack prepare pnpm@latest --activate

FROM base AS builder
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages ./packages
COPY server/core-api/prisma ./server/core-api/prisma
COPY server/transcoder-worker ./server/transcoder-worker
RUN pnpm install --frozen-lockfile
RUN cd server/core-api && pnpm prisma generate
RUN pnpm --filter @jahat/transcoder-worker build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/server/transcoder-worker/package.json ./server/transcoder-worker/
COPY --from=builder /app/server/transcoder-worker/dist ./server/transcoder-worker/dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server/core-api/prisma ./server/core-api/prisma

CMD ["node", "server/transcoder-worker/dist/index.js"]
