FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1 AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN bun run build

FROM oven/bun:1 AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1
RUN groupadd --system --gid 1001 antonieta && useradd --system --uid 1001 --gid antonieta antonieta
COPY --from=build --chown=antonieta:antonieta /app/public ./public
COPY --from=build --chown=antonieta:antonieta /app/.next/standalone ./
COPY --from=build --chown=antonieta:antonieta /app/.next/static ./.next/static
USER antonieta
EXPOSE 3000
CMD ["bun", "server.js"]
