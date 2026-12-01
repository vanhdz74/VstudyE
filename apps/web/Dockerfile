FROM node:22-alpine AS base
RUN corepack enable

WORKDIR /app
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/web/package.json apps/web/

RUN pnpm install --filter @studye/web...

COPY packages/contracts packages/contracts
COPY apps/web apps/web

RUN pnpm --filter @studye/contracts build && pnpm --filter @studye/web build

EXPOSE 3001
CMD ["pnpm", "--filter", "@studye/web", "start"]
