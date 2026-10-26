import controller from '../controllers/marcaController.js';

export default (app) => {
  app.get('/marcas', controller.listar);
  app.get('/marcas/:id', controller.buscarPorId);
  app.post('/marcas', controller.criar);
  app.put('/marcas/:id', controller.atualizar);
  app.delete('/marcas/:id', controller.remover);
};
