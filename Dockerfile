FROM node:24-bookworm-slim
WORKDIR /srv
COPY --chown=node:node server.mjs security.mjs orders.mjs setup.mjs catalog.json otp.mjs ./
COPY --chown=node:node public ./public
RUN mkdir /srv/data && chown node:node /srv/data && chmod 700 /srv/data
USER node
ENV CONTAINER=1 STORE_DATA=/srv/data
EXPOSE 8787
CMD ["node","server.mjs"]
