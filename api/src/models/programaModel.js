import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Programa = sequelize.define('Programa', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'id_programa' },
  codigo: { type: DataTypes.STRING(180), allowNull: false, unique: true },
  nomePrograma: { type: DataTypes.STRING(150), allowNull: false, field: 'nome_programa' },
  urlPrograma: { type: DataTypes.STRING(255), allowNull: false, field: 'url_programa' },
  metodo: { type: DataTypes.STRING(10), allowNull: false },
  tipo: { type: DataTypes.STRING(20), allowNull: false },
  modulo: { type: DataTypes.STRING(80), allowNull: false },
  descricao: { type: DataTypes.TEXT },
}, {
  tableName: 'programas',
});

export default Programa;
