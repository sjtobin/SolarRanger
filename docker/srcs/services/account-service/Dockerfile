FROM  python:3.11-slim
# mirror.gcr.io/library/python:3.12-slim

WORKDIR /app
ENV PYTHONPATH=/app/app

RUN apt-get update && apt-get install -y curl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip
RUN pip install --no-cache-dir -r requirements.txt


# PROD! in dev /app is mounted to make --reload in CMD possible(swagger UI)
COPY app ./app

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
    CMD python3 -c "import ssl,urllib.request; ctx=ssl.create_default_context(cafile='/certs/ca.crt'); urllib.request.urlopen('https://127.0.0.1:8000/health', context=ctx, timeout=2)"

#for production delete --reload and change to app.main:app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--ssl-keyfile", "/certs/tls.key", "--ssl-certfile", "/certs/tls.crt"]
