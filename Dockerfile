FROM node:24-alpine
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev && mkdir -p /dados && chown -R node:node /dados /app/.next
ENV NODE_ENV=production PASTA_DADOS=/dados TZ=America/Sao_Paulo
USER node
EXPOSE 3000
CMD ["npm", "start"]
