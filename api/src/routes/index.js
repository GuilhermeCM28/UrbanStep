import usuarioRoute from './usuarioRoute.js';
import marcaRoute from './marcaRoute.js';
import categoriaRoute from './categoriaRoute.js';
import produtoRoute from './produtoRoute.js';
import estoqueRoute from './estoqueRoute.js';
import pedidoRoute from './pedidoRoute.js';
import dropRoute from './dropRoute.js';
import reservaRoute from './reservaRoute.js';
import trocaRoute from './trocaRoute.js';
import alertaRoute from './alertaRoute.js';
import itemSalvoRoute from './itemSalvoRoute.js';
import imagemProdutoRoute from './imagemProdutoRoute.js';
import adminUsuarioRoute from './adminUsuarioRoute.js';
import adminPerfilRoute from './adminPerfilRoute.js';

export default (app) => {
  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  usuarioRoute(app);
  marcaRoute(app);
  categoriaRoute(app);
  produtoRoute(app);
  estoqueRoute(app);
  pedidoRoute(app);
  dropRoute(app);
  reservaRoute(app);
  trocaRoute(app);
  alertaRoute(app);
  itemSalvoRoute(app);
  imagemProdutoRoute(app);
  adminUsuarioRoute(app);
  adminPerfilRoute(app);
};
