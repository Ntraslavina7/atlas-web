'use strict';

const request = require('supertest');
const { createApp } = require('../src/app');

function jsonResponse(status, body) {
  return {
    status,
    ok: status < 400,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
    arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(body)).buffer,
  };
}

describe('atlas-web', () => {
  test('GET /health no depende de la API', async () => {
    const fetchImpl = jest.fn();
    const res = await request(createApp({ fetchImpl })).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'atlas-web' });
    expect(res.headers).not.toHaveProperty('x-powered-by');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('GET /health/api informa que la API está conectada', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, { status: 'ok', countries: 250 }));
    const res = await request(createApp({ apiUrl: 'http://api:4000/', fetchImpl })).get('/health/api');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', api: { status: 'ok', countries: 250 } });
    expect(fetchImpl).toHaveBeenCalledWith('http://api:4000/health', expect.any(Object));
  });

  test('GET /health/api responde 503 si la API responde con error', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(500, { error: 'x' }));
    const res = await request(createApp({ fetchImpl })).get('/health/api');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('error');
  });

  test('GET /health/api responde 503 si la API no responde', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const res = await request(createApp({ fetchImpl })).get('/health/api');
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/ECONNREFUSED/);
  });

  test('sirve la página principal', async () => {
    const res = await request(createApp({ fetchImpl: jest.fn() })).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Atlas');
    expect(res.text).toContain('id="map"');
  });

  test('sirve Leaflet desde node_modules', async () => {
    const res = await request(createApp({ fetchImpl: jest.fn() })).get('/vendor/leaflet/leaflet.js');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/javascript/);
  });

  test('/api/* se reenvía a la API', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, [{ name: 'Asia', count: 50 }]));
    const res = await request(createApp({ apiUrl: 'http://api:4000', fetchImpl })).get('/api/regions');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ name: 'Asia', count: 50 }]);
    expect(fetchImpl).toHaveBeenCalledWith('http://api:4000/regions', expect.any(Object));
  });

  test('ruta inexistente responde 404', async () => {
    const res = await request(createApp({ fetchImpl: jest.fn() })).get('/no-existe');
    expect(res.status).toBe(404);
  });
});
