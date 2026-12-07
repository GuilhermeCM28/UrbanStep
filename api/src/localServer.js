import app from './app.js';
import { sequelize } from './config/database.js';

const PORT = Number(process.env.API_PORT) || 3333;

try {
  await sequelize.authenticate();
  console.log('Conectado ao banco');
} catch (error) {
  console.error('Falha ao conectar no banco:', error.message);
  process.exit(1);
}

app.listen(PORT, () => console.log(`API rodando na porta ${PORT}`));
