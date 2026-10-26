import { Marca } from '../models/index.js';
import { criarCrudController } from '../utils/crudController.js';

export default criarCrudController(Marca, {
  campos: ['nome'],
  obrigatorios: ['nome'],
  naoEncontrado: 'Marca não encontrada',
});
