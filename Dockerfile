FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run lint && npm test && npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=3000 RADAR_DATA_DIR=/app/runtime
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir runtime && chown node:node runtime
COPY --from=build /app/dist ./dist
COPY server.ts ./server.ts
COPY lib ./lib
USER node
EXPOSE 3000
VOLUME ["/app/runtime"]
CMD ["node", "server.ts"]
