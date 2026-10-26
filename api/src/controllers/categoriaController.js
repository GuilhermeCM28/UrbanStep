import { Categoria } from '../models/index.js';
import { criarCrudController } from '../utils/crudController.js';

export default criarCrudController(Categoria, {
  campos: ['nome'],
  obrigatorios: ['nome'],
  naoEncontrado: 'Categoria não encontrada',
});
