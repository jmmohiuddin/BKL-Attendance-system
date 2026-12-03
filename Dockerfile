# syntax=docker/dockerfile:1.7
# BKL Attendance - one immutable application image (IMP-018, WP-I2; OPS-002, SEC-021, NFR-023).
# The API (Fastify, Node 22) serves /api/v1 and the built web app (station PWA + staff app).
#
#   docker build --build-arg APP_VERSION=1.4.0 --build-arg GIT_COMMIT=$(git rev-parse HEAD) -t bkl-attendance:1.4.0 .
#
# Stages: base (pnpm via corepack) -> deps (full install, cached) -> build (web + api) ->
# prod-deps (production dependencies of @bkl/api and its workspace packages only) -> runtime
# (non-root, no build tools, no pnpm store, read-only-root friendly).
ARG NODE_IMAGE=node:22-bookworm-slim

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /app

# ---- dependency manifests only (best layer caching) ------------------------------------------------
FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/domain/package.json packages/domain/package.json

# The pnpm store is a BuildKit cache mount shared by `deps` and `prod-deps`, which BuildKit builds in
# parallel: sharing=locked serialises them (a shared store used by two installs at once loses files),
# and the store is never deleted inside the mount (it is not part of any layer anyway).
FROM manifests AS deps
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile

# ---- build web assets and compile the API ------------------------------------------------------------
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/ packages/
COPY apps/ apps/
ARG APP_VERSION=0.0.0-dev
ENV APP_VERSION=${APP_VERSION}
RUN pnpm --filter @bkl/web build \
 && pnpm --filter @bkl/api build \
 && test -f apps/web/dist/index.html \
 && test -f apps/api/dist/server.js

# ---- production dependencies only --------------------------------------------------------------------
FROM manifests AS prod-deps
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --prod --filter "@bkl/api..."

# ---- runtime -----------------------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS runtime
ARG APP_VERSION=0.0.0-dev
ARG GIT_COMMIT=unknown
ARG BUILD_DATE=unknown
LABEL org.opencontainers.image.title="bkl-attendance" \
      org.opencontainers.image.description="BKL Student Attendance System (API + web)" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_COMMIT}" \
      org.opencontainers.image.created="${BUILD_DATE}" \
      org.opencontainers.image.licenses="UNLICENSED"
ENV NODE_ENV=production \
    APP_VERSION=${APP_VERSION} \
    GIT_COMMIT=${GIT_COMMIT} \
    HOST=0.0.0.0 \
    PORT=3000 \
    WEB_DIST_DIR=/app/apps/web/dist \
    NODE_OPTIONS=--enable-source-maps
WORKDIR /app

# Workspace layout is kept so @bkl/contracts and @bkl/domain resolve through their workspace links
# (they ship TypeScript sources run with Node 22 type stripping, which works outside node_modules).
COPY --from=prod-deps --chown=root:root /app/ /app/
COPY --chown=root:root packages/contracts/src packages/contracts/src
COPY --chown=root:root packages/domain/src packages/domain/src
COPY --chown=root:root apps/api/migrations apps/api/migrations
COPY --chown=root:root apps/api/data apps/api/data
COPY --from=build --chown=root:root /app/apps/api/dist apps/api/dist
COPY --from=build --chown=root:root /app/apps/web/dist apps/web/dist
# Ops tooling run inside the image: audit chain verification after restores (DOC-045 PR-04) and the
# synthetic check (WP-I3). They import the API sources, so the TypeScript sources ship too.
COPY --chown=root:root apps/api/src apps/api/src
COPY --chown=root:root scripts/ops/ scripts/ops/
COPY --chown=root:root infra/release/station-versions.json infra/release/station-versions.json

# Files are owned by root and read-only for the runtime user; the process needs no writable path
# except /tmp (mount a tmpfs when the root filesystem is read-only).
USER node
EXPOSE 3000
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "apps/api/dist/server.js"]
