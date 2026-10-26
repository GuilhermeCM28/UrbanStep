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
    timezone: 'America/Sao_Paulo',
    define: {
      underscored: true,
      freezeTableName: true,
      timestamps: false,
    },
  }
);
