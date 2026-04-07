FROM mcr.microsoft.com/playwright:v1.59.1-jammy

WORKDIR /app

COPY ./frontend/tools/html/package*.json ./
RUN npm ci

COPY ./frontend/tools/html/ ./

ENV PLAYWRIGHT_BASE_URL=http://frontend:3000

CMD ["npx", "playwright", "test"]
