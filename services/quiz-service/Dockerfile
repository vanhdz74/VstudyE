FROM node:22-alpine AS base
RUN corepack enable

WORKDIR /app
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/database/package.json packages/database/
COPY services/quiz-service/package.json services/quiz-service/

RUN pnpm install --filter @studye/quiz-service...

COPY packages/contracts packages/contracts
COPY packages/database packages/database
COPY services/quiz-service services/quiz-service

RUN pnpm --filter @studye/contracts build && \
    pnpm --filter @studye/database build && \
    pnpm --filter @studye/quiz-service build

EXPOSE 4002
CMD ["pnpm", "--filter", "@studye/quiz-service", "start"]
