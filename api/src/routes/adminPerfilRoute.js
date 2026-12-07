import controller from '../controllers/adminPerfilController.js';

export default (app) => {
  app.get('/admin/profiles', controller.listarPerfis);
  app.get('/admin/profiles/:code', controller.detalharPerfil);
  app.put('/admin/profiles/:code/permissions', controller.atualizarPermissoes);
};
