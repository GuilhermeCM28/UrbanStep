import controller from '../controllers/alertaController.js';

export default (app) => {
  app.get('/alertas/disparaveis', controller.disparaveis);

  app.get('/alertas', controller.listar);
  app.get('/alertas/:id', controller.buscarPorId);
  app.post('/alertas', controller.criar);
  app.put('/alertas/:id', controller.atualizar);
  app.delete('/alertas/:id', controller.remover);
};
