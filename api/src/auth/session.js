import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'urbanstep_session';
export const SESSION_DURATION_SECONDS = 60 * 60 * 8;

export const createSessionToken = (user, secret, now = Date.now()) => {
  const payload = {
    id: user.id ?? null,
    email: user.email,
    nome: user.nome,
    role: user.role,
    profileCode: user.profileCode ?? user.role,
    accountType: user.accountType ?? (user.role === 'customer' ? 'customer' : 'staff'),
    expiresAt: Math.floor(now / 1000) + SESSION_DURATION_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  return `${encodedPayload}.${signature}`;
};

export const readSessionToken = (token, secret, now = Date.now()) => {
  if (!secret || typeof token !== 'string') return null;

  const [encodedPayload, signature, extra] = token.split('.');
  if (!encodedPayload || !signature || extra !== undefined) return null;

  const expected = createHmac('sha256', secret).update(encodedPayload).digest();
  let actual;
  try {
    actual = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!payload.email || !payload.nome || !['admin', 'customer'].includes(payload.role)) return null;
    if (!Number.isInteger(payload.expiresAt) || payload.expiresAt <= Math.floor(now / 1000)) return null;
    if (payload.role === 'customer' && !Number.isInteger(payload.id)) return null;
    const profileCode = payload.profileCode ?? payload.role;
    const accountType = payload.accountType ?? (payload.role === 'customer' ? 'customer' : 'staff');
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(profileCode)) return null;
    if (!['customer', 'staff'].includes(accountType)) return null;
    return {
      id: payload.id,
      email: payload.email,
      nome: payload.nome,
      role: payload.role,
      profileCode,
      accountType,
    };
  } catch {
    return null;
  }
};

export const getSessionSecret = () => {
  const secret = process.env.SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
};

export const sessionCookie = (value, maxAge) => {
  const attributes = [
    `${SESSION_COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
  ];
  if (process.env.NODE_ENV === 'production') attributes.push('Secure');
  return attributes.join('; ');
};
