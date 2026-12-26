FROM node:24-slim

WORKDIR /app
ENV NODE_ENV=production

# Les dépendances d'abord : Docker les garde en cache si package.json ne change pas
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src

# Ne pas exécuter l'application en administrateur
USER node

EXPOSE 5000
CMD ["node", "src/server.js"]