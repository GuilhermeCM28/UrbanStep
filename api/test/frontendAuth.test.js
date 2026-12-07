import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PERMISSIONS,
  canOpenAdmin,
  createSession,
  loginUrl,
  postLoginPath,
  safeReturnPath,
} from '../public/js/core/auth.js';
import { renderNav } from '../public/js/core/header.js';

const ORIGIN = 'http://localhost:3333';
const program = (codigo) => ({ codigo });

const staffSession = createSession(
  { id: null, nome: 'Administrador', email: 'admin@example.com', role: 'admin', accountType: 'staff', profileCode: 'admin' },
  [program(PERMISSIONS.adminPanel), program(PERMISSIONS.adminUsers)],
);
const staffWithoutPanel = createSession(
  { id: 7, nome: 'Equipe', email: 'equipe@example.com', role: 'admin', accountType: 'staff', profileCode: 'catalog' },
  [program(PERMISSIONS.createProduct)],
);
const customerSession = createSession(
  { id: 3, nome: 'Cliente', email: 'cliente@example.com', role: 'customer', accountType: 'customer', profileCode: 'customer' },
  [program(PERMISSIONS.customerProfile)],
);
const guestSession = createSession();

test('safeReturnPath accepts internal paths and rejects external or login targets', () => {
  assert.equal(safeReturnPath('/drops.html?reservar=2', ORIGIN), '/drops.html?reservar=2');
  assert.equal(safeReturnPath('/admin.html#usuarios', ORIGIN), '/admin.html#usuarios');
  assert.equal(safeReturnPath('//evil.example.com', ORIGIN), null);
  assert.equal(safeReturnPath('/\\evil.example.com', ORIGIN), null);
  assert.equal(safeReturnPath('https://evil.example.com/', ORIGIN), null);
  assert.equal(safeReturnPath('/login.html?returnTo=/', ORIGIN), null);
  assert.equal(safeReturnPath(null, ORIGIN), null);
});

test('loginUrl keeps the return path only when it is useful', () => {
  assert.equal(loginUrl('/'), '/login.html');
  assert.equal(loginUrl('//evil.example.com'), '/login.html');
  assert.equal(loginUrl('/?sacola=1'), `/login.html?returnTo=${encodeURIComponent('/?sacola=1')}`);
});

test('after login every profile returns to the home page unless a valid return path exists', () => {
  assert.equal(postLoginPath(staffSession, null, ORIGIN), '/');
  assert.equal(postLoginPath(customerSession, null, ORIGIN), '/');
  assert.equal(postLoginPath(customerSession, '/drops.html?reservar=4', ORIGIN), '/drops.html?reservar=4');
  assert.equal(postLoginPath(staffSession, '/admin.html#perfis', ORIGIN), '/admin.html#perfis');
});

test('after login users are not sent to areas their profile cannot open', () => {
  assert.equal(postLoginPath(customerSession, '/admin.html', ORIGIN), '/');
  assert.equal(postLoginPath(staffWithoutPanel, '/admin.html', ORIGIN), '/');
  assert.equal(postLoginPath(staffSession, '/perfil.html', ORIGIN), '/');
});

test('only staff sessions with the panel permission can open the administration', () => {
  assert.equal(canOpenAdmin(staffSession), true);
  assert.equal(canOpenAdmin(staffWithoutPanel), false);
  assert.equal(canOpenAdmin(customerSession), false);
  assert.equal(canOpenAdmin(guestSession), false);
});

test('legacy role-only payloads still resolve the account type', () => {
  assert.equal(createSession({ role: 'admin' }).staff, true);
  assert.equal(createSession({ role: 'customer' }).customer, true);
});

function fakeLink() {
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
}

function render(session, pathname = '/', search = '') {
  const links = { account: fakeLink(), admin: fakeLink(), logout: fakeLink() };
  const selectors = {
    '[data-account-link]': [links.account],
    '[data-admin-link]': [links.admin],
    '[data-logout]': [links.logout],
  };
  const root = { querySelectorAll: (selector) => selectors[selector] ?? [] };
  renderNav(session, { root, location: { pathname, search, hash: '' } });
  return links;
}

test('guests see the unified login link with the current page as return path', () => {
  const links = render(guestSession, '/drops.html', '?reservar=2');
  assert.equal(links.account.hidden, false);
  assert.equal(links.account.textContent, 'Entrar');
  assert.equal(links.account.href, `/login.html?returnTo=${encodeURIComponent('/drops.html?reservar=2')}`);
  assert.equal(links.admin.hidden, true);
  assert.equal(links.logout.hidden, true);
});

test('customers see their account and no administration button', () => {
  const links = render(customerSession, '/perfil.html');
  assert.equal(links.account.textContent, 'Minha conta');
  assert.equal(links.account.href, '/perfil.html');
  assert.equal(links.account.classList.contains('is-current'), true);
  assert.equal(links.admin.hidden, true);
  assert.equal(links.logout.hidden, false);
});

test('staff see the administration button instead of the customer account', () => {
  const links = render(staffSession);
  assert.equal(links.account.hidden, true);
  assert.equal(links.admin.hidden, false);
  assert.equal(links.admin.href, '/admin.html');
  assert.equal(links.logout.hidden, false);
});

test('staff without the panel permission do not see the administration button', () => {
  const links = render(staffWithoutPanel);
  assert.equal(links.admin.hidden, true);
  assert.equal(links.logout.hidden, false);
});
