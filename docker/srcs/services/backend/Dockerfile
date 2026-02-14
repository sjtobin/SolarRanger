FROM python:3.11-slim

WORKDIR /app

COPY ./tools/* .
  
RUN pip install --no-cache-dir -r requirements.txt

# Container healthcheck: backend HTTPS endpoint responds on localhost:8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python3 -c "import ssl,urllib.request; ctx=ssl.create_default_context(cafile='/certs/ca.crt'); urllib.request.urlopen('https://127.0.0.1:8000/', context=ctx, timeout=3)" || exit 1

# uvicorn is installed but not in $PATH
# run with "python3 -m" and TLS
CMD ["python3", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--ssl-keyfile", "/certs/backend.key", "--ssl-certfile", "/certs/backend.crt"] 

