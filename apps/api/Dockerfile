# ── Meridian API — imagen multi-stage ──────────────────────────
FROM node:20-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @meridian/api...

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY package.json pnpm-workspace.yaml ./
COPY apps/api ./apps/api
WORKDIR /app/apps/api
RUN pnpm prisma generate && pnpm build && pnpm prune --prod

FROM node:20-alpine AS runtime
ENV NODE_ENV=production
RUN addgroup -S meridian && adduser -S meridian -G meridian
WORKDIR /app
COPY --from=build --chown=meridian:meridian /app/node_modules ./node_modules
COPY --from=build --chown=meridian:meridian /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build --chown=meridian:meridian /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=meridian:meridian /app/apps/api/prisma ./apps/api/prisma
COPY --from=build --chown=meridian:meridian /app/apps/api/package.json ./apps/api/
USER meridian
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["node", "dist/main.js"]
