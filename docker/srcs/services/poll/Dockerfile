FROM openeuler/hiredis

WORKDIR ./app

COPY ./tools/* .

RUN gcc -o test test.c -lhiredis

CMD ["/app/test"]
