# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.28.0 --activate

FROM base AS deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY front/package.json ./front/package.json

RUN pnpm install --frozen-lockfile --filter front... --ignore-scripts

FROM deps AS build
ENV TRADING_ECS=1

COPY front ./front
# OpenNext는 Node.js 프록시를 지원하지 않아 ECS 빌드에서만 등록한다.
COPY front/ecs/proxy.ts ./front/src/proxy.ts

RUN --mount=type=secret,id=front_env,target=/app/front/.env.production,required=true \
    pnpm --dir front exec next build

FROM node:24-bookworm-slim AS runner

ENV NODE_ENV=production
ENV TRADING_ECS=1
ENV HOSTNAME=0.0.0.0
ENV PORT=8080

WORKDIR /app/front

COPY --from=build --chown=node:node --exclude=**/.env.production /app/front/.next/standalone ./
COPY --from=build --chown=node:node /app/front/.next/static ./front/.next/static
COPY --from=build --chown=node:node /app/front/public ./front/public

USER node

EXPOSE 8080

CMD ["node", "front/server.js"]
