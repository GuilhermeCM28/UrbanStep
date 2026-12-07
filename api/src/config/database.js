import { Sequelize } from 'sequelize';
import pg from 'pg';

const sslCa = process.env.DB_SSL_CA?.replace(/\\n/g, '\n');
const ssl = process.env.DB_SSL === 'true'
  ? { rejectUnauthorized: true, ...(sslCa ? { ca: sslCa } : {}) }
  : undefined;
const options = {
  dialect: 'postgres',
  dialectModule: pg,
  logging: false,
  timezone: 'America/Sao_Paulo',
  dialectOptions: ssl ? { ssl } : {},
  pool: {
    max: Number(process.env.DB_POOL_MAX) || 5,
    min: 0,
  },
  define: {
    underscored: true,
    freezeTableName: true,
    timestamps: false,
  },
};

export const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, options)
  : new Sequelize(
      process.env.DB_NAME,
      process.env.DB_USER,
      process.env.DB_PASSWORD,
      {
        ...options,
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT) || 5432,
      }
    );
