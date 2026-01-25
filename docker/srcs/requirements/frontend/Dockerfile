#FROM debian:bookworm
#
#WORKDIR /app
#
#COPY ./tools/html/* ./
#
#RUN apt-get update && \
#    apt-get install -y npm curl && \
#    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.5/install.sh | bash && \
#    source ~/.bashrc && \
#    nvm install 20.9.0
#
#RUN npm install
#
#CMD ["npm", "run", "dev"]
#

FROM debian:bookworm

RUN apt-get update && \
    apt-get install -y curl && \
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && \
    apt-get install -y nodejs

WORKDIR /app

COPY ./tools/html/package*.json ./

RUN npm install

COPY ./tools/html/ ./

EXPOSE 3000

CMD ["npm", "run", "dev"]

