FROM python:3.11-slim

WORKDIR /app

COPY /srcs/* .

RUN mkdir certs

RUN pip install --no-cache-dir -r requirements.txt

# Container healthcheck: verify Redis DNS/port is reachable from control service
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python3 -c "import os,socket; h=os.getenv('REDIS_HOST','redis'); p=int(os.getenv('REDIS_PORT','6379')); s=socket.create_connection((h,p),3); s.close()" || exit 1

CMD ["sh", "-c", "python3 redispy.py && exec sleep infinity"]
