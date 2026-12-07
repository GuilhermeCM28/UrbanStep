import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionToken, readSessionToken } from '../src/auth/session.js';

const secret = 'a-session-secret-with-at-least-32-characters';

test('session tokens preserve configurable profile codes and account types', () => {
  const token = createSessionToken({
    id: null,
    email: 'staff@example.com',
    nome: 'Atendente',
    role: 'admin',
    profileCode: 'support_staff',
    accountType: 'staff',
  }, secret);

  assert.deepEqual(readSessionToken(token, secret), {
    id: null,
    email: 'staff@example.com',
    nome: 'Atendente',
    role: 'admin',
    profileCode: 'support_staff',
    accountType: 'staff',
  });
});

test('session tokens retain compatibility with existing role-only payloads', () => {
  const token = createSessionToken({
    id: 8,
    email: 'customer@example.com',
    nome: 'Cliente',
    role: 'customer',
  }, secret);

  assert.deepEqual(readSessionToken(token, secret), {
    id: 8,
    email: 'customer@example.com',
    nome: 'Cliente',
    role: 'customer',
    profileCode: 'customer',
    accountType: 'customer',
  });
});
