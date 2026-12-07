import controller from '../auth/authController.js';

export default (app) => {
  app.post('/auth/login', controller.login);
  app.get('/auth/me', controller.currentUser);
  app.post('/auth/logout', controller.logout);
};
