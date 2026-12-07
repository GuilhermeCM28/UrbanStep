import { Perfil, Programa, Usuario } from '../models/index.js';

const PROGRAM_ATTRIBUTES = ['codigo', 'nomePrograma', 'urlPrograma', 'metodo', 'tipo', 'modulo', 'descricao'];

export const listarProgramasDoPerfil = async (profileCode, userId = null) => {
  if (Number.isInteger(userId)) {
    const usuario = await Usuario.findByPk(userId, {
      attributes: ['id', 'permissoesPersonalizadas'],
      include: [
        {
          model: Programa,
          as: 'programas',
          attributes: PROGRAM_ATTRIBUTES,
          through: { attributes: [] },
        },
        {
          association: 'perfil',
          attributes: ['codigo'],
        },
      ],
    });
    if (!usuario) return [];
    if (usuario.permissoesPersonalizadas) return usuario.programas ?? [];
    profileCode = usuario.perfil?.codigo;
  }

  const perfil = await Perfil.findOne({
    where: { codigo: profileCode },
    attributes: ['id'],
    include: [{
      model: Programa,
      as: 'programas',
      attributes: PROGRAM_ATTRIBUTES,
      through: { attributes: [] },
    }],
  });
  return perfil?.programas ?? [];
};
