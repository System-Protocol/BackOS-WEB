# ==============================================================================
# FRONTEND DOCKERFILE - multi-stage build
# ==============================================================================
# Produces a minimal production image via Next.js's `output: "standalone"` (see
# next.config.js) - the final stage ships only the trimmed standalone server bundle plus static
# assets, not the full dev node_modules tree.
#
# ASSUMPTION FLAGGED: this uses pnpm, matching the backend (back-os-api) - if this frontend
# actually uses npm or yarn instead, swap every `pnpm ...` line below for the npm/yarn
# equivalent (`npm ci` / `yarn install --frozen-lockfile`, `npm run build` / `yarn build`) and
# adjust which lockfile gets copied in the "deps" stage.
# ==============================================================================

# ---- deps: install dependencies (cached separately from source changes) ----
FROM node:20-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# ---- builder: compile the Next.js production build ----
FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Next.js does not require a public/ directory; make sure it exists so the runtime stage can always copy it.
RUN mkdir -p public
# Populated at build time by docker-compose (see docker-compose.local.yml) - baked into the
# client bundle, since NEXT_PUBLIC_* vars are inlined at build time, not read at runtime.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
RUN pnpm build

# ---- runtime: minimal final image ----
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Non-root user - matches the backend's runtime image convention.
RUN addgroup -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
