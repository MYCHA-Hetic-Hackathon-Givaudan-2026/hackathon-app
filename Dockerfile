# Image de production — Architecture A (API + front dans un seul conteneur).
# Base alignée sur le dev container et la CI : Node 24 / Debian trixie (ADR 0001).

FROM node:24-trixie AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY api/package.json ./api/
COPY web/package.json ./web/
RUN npm ci

COPY api ./api
COPY web ./web
RUN npm run build

FROM node:24-trixie AS production
WORKDIR /app

ENV NODE_ENV=production
ENV HUSKY=0

COPY package.json package-lock.json ./
COPY api/package.json ./api/
COPY web/package.json ./web/
# --ignore-scripts : le prepare racine lance husky, absent des deps de production
RUN npm ci --omit=dev --ignore-scripts --workspace=api --include-workspace-root \
  && npm cache clean --force

COPY --from=build /app/api/dist ./api/dist
COPY --from=build /app/api/data ./api/data
COPY --from=build /app/web/dist ./web/dist

USER node
ENV PORT=3000
EXPOSE 3000

CMD ["node", "api/dist/index.js"]
