import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Perfil = sequelize.define('Perfil', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'id_perfil' },
  codigo: { type: DataTypes.STRING(60), allowNull: false, unique: true },
  nomePerfil: { type: DataTypes.STRING(100), allowNull: false, field: 'nome_perfil' },
  tipoPerfil: { type: DataTypes.STRING(20), allowNull: false, field: 'tipo_perfil' },
  descricao: { type: DataTypes.TEXT },
}, {
  tableName: 'perfis',
});

export default Perfil;
