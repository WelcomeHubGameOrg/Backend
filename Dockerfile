FROM node:26-alpine

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm ci

COPY server.js .

EXPOSE 3000

CMD ["node", "server.js"]