import controller from '../controllers/adminUsuarioController.js';

export default (app) => {
  app.get('/admin/users', controller.listarUsuarios);
  app.put('/admin/users/:id/permissions', controller.atualizarPermissoes);
};
