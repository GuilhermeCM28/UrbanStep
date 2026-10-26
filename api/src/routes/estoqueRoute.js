import controller from '../controllers/estoqueController.js';

export default (app) => {
  app.get('/estoque', controller.listar);
  app.get('/estoque/:id', controller.buscarPorId);
  app.post('/estoque', controller.criar);
  app.put('/estoque/:id', controller.atualizar);
  app.delete('/estoque/:id', controller.remover);
};
