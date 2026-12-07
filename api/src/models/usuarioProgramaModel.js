import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const UsuarioPrograma = sequelize.define('UsuarioPrograma', {
  usuarioId: { type: DataTypes.INTEGER, primaryKey: true, field: 'usuario_id' },
  programaId: { type: DataTypes.INTEGER, primaryKey: true, field: 'id_programa' },
}, {
  tableName: 'usuario_programa',
});

export default UsuarioPrograma;
