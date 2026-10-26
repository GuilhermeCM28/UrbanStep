import controller from '../controllers/reservaController.js';

export default (app) => {
  app.get('/reservas', controller.listar);
  app.get('/reservas/:id', controller.buscarPorId);
  app.post('/reservas', controller.criar);
  app.put('/reservas/:id', controller.atualizar);
  app.patch('/reservas/:id/status', controller.atualizarStatus);
  app.delete('/reservas/:id', controller.remover);
};
