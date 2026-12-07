import assert from 'node:assert/strict';
import test from 'node:test';
import controller from '../src/controllers/imagemProdutoController.js';

const storageEnvironment = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_STORAGE_BUCKET',
];

function responseStub() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    send() {
      return this;
    },
  };
}

function preserveStorageEnvironment(t) {
  const originalEnvironment = Object.fromEntries(
    storageEnvironment.map((key) => [key, process.env[key]]),
  );
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test('uploads image bytes to the configured public bucket and returns its URL', async (t) => {
  preserveStorageEnvironment(t);
  process.env.SUPABASE_URL = 'https://project.supabase.co/';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  process.env.SUPABASE_STORAGE_BUCKET = 'product-images';
  let storageRequest;
  globalThis.fetch = async (url, options) => {
    storageRequest = { url, options };
    return { ok: true, status: 200 };
  };

  const res = responseStub();
  await controller.upload({
    auth: { role: 'admin' },
    body: Buffer.from('image bytes'),
    headers: { 'content-type': 'image/png' },
  }, res);

  assert.equal(res.statusCode, 201);
  assert.match(res.body.imageId, /^[0-9a-f-]+\.png$/);
  assert.equal(
    res.body.imagemUrl,
    `https://project.supabase.co/storage/v1/object/public/product-images/products/${res.body.imageId}`,
  );
  assert.equal(storageRequest.url, `https://project.supabase.co/storage/v1/object/product-images/products/${res.body.imageId}`);
  assert.equal(storageRequest.options.method, 'POST');
  assert.equal(storageRequest.options.headers.Authorization, 'Bearer test-service-key');
  assert.equal(storageRequest.options.headers['Content-Type'], 'image/png');
  assert.deepEqual(storageRequest.options.body, Buffer.from('image bytes'));
});

test('rejects unsupported image types without contacting storage', async (t) => {
  preserveStorageEnvironment(t);
  let requested = false;
  globalThis.fetch = async () => {
    requested = true;
    return { ok: true, status: 200 };
  };
  const res = responseStub();

  await controller.upload({
    auth: { role: 'admin' },
    body: Buffer.from('not an accepted image'),
    headers: { 'content-type': 'image/gif' },
  }, res);

  assert.equal(res.statusCode, 415);
  assert.equal(requested, false);
});

test('reports missing storage configuration instead of accepting an upload', async (t) => {
  preserveStorageEnvironment(t);
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  let requested = false;
  globalThis.fetch = async () => {
    requested = true;
    return { ok: true, status: 200 };
  };
  const res = responseStub();

  await controller.upload({
    auth: { role: 'admin' },
    body: Buffer.from('image bytes'),
    headers: { 'content-type': 'image/png' },
  }, res);

  assert.equal(res.statusCode, 503);
  assert.match(res.body.error, /SUPABASE_URL/);
  assert.equal(requested, false);
});

test('removes only image objects with a valid generated image id', async (t) => {
  preserveStorageEnvironment(t);
  process.env.SUPABASE_URL = 'https://project.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  process.env.SUPABASE_STORAGE_BUCKET = 'product-images';
  let storageRequest;
  globalThis.fetch = async (url, options) => {
    storageRequest = { url, options };
    return { ok: true, status: 200 };
  };

  const imageId = '3a76a0ae-73e5-4e50-8c44-4c26c6f002c3.jpg';
  const res = responseStub();
  await controller.remover({ auth: { role: 'admin' }, params: { imageId } }, res);

  assert.equal(res.statusCode, 204);
  assert.equal(storageRequest.url, `https://project.supabase.co/storage/v1/object/product-images/products/${imageId}`);
  assert.equal(storageRequest.options.method, 'DELETE');
  assert.equal(storageRequest.options.headers.Authorization, 'Bearer test-service-key');
});
