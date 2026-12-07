FROM node:22-bookworm-slim AS build

WORKDIR /app

RUN apt-get update && apt-get install -y \
    openssl python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./

RUN npm ci

COPY . .

RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    npx prisma generate

RUN npm run build

RUN npm prune --omit=dev

FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y openssl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app /app

ENV NODE_ENV=production

USER node

EXPOSE 4000

CMD ["npm", "run", "start:prod"]