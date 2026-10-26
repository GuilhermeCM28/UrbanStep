import { Sequelize } from 'sequelize';

export const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 5432,
    dialect: 'postgres',
    logging: false,
    // As colunas TIMESTAMP do banco não guardam fuso: lemos e gravamos em horário de Brasília
    timezone: 'America/Sao_Paulo',
    define: {
      // Atributos em camelCase (marcaId) viram colunas snake_case (marca_id)
      underscored: true,
      freezeTableName: true,
      timestamps: false,
    },
  }
);
