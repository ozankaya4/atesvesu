FROM node:24-alpine
WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server.js editor-server.js ./
COPY admin admin
COPY public public
COPY test/*.test.js test/
ENV HOST=0.0.0.0 PORT=3100
USER node
CMD ["node","server.js"]
