import bcrypt from 'bcryptjs';
import { col, fn, where } from 'sequelize';
import { Usuario } from '../models/index.js';
import { tratarErro } from '../utils/tratarErro.js';
import { createSessionToken, getSessionSecret, SESSION_DURATION_SECONDS, sessionCookie } from './session.js';

let adminPasswordHash;

const setSession = (res, user) => {
  const secret = getSessionSecret();
  const token = createSessionToken(user, secret);
  res.setHeader('Set-Cookie', sessionCookie(token, SESSION_DURATION_SECONDS));
};

const login = async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = req.body?.senha;
  if (!email || typeof password !== 'string' || password.length === 0) {
    return res.status(400).json({ error: 'E-mail e senha são obrigatórios' });
  }

  const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const configuredAdminPassword = process.env.ADMIN_PASSWORD;
  if (!configuredAdminEmail || !configuredAdminPassword || !getSessionSecret()) {
    return res.status(503).json({ error: 'Autenticação não configurada no servidor' });
  }

  try {
    if (email === configuredAdminEmail) {
      adminPasswordHash ??= await bcrypt.hash(configuredAdminPassword, 12);
      if (!(await bcrypt.compare(password, adminPasswordHash))) {
        return res.status(401).json({ error: 'E-mail ou senha inválidos' });
      }

      const admin = {
        id: null,
        email: configuredAdminEmail,
        nome: 'Administrador',
        role: 'admin',
        profileCode: 'admin',
        accountType: 'staff',
      };
      setSession(res, admin);
      return res.json(admin);
    }

    const usuario = await Usuario.findOne({
      where: where(fn('LOWER', col('email')), email),
      include: [{ association: 'perfil', attributes: ['codigo', 'tipoPerfil'] }],
    });
    if (!usuario || !(await bcrypt.compare(password, usuario.senhaHash))) {
      return res.status(401).json({ error: 'E-mail ou senha inválidos' });
    }
    if (!usuario.perfil) {
      return res.status(503).json({ error: 'O perfil da conta não está configurado' });
    }

    const authenticatedUser = {
      id: usuario.id,
      email: usuario.email,
      nome: usuario.nome,
      role: usuario.perfil.tipoPerfil === 'customer' ? 'customer' : 'admin',
      profileCode: usuario.perfil.codigo,
      accountType: usuario.perfil.tipoPerfil,
    };
    setSession(res, authenticatedUser);
    return res.json(authenticatedUser);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const currentUser = (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Autenticação necessária' });
  return res.json(req.auth);
};

const logout = (req, res) => {
  res.setHeader('Set-Cookie', sessionCookie('', 0));
  return res.status(204).send();
};

export default { login, currentUser, logout };
