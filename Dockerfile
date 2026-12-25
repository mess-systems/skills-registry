# Minimal container for mess-skills serve (MCP Skills Extension, SEP-2640).
# Build from the repository root:
#   docker build -t mess-skills:local .
FROM oven/bun:1.4.4-slim

LABEL org.opencontainers.image.source="https://github.com/mess-systems/skills-registry"

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY bin ./bin
COPY src ./src

USER bun
EXPOSE 8787

ENTRYPOINT ["bun", "bin/mess-skills.ts"]
CMD ["serve", "--host", "0.0.0.0", "--port", "8787"]
