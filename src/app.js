'use strict';

const path = require('node:path');
const express = require('express');
const { createApiProxy } = require('./proxy');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const LEAFLET_DIR = path.dirname(require.resolve('leaflet/dist/leaflet.js'));

function createApp({ apiUrl = 'http://localhost:4000', fetchImpl = fetch } = {}) {
  const app = express();

  app.disable('x-powered-by');

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'atlas-web' });
  });

  // Comprueba además que la API responde (muestra la conexión entre los dos servicios)
  app.get('/health/api', async (req, res) => {
    try {
      const upstream = await fetchImpl(`${apiUrl.replace(/\/+$/, '')}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      const api = await upstream.json();
      res.status(upstream.ok ? 200 : 503).json({ status: upstream.ok ? 'ok' : 'error', api });
    } catch (err) {
      res.status(503).json({ status: 'error', error: `API no disponible: ${err.message}` });
    }
  });

  app.use('/api', createApiProxy({ apiUrl, fetchImpl }));

  // Leaflet se sirve desde node_modules: la web no depende de un CDN
  app.use('/vendor/leaflet', express.static(LEAFLET_DIR, { maxAge: '7d' }));
  app.use(express.static(PUBLIC_DIR));

  app.use((req, res) => {
    res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` });
  });

  return app;
}

module.exports = { createApp };
