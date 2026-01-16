FROM debian:bookworm

WORKDIR /app

RUN apt-get update && apt-get install -y python3

COPY ./srcs/* .

CMD ["python3", "-m", "http.server", "8080"] 
