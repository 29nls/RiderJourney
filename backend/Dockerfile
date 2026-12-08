# syntax=docker/dockerfile:1
# RiderJourney API image (D-048). Node 24 (supported to 2028-04) is the runtime
# base; the build stage compiles TypeScript and keeps only production deps.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json tsconfig.build.json ./
RUN npm ci
COPY src ./src
# migrations must be in the build stage or the runtime COPY below finds nothing
COPY migrations ./migrations
RUN npm run build && npm prune --omit=dev

FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/migrations ./migrations
COPY --from=build /app/package.json ./package.json
# Drop to the unprivileged built-in user; the app never binds a privileged port.
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
