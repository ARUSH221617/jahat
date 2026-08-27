FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate

FROM base AS builder
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages ./packages
COPY server/ai-service ./server/ai-service
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @jahat/ai-service build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/server/ai-service/package.json ./server/ai-service/
COPY --from=builder /app/server/ai-service/dist ./server/ai-service/dist
RUN pnpm install --prod --frozen-lockfile

EXPOSE 5000
CMD ["node", "server/ai-service/dist/main.js"]
