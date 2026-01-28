# =======================
# BUILD STAGE
# =======================
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build


# =======================
# PRODUCTION STAGE
# =======================
FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

# 🔥 CÀI CHROMIUM
RUN apk add --no-cache \
  chromium \
  nss \
  freetype \
  harfbuzz \
  ca-certificates \
  ttf-freefont

# 🔥 BÁO CHO PUPPETEER BIẾT ĐƯỜNG DẪN CHROME
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

EXPOSE 4000
CMD ["node", "dist/main.js"]
