import { SESSION_COOKIE, getSessionSecret, readSessionToken } from './session.js';
import { listarProgramasDoPerfil } from './permissionService.js';

const publicGetRoutes = [
  /^\/health$/,
  /^\/produtos(?:\/\d+)?$/,
  /^\/marcas$/,
  /^\/categorias$/,
  /^\/estoque(?:\/\d+)?$/,
  /^\/drops(?:\/\d+)?$/,
];

const normalizePath = (path) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

export const matchesRouteTemplate = (template, path) => {
  const templateParts = normalizePath(template).split('/').filter(Boolean);
  const pathParts = normalizePath(path).split('/').filter(Boolean);
  if (templateParts.length !== pathParts.length) return false;

  return templateParts.every((part, index) => (
    (part.startsWith('{') && part.endsWith('}'))
    || (part.startsWith(':') && part.length > 1)
    || part === pathParts[index]
  ));
};

const customerRequestWithinScope = ({ method, path, body, userId }) => {
  const userPath = path.match(/^\/usuarios\/(\d+)(?:\/|$)/);
  if (userPath && Number(userPath[1]) !== userId) return false;

  if (path === '/pedidos' && method === 'POST' && Number(body?.usuarioId) !== userId) return false;
  if (['/reservas', '/alertas'].includes(path)
    && method === 'POST'
    && body?.usuarioId !== undefined
    && body?.usuarioId !== null
    && Number(body.usuarioId) !== userId) {
    return false;
  }
  if (/^\/reservas\/\d+\/status$/.test(path)
    && method === 'PATCH'
    && body?.status !== 'cancelada') {
    return false;
  }
  return true;
};

export const resolveSession = (req, res, next) => {
  const cookie = req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const token = cookie?.slice(SESSION_COOKIE.length + 1);
  req.auth = token ? readSessionToken(token, getSessionSecret()) : null;
  next();
};

export const createAuthorizeApiRequest = (loadPrograms = listarProgramasDoPerfil) => async (req, res, next) => {
  const { method, path } = req;
  if (method === 'POST' && path === '/auth/login') return next();
  if (method === 'GET' && publicGetRoutes.some((route) => route.test(path))) return next();
  if (method === 'POST' && path === '/usuarios') return next();

  if (!req.auth) return res.status(401).json({ error: 'Autenticação necessária' });
  if (path === '/itens-salvos' || /^\/itens-salvos\/\d+$/.test(path)) {
    if (req.auth.accountType !== 'customer') {
      return res.status(403).json({ error: 'Esta operação é exclusiva para contas de cliente' });
    }
  }

  try {
    const profileCode = req.auth.profileCode ?? req.auth.role;
    const programs = await loadPrograms(profileCode, req.auth.id);
    const allowed = programs.some((program) => (
      program.tipo === 'backend'
      && program.metodo === method
      && matchesRouteTemplate(program.urlPrograma, path)
    ));
    if (!allowed) {
      return res.status(403).json({ error: 'Seu perfil não tem permissão para esta operação' });
    }

    if (req.auth.accountType === 'customer'
      && !customerRequestWithinScope({ method, path, body: req.body, userId: req.auth.id })) {
      return res.status(403).json({ error: 'Só é possível acessar dados da própria conta' });
    }
    return next();
  } catch (error) {
    console.error('Falha ao consultar permissões do perfil:', error);
    return res.status(500).json({ error: 'Não foi possível validar as permissões no momento' });
  }
};

export const authorizeApiRequest = createAuthorizeApiRequest();
