import controller from '../auth/authController.js';
import permissionController from '../auth/permissionController.js';

export default (app) => {
  app.post('/auth/login', controller.login);
  app.get('/auth/me', controller.currentUser);
  app.get('/auth/permissions', permissionController.listarDoUsuarioAtual);
  app.post('/auth/logout', controller.logout);
};
