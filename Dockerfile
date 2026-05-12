FROM node:20-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      python3 make g++ pkg-config libxml2-dev iputils-ping \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY . .

RUN mkdir -p /app/uploads /app/src/keys

EXPOSE 3000
CMD ["node", "src/server.js"]
