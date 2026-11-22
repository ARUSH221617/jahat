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
ENV PRISMA_ENGINES_MIRROR="https://registry.npmmirror.com/-/binary/prisma"

FROM base AS dependencies
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json* ./
COPY packages/config/package.json ./packages/config/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/api-contracts/package.json ./packages/api-contracts/
COPY apps/web/package.json ./apps/web/
COPY apps/jahat_app/package.json* ./apps/jahat_app/
COPY server/core-api/package.json ./server/core-api/
COPY server/ai-service/package.json ./server/ai-service/
COPY server/transcoder-worker/package.json ./server/transcoder-worker/

# apps/web's postinstall runs `prisma generate` against ../../server/core-api/prisma/schema.prisma,
# so the schema must be present before pnpm install triggers lifecycle scripts.
COPY server/core-api/prisma ./server/core-api/prisma

RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/apps ./apps
COPY --from=dependencies /app/server ./server
COPY --from=dependencies /app/packages ./packages
COPY --from=dependencies /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./

ENV PRISMA_ENGINES_CACHE_DIR="/prisma/cache"
RUN --mount=type=cache,id=prisma,target=/prisma/cache \
    for i in 1 2 3 4 5; do pnpm --filter @jahat/core-api exec prisma generate && break || (echo "Retrying prisma generate ($i/5)..." && sleep 3); done

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=4096"
RUN --mount=type=cache,id=next-web,target=/app/apps/web/.next/cache \
    pnpm --filter @jahat/web build

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static

EXPOSE 3000
CMD ["node", "apps/web/server.js"]
