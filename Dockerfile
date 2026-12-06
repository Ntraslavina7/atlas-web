FROM node:22-alpine
WORKDIR /app
RUN npm install -g pnpm@11
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile
COPY src ./src
COPY public ./public
ENV PORT=3000 API_URL=http://api:4000
EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
