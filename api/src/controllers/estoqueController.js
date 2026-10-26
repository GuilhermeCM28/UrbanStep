import { Estoque, Produto } from '../models/index.js';
import { criarCrudController } from '../utils/crudController.js';

export default criarCrudController(Estoque, {
  campos: ['produtoId', 'tamanho', 'quantidade'],
  obrigatorios: ['produtoId', 'tamanho'],
  filtros: ['produtoId', 'tamanho'],
  consulta: { include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome'] }] },
  naoEncontrado: 'Item de estoque não encontrado',
});
