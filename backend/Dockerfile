FROM node:22-alpine

WORKDIR /app

# Installation reproductible des dépendances backend uniquement.
# Les scripts d'initialisation restent dans l'image pour permettre une recette contrôlée.
COPY backend/package*.json ./
RUN npm ci --omit=dev

COPY backend/src ./src
COPY database ./database
COPY scripts ./scripts

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "src/server.js"]
