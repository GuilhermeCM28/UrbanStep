import assert from 'node:assert/strict';
import test from 'node:test';
import { authorizeApiRequest } from '../src/auth/middleware.js';

function authorize({ method, path, auth, body }) {
  const response = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
  };
  let continued = false;

  authorizeApiRequest({ method, path, auth, body }, response, () => {
    continued = true;
  });

  return { response, continued };
}

test('saved items are available only to authenticated customers', () => {
  assert.equal(authorize({ method: 'GET', path: '/itens-salvos' }).response.statusCode, 401);

  const customer = { id: 12, role: 'customer' };
  assert.equal(authorize({ method: 'GET', path: '/itens-salvos', auth: customer }).continued, true);
  assert.equal(authorize({ method: 'POST', path: '/itens-salvos', auth: customer }).continued, true);
  assert.equal(authorize({ method: 'DELETE', path: '/itens-salvos/5', auth: customer }).continued, true);
  assert.equal(authorize({ method: 'GET', path: '/itens-salvos/5', auth: customer }).response.statusCode, 403);
  assert.equal(authorize({ method: 'GET', path: '/itens-salvos', auth: { id: null, role: 'admin' } }).response.statusCode, 403);
});

test('customer drop reservations use the session identity and reject a different user id', () => {
  const customer = { id: 12, role: 'customer' };
  assert.equal(authorize({ method: 'POST', path: '/reservas', auth: customer, body: {} }).continued, true);
  assert.equal(authorize({
    method: 'POST',
    path: '/reservas',
    auth: customer,
    body: { usuarioId: 12 },
  }).continued, true);
  assert.equal(authorize({
    method: 'POST',
    path: '/reservas',
    auth: customer,
    body: { usuarioId: 13 },
  }).response.statusCode, 403);
});
