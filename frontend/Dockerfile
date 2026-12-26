# Étape 1 : construire le site React
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Sans cette ligne, le site afficherait les données de démonstration et non ton API
ENV VITE_MODE_DEMO=false
RUN npm run build

# Étape 2 : servir le site avec Nginx
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80