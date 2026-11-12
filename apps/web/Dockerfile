FROM node:22-alpine AS base
WORKDIR /app
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories && \
    apk add --no-cache openssl libc6-compat
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm config set registry https://registry.npmmirror.com && \
    npm install -g pnpm@10.5.2 && \
    pnpm config set registry https://registry.npmmirror.com && \
    pnpm config set store-dir /pnpm/store && \
    pnpm config set fetch-retries 5

FROM base AS builder
WORKDIR /app

# 1. Copy workspace manifests first to leverage Docker layer cache
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json* ./
COPY packages/config/package.json ./packages/config/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/api-contracts/package.json ./packages/api-contracts/
COPY apps/web/package.json ./apps/web/
COPY apps/jahat_app/package.json* ./apps/jahat_app/
COPY server/core-api/package.json ./server/core-api/
COPY server/ai-service/package.json ./server/ai-service/
COPY server/transcoder-worker/package.json ./server/transcoder-worker/
COPY server/core-api/prisma ./server/core-api/prisma

# 2. Install dependencies for web and core-api (for prisma) with BuildKit cache mount for pnpm store
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm --filter @jahat/web... --filter @jahat/core-api... install --frozen-lockfile

# 3. Generate Prisma client (cached with BuildKit cache mount unless schema changes)
ENV PRISMA_ENGINES_CACHE_DIR="/prisma/cache"
COPY server/core-api/prisma ./server/core-api/prisma
RUN --mount=type=cache,id=prisma,target=/prisma/cache \
    for i in 1 2 3 4 5; do pnpm --filter @jahat/core-api exec prisma generate && break || (echo "Retrying prisma generate ($i/5)..." && sleep 3); done

# 4. Copy source code (only this layer and below rebuilds when source code changes)
COPY packages ./packages
COPY server/core-api ./server/core-api
COPY apps/web ./apps/web

# 5. Build Next.js with Next.js build cache mount
ENV DATABASE_URL="postgresql://postgres.ewhwxiuuqyuqdizvlqit:nSsDHKTxc2S2w6bo@aws-0-eu-central-1.pooler.supabase.com:6543/postgres"
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=3584"
RUN --mount=type=cache,id=next-web,target=/app/apps/web/.next/cache \
    pnpm --filter @jahat/web build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static

EXPOSE 3000
CMD ["node", "apps/web/server.js"]
