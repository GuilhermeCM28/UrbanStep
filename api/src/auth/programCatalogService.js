import { Op } from 'sequelize';
import { Programa, ProgramaPerfilCatalogo } from '../models/index.js';

export const PROGRAM_ATTRIBUTES = [
  'id',
  'codigo',
  'nomePrograma',
  'urlPrograma',
  'metodo',
  'tipo',
  'modulo',
  'descricao',
];

export const listarCatalogoDeProgramas = async (tipoPerfil, transaction) => {
  const options = {
    where: { tipoPerfil },
    attributes: ['programaId'],
  };
  if (transaction) options.transaction = transaction;

  const entradas = await ProgramaPerfilCatalogo.findAll(options);
  const ids = entradas.map((entrada) => entrada.programaId);
  if (!ids.length) return [];

  const programaOptions = {
    where: { id: { [Op.in]: ids } },
    attributes: PROGRAM_ATTRIBUTES,
    order: [['modulo', 'ASC'], ['nomePrograma', 'ASC']],
  };
  if (transaction) programaOptions.transaction = transaction;
  return Programa.findAll(programaOptions);
};
