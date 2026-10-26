import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Marca = sequelize.define('Marca', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nome: { type: DataTypes.STRING(60), allowNull: false, unique: true },
}, {
  tableName: 'marcas',
});

export default Marca;
