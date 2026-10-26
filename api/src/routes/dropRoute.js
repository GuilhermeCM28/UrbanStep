import controller from '../controllers/dropController.js';

export default (app) => {
  app.get('/drops', controller.listar);
  app.get('/drops/:id', controller.buscarPorId);
  app.post('/drops', controller.criar);
  app.put('/drops/:id', controller.atualizar);
  app.delete('/drops/:id', controller.remover);
};
