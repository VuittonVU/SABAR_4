FROM node:24-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build
FROM node:24-alpine
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev && mkdir -p /app/backend/storage/private_berkas /app/backend/logs && chown -R node:node /app
COPY --chown=node:node backend/ ./
COPY --from=frontend --chown=node:node /app/frontend/dist /app/frontend/dist
USER node
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["npm", "start"]
