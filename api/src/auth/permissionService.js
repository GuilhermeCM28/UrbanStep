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
          include: [{
            model: Programa,
            as: 'programas',
            attributes: PROGRAM_ATTRIBUTES,
            through: { attributes: [] },
          }],
        },
      ],
    });
    if (!usuario?.perfil) return [];
    const profilePrograms = usuario.perfil.programas ?? [];
    if (!usuario.permissoesPersonalizadas) return profilePrograms;

    const profileCodes = new Set(profilePrograms.map((program) => program.codigo));
    return (usuario.programas ?? []).filter((program) => profileCodes.has(program.codigo));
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
