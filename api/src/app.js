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

app.use(cors());
app.use(express.json());
app.use(express.static(publicDirectory));

app.get('/docs.json', (req, res) => res.json(swaggerSpec));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(resolveSession);
authRoute(app);
app.use(authorizeApiRequest);
routes(app);

export default app;
