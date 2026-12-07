// Sessão e permissões do usuário logado. O login é único para todos os perfis;
// o que muda é o que cada página exibe de acordo com o tipo de conta e as permissões.
import { api } from './http.js';

export const PERMISSIONS = Object.freeze({
  adminPanel: 'frontend:admin.panel',
  adminUsers: 'frontend:admin.users',
  adminProfiles: 'frontend:admin.profiles',
  customerProfile: 'frontend:customer.profile',
  saveProduct: 'frontend:customer.save-product',
  reserveDrop: 'frontend:customer.reserve-drop',
  createProduct: 'frontend:catalog.product.create',
  createDrop: 'frontend:drops.create',
});

export const LOGIN_PATH = '/login.html';
export const HOME_PATH = '/';

export const isStaff = (user) => user?.accountType === 'staff'
  || (!user?.accountType && user?.role === 'admin');

export const isCustomer = (user) => user?.accountType === 'customer'
  || (!user?.accountType && user?.role === 'customer');

export function createSession(user = null, programs = []) {
  const permissions = new Set((programs ?? []).map((program) => program.codigo));
  return {
    user,
    programs: programs ?? [],
    permissions,
    authenticated: Boolean(user),
    staff: isStaff(user),
    customer: isCustomer(user),
    can: (code) => permissions.has(code),
  };
}

export const GUEST_SESSION = createSession();

export const canOpenAdmin = (session) => session.staff && session.can(PERMISSIONS.adminPanel);

// Aceita apenas caminhos internos ("/drops.html?x=1"), nunca URLs externas ou "//host".
export function safeReturnPath(raw, origin = 'http://localhost') {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return null;
  }
  let destination;
  try {
    destination = new URL(raw, origin);
  } catch {
    return null;
  }
  if (destination.origin !== new URL(origin).origin) return null;
  if (destination.pathname === LOGIN_PATH) return null;
  return `${destination.pathname}${destination.search}${destination.hash}`;
}

export function loginUrl(returnTo) {
  const safe = safeReturnPath(returnTo);
  return safe && safe !== HOME_PATH
    ? `${LOGIN_PATH}?returnTo=${encodeURIComponent(safe)}`
    : LOGIN_PATH;
}

export function currentPath() {
  const { pathname, search, hash } = window.location;
  return `${pathname}${search}${hash}`;
}

export function redirectToLogin(returnTo = currentPath()) {
  window.location.assign(loginUrl(returnTo));
}

// Destino após o login: a página de origem (quando segura) ou a página inicial,
// que se adapta ao perfil (cliente vê "Minha conta", equipe vê "Administração").
export function postLoginPath(session, rawReturnTo, origin) {
  const returnTo = safeReturnPath(rawReturnTo, origin);
  if (!returnTo) return HOME_PATH;
  const pathname = returnTo.split(/[?#]/)[0];
  if (pathname === '/admin.html' && !canOpenAdmin(session)) return HOME_PATH;
  if (pathname === '/perfil.html' && !session.customer) return HOME_PATH;
  return returnTo;
}

async function fetchSession() {
  let user;
  try {
    user = await api('/auth/me');
  } catch (error) {
    if (error.status === 401) return GUEST_SESSION;
    throw error;
  }
  const programs = await api('/auth/permissions');
  return createSession(user, programs);
}

let sessionPromise = null;

export function loadSession({ refresh = false } = {}) {
  if (!sessionPromise || refresh) sessionPromise = fetchSession();
  return sessionPromise;
}

export async function login(credentials) {
  await api('/auth/login', { method: 'POST', body: JSON.stringify(credentials) });
  return loadSession({ refresh: true });
}

export async function logout({ redirectTo = HOME_PATH } = {}) {
  await api('/auth/logout', { method: 'POST' });
  sessionPromise = Promise.resolve(GUEST_SESSION);
  if (redirectTo) window.location.assign(redirectTo);
}
