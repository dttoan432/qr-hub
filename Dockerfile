# syntax=docker/dockerfile:1

# --- Stage 1: Build Vite React Frontend ---
FROM node:22-slim AS frontend-builder
WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# --- Stage 2: Install Production Backend Dependencies & Prune Traineddata ---
FROM node:22-slim AS backend-deps
WORKDIR /build/server
COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
  && mkdir -p /build/tessdata \
  && cp node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz /build/tessdata/ \
  && cp node_modules/@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz /build/tessdata/ \
  && rm -rf node_modules/@tesseract.js-data

# --- Stage 3: Lean Non-Root Production Runtime ---
FROM node:22-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    DATA_DIR=/data \
    SEED_DIR=/app/seed \
    FRONTEND_DIST_DIR=/app/frontend/dist \
    TESSDATA_DIR=/app/server/tessdata

# Copy production server code, pruned node_modules, and 4.2MB offline tessdata
COPY --from=backend-deps /build/server/node_modules ./server/node_modules
COPY --from=backend-deps /build/tessdata ./server/tessdata
COPY server/package.json ./server/package.json
COPY server/src ./server/src

# Copy built frontend static assets
COPY --from=frontend-builder /build/frontend/dist ./frontend/dist

# Copy immutable initial seed data & images (13 QRs)
COPY data.json ./seed/data.json
COPY images ./seed/images

# Prepare writable volume mount point owned by non-root user
RUN mkdir -p /data/images && chown -R node:node /app /data

USER node
EXPOSE 8080
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/src/index.js"]
