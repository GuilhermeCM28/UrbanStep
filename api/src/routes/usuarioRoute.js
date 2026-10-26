import controller from '../controllers/usuarioController.js';
import medidaController from '../controllers/medidaUsuarioController.js';
import trocaController from '../controllers/trocaController.js';

export default (app) => {
  app.get('/usuarios', controller.listar);
  app.get('/usuarios/:id', controller.buscarPorId);
  app.post('/usuarios', controller.criar);
  app.put('/usuarios/:id', controller.atualizar);
  app.delete('/usuarios/:id', controller.remover);

  app.get('/usuarios/:usuarioId/medidas', medidaController.buscar);
  app.put('/usuarios/:usuarioId/medidas', medidaController.salvar);
  app.delete('/usuarios/:usuarioId/medidas', medidaController.remover);
  app.get('/usuarios/:usuarioId/produtos-no-tamanho', medidaController.produtosNoTamanho);

  app.get('/usuarios/:usuarioId/troca-gratis', trocaController.trocaGratisDisponivel);
};
