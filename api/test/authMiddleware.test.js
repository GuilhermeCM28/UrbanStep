import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthorizeApiRequest, matchesRouteTemplate } from '../src/auth/middleware.js';

const program = (metodo, urlPrograma) => ({
  metodo,
  urlPrograma,
  tipo: 'backend',
});

async function authorize({ method, path, auth, body, programs = [], loadPrograms }) {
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
  const middleware = createAuthorizeApiRequest(loadPrograms ?? (async () => programs));

  await middleware({ method, path, auth, body }, response, () => {
    continued = true;
  });

  return { response, continued };
}

test('public reads and customer registration do not require a profile permission', async () => {
  const loadPrograms = async () => {
    throw new Error('Public operations must not query permission data');
  };
  assert.equal((await authorize({ method: 'GET', path: '/produtos', loadPrograms })).continued, true);
  assert.equal((await authorize({ method: 'POST', path: '/usuarios', loadPrograms })).continued, true);
  assert.equal((await authorize({ method: 'POST', path: '/auth/login', loadPrograms })).continued, true);
});

test('authenticated session endpoints are protected by profile permissions', async () => {
  const customer = { id: 12, role: 'customer', accountType: 'customer', profileCode: 'customer' };
  assert.equal((await authorize({
    method: 'GET',
    path: '/auth/me',
    auth: customer,
    programs: [program('GET', '/auth/me')],
  })).continued, true);
  assert.equal((await authorize({
    method: 'POST',
    path: '/auth/logout',
    auth: customer,
    programs: [],
  })).response.statusCode, 403);
});

test('protected API operations require an explicit profile permission', async () => {
  const admin = { id: null, role: 'admin', accountType: 'staff', profileCode: 'admin' };
  assert.equal((await authorize({ method: 'POST', path: '/produtos', auth: admin })).response.statusCode, 403);
  assert.equal((await authorize({
    method: 'POST',
    path: '/produtos',
    auth: admin,
    programs: [program('POST', '/produtos')],
  })).continued, true);
  assert.equal((await authorize({ method: 'POST', path: '/produtos' })).response.statusCode, 401);
});

test('permission lookup receives the authenticated user id for individual permissions', async () => {
  const customer = { id: 21, role: 'customer', accountType: 'customer', profileCode: 'customer' };
  let lookup;
  const result = await authorize({
    method: 'POST',
    path: '/itens-salvos',
    auth: customer,
    programs: [program('POST', '/itens-salvos')],
    loadPrograms: async (profileCode, userId) => {
      lookup = { profileCode, userId };
      return [program('POST', '/itens-salvos')];
    },
  });

  assert.equal(result.continued, true);
  assert.deepEqual(lookup, { profileCode: 'customer', userId: 21 });
});

test('route parameters match templates without granting other methods', async () => {
  const customer = { id: 12, role: 'customer', accountType: 'customer', profileCode: 'customer' };
  const programs = [program('GET', '/usuarios/{id}')];
  assert.equal(matchesRouteTemplate('/usuarios/{id}', '/usuarios/12'), true);
  assert.equal(matchesRouteTemplate('/usuarios/:id', '/usuarios/12'), true);
  assert.equal(matchesRouteTemplate('/usuarios/{id}', '/usuarios/12/medidas'), false);
  assert.equal((await authorize({ method: 'GET', path: '/usuarios/12', auth: customer, programs })).continued, true);
  assert.equal((await authorize({ method: 'PUT', path: '/usuarios/12', auth: customer, programs })).response.statusCode, 403);
});

test('customer permissions retain account ownership and reservation cancellation limits', async () => {
  const customer = { id: 12, role: 'customer', accountType: 'customer', profileCode: 'customer' };
  const programs = [
    program('GET', '/pedidos'),
    program('POST', '/pedidos'),
    program('GET', '/usuarios/{id}'),
    program('PATCH', '/reservas/{id}/status'),
  ];

  assert.equal((await authorize({ method: 'GET', path: '/pedidos', auth: customer, programs })).continued, true);
  assert.equal((await authorize({
    method: 'POST',
    path: '/pedidos',
    auth: customer,
    body: { usuarioId: 12 },
    programs,
  })).continued, true);
  assert.equal((await authorize({
    method: 'POST',
    path: '/pedidos',
    auth: customer,
    body: { usuarioId: 13 },
    programs,
  })).response.statusCode, 403);
  assert.equal((await authorize({
    method: 'GET',
    path: '/usuarios/13',
    auth: customer,
    programs,
  })).response.statusCode, 403);
  assert.equal((await authorize({
    method: 'PATCH',
    path: '/reservas/5/status',
    auth: customer,
    body: { status: 'cancelada' },
    programs,
  })).continued, true);
  assert.equal((await authorize({
    method: 'PATCH',
    path: '/reservas/5/status',
    auth: customer,
    body: { status: 'confirmada' },
    programs,
  })).response.statusCode, 403);
});

test('saved items remain exclusive to customer profiles', async () => {
  const staff = { id: null, role: 'admin', accountType: 'staff', profileCode: 'admin' };
  assert.equal((await authorize({
    method: 'GET',
    path: '/itens-salvos',
    auth: staff,
    programs: [program('GET', '/itens-salvos')],
  })).response.statusCode, 403);
});

test('permission storage failures fail closed with an explicit server error', async () => {
  const admin = { id: null, role: 'admin', accountType: 'staff', profileCode: 'admin' };
  const originalError = console.error;
  let loggedError = false;
  console.error = () => {
    loggedError = true;
  };
  let result;
  try {
    result = await authorize({
      method: 'POST',
      path: '/produtos',
      auth: admin,
      loadPrograms: async () => {
        throw new Error('database unavailable');
      },
    });
  } finally {
    console.error = originalError;
  }

  assert.equal(result.response.statusCode, 500);
  assert.match(result.response.body.error, /validar as permissões/);
  assert.equal(loggedError, true);
});

test('product image upload and cleanup rely on the same profile permission catalog', async () => {
  const programsByProfile = {
    admin: [
      program('POST', '/admin/product-images'),
      program('DELETE', '/admin/product-images/{imageId}'),
    ],
    customer: [],
  };
  const loadPrograms = async (profileCode) => programsByProfile[profileCode] ?? [];
  const admin = { id: null, role: 'admin', accountType: 'staff', profileCode: 'admin' };
  const customer = { id: 12, role: 'customer', accountType: 'customer', profileCode: 'customer' };

  assert.equal((await authorize({
    method: 'POST',
    path: '/admin/product-images',
    auth: customer,
    loadPrograms,
  })).response.statusCode, 403);
  assert.equal((await authorize({
    method: 'POST',
    path: '/admin/product-images',
    auth: admin,
    loadPrograms,
  })).continued, true);
  assert.equal((await authorize({
    method: 'DELETE',
    path: '/admin/product-images/3a76a0ae-73e5-4e50-8c44-4c26c6f002c3.jpg',
    auth: admin,
    loadPrograms,
  })).continued, true);
});
