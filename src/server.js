'use strict';

const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const API_URL = process.env.API_URL || 'http://localhost:4000';

const server = createApp({ apiUrl: API_URL }).listen(PORT, () => {
  console.log(`atlas-web escuchando en http://localhost:${PORT} (API: ${API_URL})`);
});

function shutdown(signal) {
  console.log(`${signal} recibido, cerrando atlas-web...`);
  server.close(() => process.exit(0));
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
