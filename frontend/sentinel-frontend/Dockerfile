# ==============================================================================
# Sentinel CSPM Frontend Multi-Stage Production Dockerfile
# ==============================================================================

# Stage 1: Build static assets with Node 22
FROM node:22-alpine AS builder
WORKDIR /app

# Accept optional build argument for decoupled API endpoint
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

COPY package.json package-lock.json ./
RUN npm ci

COPY . ./
RUN npm run typecheck && npm run build

# Stage 2: Serve static production assets via hardened Nginx Alpine
FROM nginx:1.27-alpine
WORKDIR /usr/share/nginx/html

# Clean default nginx website
RUN rm -rf ./*

# Copy built artifacts from builder stage
COPY --from=builder /app/dist ./
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
