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

# 2. Install dependencies for ai-service with BuildKit cache mount for pnpm store
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm --filter @jahat/ai-service... install --frozen-lockfile

# 3. Copy source code and build
COPY packages ./packages
COPY server/ai-service ./server/ai-service
RUN pnpm --filter @jahat/ai-service build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app ./

EXPOSE 5000
CMD ["node", "server/ai-service/dist/main.js"]
