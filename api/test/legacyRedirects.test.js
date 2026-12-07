import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import app, { LEGACY_PAGE_REDIRECTS } from '../src/app.js';

async function withServer(callback) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    return await callback(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('legacy admin pages redirect to the unified administration sections', async () => {
  await withServer(async (baseUrl) => {
    for (const [from, to] of Object.entries(LEGACY_PAGE_REDIRECTS)) {
      const response = await fetch(`${baseUrl}${from}`, { redirect: 'manual' });
      assert.equal(response.status, 301);
      assert.equal(response.headers.get('location'), to);
    }
  });
});

test('vercel.json declares the same legacy redirects as the Express app', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const vercelRedirects = Object.fromEntries(config.redirects.map((item) => [item.source, item.destination]));
  assert.deepEqual(vercelRedirects, LEGACY_PAGE_REDIRECTS);
});

test('the unified login and administration pages are served', async () => {
  await withServer(async (baseUrl) => {
    for (const page of ['/login.html', '/admin.html']) {
      const response = await fetch(`${baseUrl}${page}`);
      assert.equal(response.status, 200, page);
    }
  });
});
