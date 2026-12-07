import { SESSION_COOKIE, getSessionSecret, readSessionToken } from './session.js';

const publicGetRoutes = [
  /^\/health$/,
  /^\/produtos(?:\/\d+)?$/,
  /^\/marcas$/,
  /^\/categorias$/,
  /^\/estoque(?:\/\d+)?$/,
  /^\/drops(?:\/\d+)?$/,
];

const customerRoute = (method, path, body, userId) => {
  if (path === '/itens-salvos') return ['GET', 'POST'].includes(method);
  if (/^\/itens-salvos\/\d+$/.test(path)) return method === 'DELETE';

  const userPath = path.match(/^\/usuarios\/(\d+)(?:\/(medidas|produtos-no-tamanho|troca-gratis))?$/);
  if (userPath && Number(userPath[1]) === userId) {
    if (!userPath[2]) return ['GET', 'PUT', 'DELETE'].includes(method);
    if (userPath[2] === 'medidas') return ['GET', 'PUT', 'DELETE'].includes(method);
    return method === 'GET';
  }

  if (path === '/pedidos') {
    if (method === 'GET') return true;
    return method === 'POST' && Number(body?.usuarioId) === userId;
  }
  if (/^\/pedidos\/\d+$/.test(path) && method === 'GET') return true;
  if (/^\/pedidos\/\d+\/itens$/.test(path) && method === 'GET') return true;
  if (/^\/itens-pedido\/\d+$/.test(path) && method === 'GET') return true;

  if (path === '/reservas') {
    if (method === 'GET') return true;
    return method === 'POST'
      && (body?.usuarioId === undefined
        || body?.usuarioId === null
        || Number(body.usuarioId) === userId);
  }
  if (/^\/reservas\/\d+$/.test(path)) return ['GET', 'PUT', 'DELETE'].includes(method);
  if (/^\/reservas\/\d+\/status$/.test(path)) {
    return method === 'PATCH' && body?.status === 'cancelada';
  }

  if (path === '/trocas') return ['GET', 'POST'].includes(method);
  if (/^\/trocas\/\d+$/.test(path)) return ['GET', 'PUT', 'DELETE'].includes(method);

  if (path === '/alertas') {
    if (method === 'GET') return true;
    return method === 'POST' && Number(body?.usuarioId) === userId;
  }
  if (path === '/alertas/disparaveis') return method === 'GET';
  if (/^\/alertas\/\d+$/.test(path)) return ['GET', 'PUT', 'DELETE'].includes(method);

  return false;
};

export const resolveSession = (req, res, next) => {
  const cookie = req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const token = cookie?.slice(SESSION_COOKIE.length + 1);
  req.auth = token ? readSessionToken(token, getSessionSecret()) : null;
  next();
};

export const authorizeApiRequest = (req, res, next) => {
  const { method, path } = req;
  if (method === 'GET' && publicGetRoutes.some((route) => route.test(path))) return next();
  if (method === 'POST' && path === '/usuarios') return next();

  if (!req.auth) return res.status(401).json({ error: 'Autenticação necessária' });
  if (path === '/itens-salvos' || /^\/itens-salvos\/\d+$/.test(path)) {
    if (req.auth.role !== 'customer') {
      return res.status(403).json({ error: 'Esta operação é exclusiva para contas de cliente' });
    }
  }
  if (req.auth.role === 'admin') return next();
  if (customerRoute(method, path, req.body, req.auth.id)) return next();
  return res.status(403).json({ error: 'Operação não autorizada para este usuário' });
};
