import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const ProgramaPerfil = sequelize.define('ProgramaPerfil', {
  perfilId: { type: DataTypes.INTEGER, primaryKey: true, field: 'id_perfil' },
  programaId: { type: DataTypes.INTEGER, primaryKey: true, field: 'id_programa' },
}, {
  tableName: 'programa_perfil',
});

export default ProgramaPerfil;
