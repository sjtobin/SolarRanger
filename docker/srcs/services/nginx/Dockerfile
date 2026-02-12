FROM nginx:alpine

COPY ./conf/nginx.conf /etc/nginx/nginx.conf

#COPY ./public/* /usr/share/nginx/html

EXPOSE 443

# Container healthcheck: nginx serves HTTP on localhost:80
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
