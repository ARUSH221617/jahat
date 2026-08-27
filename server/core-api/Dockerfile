FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate

FROM base AS builder
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages ./packages
COPY server/core-api ./server/core-api
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @jahat/core-api db:generate
RUN pnpm --filter @jahat/core-api build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/server/core-api/package.json ./server/core-api/
COPY --from=builder /app/server/core-api/dist ./server/core-api/dist
COPY --from=builder /app/server/core-api/prisma ./server/core-api/prisma
RUN pnpm install --prod --frozen-lockfile

EXPOSE 4000
CMD ["node", "server/core-api/dist/main.js"]
