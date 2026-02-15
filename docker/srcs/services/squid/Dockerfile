FROM ubuntu:24.04

ARG SQUID_TAG=SQUID_7_3
ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential ca-certificates wget xz-utils pkg-config perl \
    autoconf automake libtool libtool-bin libltdl-dev m4 bison flex \
    libssl-dev libxml2-dev libpam0g-dev libexpat1-dev libcap2-dev libkrb5-dev \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /tmp
RUN set -eux; \
    wget -O squid.tar.gz "https://github.com/squid-cache/squid/archive/refs/tags/${SQUID_TAG}.tar.gz"; \
    tar -xzf squid.tar.gz; \
    cd "squid-${SQUID_TAG}"; \
    ./bootstrap.sh; \
    ./configure \
      --prefix=/usr \
      --sysconfdir=/etc/squid \
      --localstatedir=/var \
      --with-default-user=proxy; \
    make -j"$(nproc)"; \
    make install; \
    rm -rf /tmp/*

RUN mkdir -p /var/log/squid /var/spool/squid /var/run \
 && chown -R proxy:proxy /var/log/squid /var/spool/squid /var/run

#HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
#  CMD squid -k parse -f /etc/squid/squid.conf >/dev/null 2>&1 || exit 1

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD squid -k parse -f /etc/squid/squid.conf >/dev/null 2>&1 \
   && pid="$(cat /var/run/squid.pid 2>/dev/null)" \
   && [ -n "$pid" ] \
   && kill -0 "$pid" >/dev/null 2>&1 \
   || exit 1

CMD ["squid", "-N", "-f", "/etc/squid/squid.conf"]

