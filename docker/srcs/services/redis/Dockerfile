FROM redis/redis-stack-server

# Container healthcheck: Redis responds to PING
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD redis-cli ping | grep -q PONG || exit 1

# TLS/module startup variant kept for reference (currently disabled):
# CMD ["redis-server", \
#      "--port", "0", \
#      "--tls-port", "6379", \
#      "--tls-cert-file", "/tls/redis.crt", \
#      "--tls-key-file", "/tls/redis.key", \
#      "--tls-ca-cert-file", "/tls/ca.crt", \
#      "--tls-auth-clients", "no", \
#      "--tls-protocols", "TLSv1.2 TLSv1.3", \
#      "--protected-mode", "no", \
#      "--daemonize", "no", \
#      "--loadmodule", "/opt/redis-stack/lib/rediscompat.so", \
#      "--loadmodule", "/opt/redis-stack/lib/redisearch.so", "MAXSEARCHRESULTS", "10000", "MAXAGGREGATERESULTS", "10000", \
#      "--loadmodule", "/opt/redis-stack/lib/redistimeseries.so", \
#      "--loadmodule", "/opt/redis-stack/lib/rejson.so", \
#      "--loadmodule", "/opt/redis-stack/lib/redisbloom.so", \
#      "--loadmodule", "/opt/redis-stack/lib/redisgears.so", "v8-plugin-path", "/opt/redis-stack/lib/libredisgears_v8_plugin.so"]

CMD ["redis-stack-server", "--protected-mode", "no"]
