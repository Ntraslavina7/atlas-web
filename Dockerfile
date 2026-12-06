FROM node:22-alpine
WORKDIR /app
RUN npm install -g pnpm@11
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile
COPY src ./src
COPY public ./public
ENV API_URL=http://api:4000
CMD ["node", "src/server.js"]
