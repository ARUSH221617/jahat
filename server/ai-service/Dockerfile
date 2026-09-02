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
COPY server/ai-service ./server/ai-service
RUN pnpm install --no-lockfile
RUN pnpm --filter @jahat/ai-service build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app ./

EXPOSE 5000
CMD ["node", "server/ai-service/dist/main.js"]
