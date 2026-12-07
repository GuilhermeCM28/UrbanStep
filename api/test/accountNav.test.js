import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../public/account-nav.js', import.meta.url), 'utf8');

const createLink = () => {
  const classes = new Set();
  const attributes = new Map();
  return {
    hidden: false,
    href: '',
    textContent: '',
    classList: {
      toggle(name, active) {
        if (active) classes.add(name);
        else classes.delete(name);
      },
      contains: (name) => classes.has(name),
    },
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: (name) => attributes.delete(name),
    hasAttribute: (name) => attributes.has(name),
  };
};

async function renderNavigation(user, pathname) {
  const accountLink = createLink();
  const adminProfileLink = createLink();
  const window = { location: { pathname } };
  const document = {
    querySelectorAll(selector) {
      return selector === '[data-account-link]' ? [accountLink] : [adminProfileLink];
    },
  };
  const fetch = async () => ({
    status: user ? 200 : 401,
    ok: Boolean(user),
    json: async () => user,
  });

  vm.runInNewContext(source, { document, window, fetch });
  await window.accountSessionPromise;
  return { accountLink, adminProfileLink };
}

test('staff navigation exposes the admin profile instead of the customer profile', async () => {
  const { accountLink, adminProfileLink } = await renderNavigation({
    role: 'admin',
    accountType: 'staff',
  }, '/admin-profile.html');

  assert.equal(accountLink.hidden, true);
  assert.equal(accountLink.href, '/perfil.html');
  assert.equal(adminProfileLink.hidden, false);
  assert.equal(adminProfileLink.href, '/admin-profile.html');
  assert.equal(adminProfileLink.textContent, 'Perfil admin');
  assert.equal(adminProfileLink.classList.contains('is-current'), true);
  assert.equal(adminProfileLink.hasAttribute('aria-current'), true);
});

test('customer navigation keeps the customer profile and hides the admin profile', async () => {
  const { accountLink, adminProfileLink } = await renderNavigation({
    role: 'customer',
    accountType: 'customer',
  }, '/perfil.html');

  assert.equal(accountLink.hidden, false);
  assert.equal(accountLink.textContent, 'Minha conta');
  assert.equal(accountLink.href, '/perfil.html');
  assert.equal(accountLink.classList.contains('is-current'), true);
  assert.equal(adminProfileLink.hidden, true);
});
