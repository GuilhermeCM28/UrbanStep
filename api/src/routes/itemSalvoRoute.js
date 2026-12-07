import controller from '../controllers/itemSalvoController.js';

export default (app) => {
  app.get('/itens-salvos', controller.listar);
  app.post('/itens-salvos', controller.salvar);
  app.delete('/itens-salvos/:produtoId', controller.remover);
};
