ARG BASE_IMAGE_NAME
ARG FULL_IMAGE_NAME
ARG TAG

FROM ${BASE_IMAGE_NAME}:${TAG} AS base
FROM ${FULL_IMAGE_NAME}:${TAG} AS full

FROM full AS pruned-repo
WORKDIR /app
RUN turbo prune @app/backend

FROM full AS build
RUN rm -rf /app
COPY --from=pruned-repo /app/out /app
WORKDIR /app
RUN pnpm install --frozen-lockfile --offline
RUN pnpm run build

FROM base AS runtime
WORKDIR /app
COPY --from=build /app/apps/backend/dist ./dist
# Prisma looks for its query engine in the folder of the bundle.
COPY --from=build /app/packages/db/prisma/generated/libquery_engine-* ./dist/
COPY --from=build /app/apps/backend/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
EXPOSE 3000
CMD ["node", "dist/index.js"]

