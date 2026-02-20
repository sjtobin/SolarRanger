FROM debian:bookworm

RUN apt-get update && \
    apt-get install -y --no-install-recommends curl ca-certificates && \
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && \
    apt-get install -y nodejs && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY ./tools/html/package*.json ./

RUN npm install # ci # ci uses package-lock.json

COPY ./tools/html/ ./

EXPOSE 3000

# Container healthcheck: Next.js dev server responds on localhost:3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/ >/dev/null || exit 1

CMD ["npm", "run", "dev", "--", "-H", "0.0.0.0", "-p", "3000"]

