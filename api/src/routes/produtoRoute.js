import controller from '../controllers/produtoController.js';

export default (app) => {
  app.get('/produtos', controller.listar);
  app.get('/produtos/:id', controller.buscarPorId);
  app.post('/produtos', controller.criar);
  app.put('/produtos/:id', controller.atualizar);
  app.delete('/produtos/:id', controller.remover);
};
