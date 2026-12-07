import { sequelize } from '../config/database.js';
import { Drop, Produto } from '../models/index.js';
import { criarCrudController } from '../utils/crudController.js';

const reservasAtivas = sequelize.literal(
  `(SELECT COUNT(*)::int FROM reservas r WHERE r.drop_id = "Drop".id AND r.status <> 'cancelada')`
);

export default criarCrudController(Drop, {
  campos: ['produtoId', 'inicioReservas', 'dataLancamento', 'quantidadeTotal'],
  obrigatorios: ['produtoId', 'inicioReservas', 'dataLancamento', 'quantidadeTotal'],
  filtros: ['produtoId'],
  consulta: {
    attributes: { include: [[reservasAtivas, 'reservasAtivas']] },
    include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome', 'imagemUrl'] }],
  },
  naoEncontrado: 'Drop não encontrado',
});
