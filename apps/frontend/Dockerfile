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
# Vite puts the backend address in the bundle. The build stops if the value
# is empty. One image is for one backend address.
ARG VITE_BACKEND_BASE_URL
ENV VITE_BACKEND_BASE_URL=${VITE_BACKEND_BASE_URL}
RUN pnpm run build

FROM nginx:alpine
COPY --from=build /app/apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
