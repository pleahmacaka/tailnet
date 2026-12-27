# Build it from the root of the repository, which holds the packages it needs:
#   docker build -f apps/panescale/Dockerfile -t panescale .
#
# Nobody reaches a container over loopback, and that is all PaneScale serves
# without a way to sign in. So a password or OIDC_ISSUER is not optional here:
#   docker run -p 4270:4270 -e PANESCALE_PASSWORD=... -e ORIGIN=http://localhost:4270 \
#     -e HEADSCALE_URL=... -e HEADSCALE_API_KEY=... panescale

FROM oven/bun:1.4.5-slim AS build
WORKDIR /src

COPY . .
RUN --mount=type=cache,target=/root/.bun/install/cache \
  bun install --frozen-lockfile --filter panescale
RUN bun run --filter panescale build

FROM oven/bun:1.4.5-slim
WORKDIR /app

# everything PaneScale needs is bundled into this one directory
COPY --from=build /src/apps/panescale/build .

# only the uptime history is written, and a volume here keeps it
RUN install -d -o bun -g bun -m 700 /data
ENV PANESCALE_DATA_DIR=/data

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4270
EXPOSE 4270
USER bun

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["bun", "-e", "const { ok } = await fetch(`http://127.0.0.1:${process.env.PORT}/login`); process.exit(ok ? 0 : 1)"]

CMD ["bun", "index.js"]
