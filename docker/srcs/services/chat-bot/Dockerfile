FROM python:3.11-slim

# Install system deps required by Prisma CLI (Node.js needs libatomic)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libatomic1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements first (for Docker layer caching)
COPY ./tools/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the entire app package (preserving subdirectories: routers/, services/, prisma/)
COPY ./tools/ ./app/

# Generate Prisma client from schema
RUN cd app && python3 -m prisma generate

# Add startup script
COPY ./entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

# The chat-bot service listens on port 3232
EXPOSE 3232

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:3232/health', timeout=5)"

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]

CMD ["python3", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "3232", "--ssl-keyfile", "/certs/tls.key", "--ssl-certfile", "/certs/tls.crt"]

