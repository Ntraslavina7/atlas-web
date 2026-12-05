'use strict';

const FORWARDED_HEADERS = ['content-type', 'cache-control'];

/**
 * Middleware que reenvía las peticiones GET de /api/* hacia atlas-api.
 * El navegador sólo habla con atlas-web; atlas-web habla con atlas-api
 * por la red interna (API_URL).
 *
 * fetchImpl se puede inyectar para testear sin levantar la API.
 */
function createApiProxy({ apiUrl, fetchImpl = fetch, timeoutMs = 5000 }) {
  if (!apiUrl) throw new Error('apiUrl es obligatorio');
  const base = apiUrl.replace(/\/+$/, '');

  return async function apiProxy(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.status(405).json({ error: 'Método no permitido' });
    }

    // req.url es relativo al punto de montaje (/api) e incluye la query
    const target = `${base}${req.url.startsWith('/') ? req.url : `/${req.url}`}`;

    try {
      const upstream = await fetchImpl(target, {
        method: req.method,
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });

      res.status(upstream.status);
      for (const name of FORWARDED_HEADERS) {
        const value = upstream.headers.get(name);
        if (value) res.set(name, value);
      }
      const body = Buffer.from(await upstream.arrayBuffer());
      return res.send(body);
    } catch (err) {
      console.error(`Error al llamar a la API (${target}): ${err.message}`);
      return res.status(502).json({ error: 'La API no está disponible' });
    }
  };
}

module.exports = { createApiProxy };
