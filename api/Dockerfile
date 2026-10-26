FROM node:20-slim

ENV TZ=America/Sao_Paulo

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

COPY src ./src

# Não roda como root
USER node

EXPOSE 3333

CMD ["node", "src/server.js"]
