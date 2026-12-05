'use strict';

const express = require('express');
const request = require('supertest');
const { createApiProxy } = require('../src/proxy');

function fakeResponse({ status = 200, body = {}, headers = { 'content-type': 'application/json' } } = {}) {
  return {
    status,
    ok: status < 400,
    headers: new Headers(headers),
    arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(body)).buffer,
    json: async () => body,
  };
}

function appWith(fetchImpl, apiUrl = 'http://api:4000/') {
  const app = express();
  app.use('/api', createApiProxy({ apiUrl, fetchImpl }));
  return app;
}

describe('createApiProxy', () => {
  test('exige apiUrl', () => {
    expect(() => createApiProxy({})).toThrow(/apiUrl/);
  });

  test('reenvía la ruta y la query a la API', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(fakeResponse({ body: { total: 1 } }));

    const res = await request(appWith(fetchImpl)).get('/api/countries?q=chile&limit=5');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 1 });
    expect(fetchImpl).toHaveBeenCalledWith('http://api:4000/countries?q=chile&limit=5', expect.objectContaining({ method: 'GET' }));
  });

  test('propaga el código de estado y las cabeceras de la API', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      fakeResponse({ status: 404, body: { error: 'No' }, headers: { 'content-type': 'application/json', 'cache-control': 'max-age=60' } }),
    );

    const res = await request(appWith(fetchImpl)).get('/api/countries/XX');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'No' });
    expect(res.headers['cache-control']).toBe('max-age=60');
  });

  test('funciona aunque la API no envíe content-type', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(fakeResponse({ headers: {} }));
    const res = await request(appWith(fetchImpl)).get('/api/regions');
    expect(res.status).toBe(200);
  });

  test('responde 502 si la API no está disponible', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(appWith(fetchImpl)).get('/api/regions');

    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: 'La API no está disponible' });
    spy.mockRestore();
  });

  test('rechaza métodos distintos de GET', async () => {
    const fetchImpl = jest.fn();
    const res = await request(appWith(fetchImpl)).post('/api/countries');
    expect(res.status).toBe(405);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('añade la barra inicial si falta', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(fakeResponse());
    const proxy = createApiProxy({ apiUrl: 'http://api:4000', fetchImpl });
    const res = { status: jest.fn().mockReturnThis(), set: jest.fn(), send: jest.fn() };

    await proxy({ method: 'GET', url: 'regions' }, res);

    expect(fetchImpl).toHaveBeenCalledWith('http://api:4000/regions', expect.any(Object));
  });
});
