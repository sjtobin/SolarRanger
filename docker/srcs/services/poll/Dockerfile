FROM openeuler/hiredis

WORKDIR ./app

COPY ./tools/* .

RUN gcc -o test test.c -lhiredis

# Container healthcheck: verify poll binary is PID 1 and alive
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD sh -c "test -r /proc/1/comm && grep -q '^test$' /proc/1/comm" || exit 1

CMD ["/app/test"]
