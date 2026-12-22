FROM python:3.11-slim AS backend
WORKDIR /srv
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend ./backend
USER 10001:10001
CMD ["python","-m","uvicorn","backend.catalog:app","--host","0.0.0.0"]

FROM node:22-bookworm-slim AS build
WORKDIR /srv
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY app ./app
COPY public ./public
COPY tsconfig.json next.config.mjs postcss.config.mjs ./
RUN npm run build

FROM node:22-bookworm-slim AS web
WORKDIR /srv
COPY --from=build --chown=node:node /srv/.next/standalone ./
COPY --from=build --chown=node:node /srv/public ./public
COPY --from=build --chown=node:node /srv/.next/static ./.next/static
ENV NODE_ENV=production HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
USER node
CMD ["node","server.js"]
