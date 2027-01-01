# Lint, type check and tests run in scripts/check, not here.
FROM node:26.15.1-alpine3.25 AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY next.config.ts tsconfig.json ./
COPY src src
RUN npm run build

FROM node:26.15.1-alpine3.25
# Alpine's updates since the base image was built, which is too rarely. The app needs only node, and npm brings
# packages with vulnerabilities of their own.
RUN apk upgrade --no-cache && rm -r /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /workspace/.next/standalone ./
COPY --from=build /workspace/.next/static .next/static
USER 10001:10001
EXPOSE 3000
ENTRYPOINT ["node", "server.js"]
