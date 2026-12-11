ARG BASE_IMAGE_NAME
ARG FULL_IMAGE_NAME
ARG TAG

FROM ${BASE_IMAGE_NAME}:${TAG} AS base
FROM ${FULL_IMAGE_NAME}:${TAG} AS full

FROM full AS pruned-repo
WORKDIR /app
RUN turbo prune @app/frontend

FROM full AS build
RUN rm -rf /app
COPY --from=pruned-repo /app/out /app
WORKDIR /app
RUN pnpm install --frozen-lockfile --offline
RUN pnpm run build

FROM nginx:alpine
COPY --from=build /app/apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
COPY --from=build --chmod=755 /app/apps/frontend/docker-entrypoint.d/ /docker-entrypoint.d/
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
