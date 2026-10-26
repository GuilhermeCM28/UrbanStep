import controller from '../controllers/pedidoController.js';
import itemController from '../controllers/itemPedidoController.js';

export default (app) => {
  app.get('/pedidos', controller.listar);
  app.get('/pedidos/:id', controller.buscarPorId);
  app.post('/pedidos', controller.criar);
  app.patch('/pedidos/:id/status', controller.atualizarStatus);

  app.get('/pedidos/:pedidoId/itens', itemController.listarPorPedido);
  app.get('/itens-pedido/:id', itemController.buscarPorId);
};
