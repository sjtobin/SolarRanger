FROM redis/redis-stack-server

# Container healthcheck: Redis responds to PING
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD redis-cli ping | grep -q PONG || exit 1
