FROM node:22-alpine AS base
RUN corepack enable

WORKDIR /app
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/database/package.json packages/database/
COPY services/vocabulary-service/package.json services/vocabulary-service/

RUN pnpm install --filter @studye/vocabulary-service...

COPY packages/contracts packages/contracts
COPY packages/database packages/database
COPY services/vocabulary-service services/vocabulary-service

RUN pnpm --filter @studye/contracts build && \
    pnpm --filter @studye/database build && \
    pnpm --filter @studye/vocabulary-service build

EXPOSE 4001
CMD ["pnpm", "--filter", "@studye/vocabulary-service", "start"]
