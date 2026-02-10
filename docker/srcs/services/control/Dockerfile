FROM python:3.11-slim

WORKDIR /app

COPY /srcs/* .

RUN mkdir certs

RUN pip install --no-cache-dir -r requirements.txt

CMD ["sh", "-c", "python3 redispy.py && exec sleep infinity"]
