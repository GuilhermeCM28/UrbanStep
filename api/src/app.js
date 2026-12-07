import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { fileURLToPath } from 'node:url';
import authRoute from './routes/authRoute.js';
import { authorizeApiRequest, resolveSession } from './auth/middleware.js';
import routes from './routes/index.js';

const swaggerSpec = YAML.parse(fs.readFileSync(new URL('./docs/swagger.yaml', import.meta.url), 'utf8'));
const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));

const app = express();

// Páginas antigas foram unificadas: login em /login.html e administração em /admin.html.
// Os mesmos redirecionamentos estão em vercel.json para a publicação na Vercel.
export const LEGACY_PAGE_REDIRECTS = {
  '/admin-profile.html': '/admin.html#usuarios',
  '/admin-profiles.html': '/admin.html#perfis',
};

app.use(cors());
app.use(express.json());
for (const [from, to] of Object.entries(LEGACY_PAGE_REDIRECTS)) {
  app.get(from, (req, res) => res.redirect(301, to));
}
app.use(express.static(publicDirectory));

app.get('/docs.json', (req, res) => res.json(swaggerSpec));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(resolveSession);
app.use(authorizeApiRequest);
authRoute(app);
routes(app);

export default app;
