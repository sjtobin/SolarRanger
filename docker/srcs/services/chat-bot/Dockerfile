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

# The chat-bot service listens on port 3232
EXPOSE 3232

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:3232/health', timeout=5)"

# Run as a package so relative imports (from .routers, from .db, etc.) work
# Run db push to create tables, then start the server
CMD ["sh", "-c", "cd app && python3 -m prisma db push && cd .. && python3 -m uvicorn app.main:app --host 0.0.0.0 --port 3232"]
