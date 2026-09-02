FROM node:22-alpine AS base
WORKDIR /app
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories && \
    apk add --no-cache openssl libc6-compat
RUN npm config set registry https://registry.npmmirror.com && \
    npm install -g pnpm@9.15.4 && \
    pnpm config set registry https://registry.npmmirror.com

FROM base AS builder
COPY package.json pnpm-workspace.yaml turbo.json ./
COPY packages ./packages
COPY server/core-api ./server/core-api
COPY apps/web ./apps/web
RUN pnpm install --no-lockfile
ENV DATABASE_URL="postgresql://postgres:postgres_password@localhost:5432/jahat?schema=public"
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @jahat/core-api exec prisma generate
RUN pnpm --filter @jahat/web build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static

EXPOSE 3000
CMD ["node", "apps/web/server.js"]
