FROM node:22-alpine

WORKDIR /app
COPY server.js ./
COPY public ./public
COPY run.sh ./
RUN chmod +x /app/run.sh

ENV PORT=8099
ENV DATA_DIR=/data
EXPOSE 8099

CMD ["/app/run.sh"]
