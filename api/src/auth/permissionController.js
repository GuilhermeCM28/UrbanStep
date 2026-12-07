import { listarProgramasDoPerfil } from './permissionService.js';
import { tratarErro } from '../utils/tratarErro.js';

const listarDoUsuarioAtual = async (req, res) => {
  if (!req.auth) return res.status(401).json({ error: 'Autenticação necessária' });

  try {
    const profileCode = req.auth.profileCode ?? req.auth.role;
    const programas = await listarProgramasDoPerfil(profileCode, req.auth.id);
    return res.json(programas);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { listarDoUsuarioAtual };
