FROM debian:bookworm

RUN apt-get update && \
    apt-get install -y curl && \
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && \
    apt-get install -y nodejs

WORKDIR /app

COPY ./tools/html/package*.json ./

RUN npm install -y date-fns

RUN npm install

COPY ./tools/html/ ./

EXPOSE 3000

CMD ["npm", "run", "dev"]

