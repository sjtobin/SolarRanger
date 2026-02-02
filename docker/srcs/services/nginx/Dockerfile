FROM nginx:alpine

COPY ./conf/nginx.conf /etc/nginx/nginx.conf

#COPY ./public/* /usr/share/nginx/html

EXPOSE 443

CMD ["nginx", "-g", "daemon off;"]
