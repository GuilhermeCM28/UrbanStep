import controller from '../controllers/trocaController.js';

export default (app) => {
  app.get('/trocas', controller.listar);
  app.get('/trocas/:id', controller.buscarPorId);
  app.post('/trocas', controller.criar);
  app.put('/trocas/:id', controller.atualizar);
  app.patch('/trocas/:id/status', controller.atualizarStatus);
  app.delete('/trocas/:id', controller.remover);
};
