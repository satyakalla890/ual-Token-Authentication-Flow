FROM node:18-alpine

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm install

COPY . .

# curl is used for healthcheck
RUN apk add --no-cache curl

EXPOSE 3000

CMD [ "npm", "start" ]
