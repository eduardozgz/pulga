FROM node:24-bookworm-slim AS base
ENV DO_NOT_TRACK=1
ARG PNPM_HOME
ENV PNPM_HOME=${PNPM_HOME:-/pnpm}
ENV PATH="$PNPM_HOME:$PATH"
# The Prisma query engine needs OpenSSL 3. Without it, Prisma looks for the
# engine of OpenSSL 1.1, which the image does not have.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
RUN corepack enable \
    && corepack prepare pnpm@10.18.2 --activate

FROM base AS pruner
RUN apt-get update -y && apt-get install -y jq && rm -rf /var/lib/apt/lists/*
RUN pnpm install -g turbo@2
WORKDIR /app
COPY . .
# Dynamically discover all workspace packages and prune dependencies for Docker
# This avoids hardcoding package names - when packages are added/removed, they're automatically detected
RUN SCOPES=$(find apps packages tooling -name "package.json" -not -path "*/node_modules/*" | \
    xargs -I {} jq -r '.name // empty' {} | \
    grep -v '^$' | grep -v '^null$' | \
    sed 's/^/--scope=/' | tr '\n' ' ') && \
    eval "turbo prune --docker $SCOPES"

FROM base AS deps
RUN apt-get update -y && apt-get install -y --no-install-recommends \
    make gcc g++ python3 git curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
# Copy Prisma schema files before install (needed for postinstall generate step)
COPY --from=pruner /app/out/full/packages/db/prisma ./packages/db/prisma
RUN pnpm install --frozen-lockfile --prefer-offline

FROM deps AS full
RUN pnpm install -g turbo@2
WORKDIR /app
COPY . .