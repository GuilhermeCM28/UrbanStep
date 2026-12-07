import { Perfil, Programa } from '../models/index.js';

export const listarProgramasDoPerfil = async (profileCode) => {
  const perfil = await Perfil.findOne({
    where: { codigo: profileCode },
    attributes: ['id'],
    include: [{
      model: Programa,
      as: 'programas',
      attributes: ['codigo', 'nomePrograma', 'urlPrograma', 'metodo', 'tipo', 'modulo', 'descricao'],
      through: { attributes: [] },
    }],
  });
  return perfil?.programas ?? [];
};
