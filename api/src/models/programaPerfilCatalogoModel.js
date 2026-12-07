import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const ProgramaPerfilCatalogo = sequelize.define('ProgramaPerfilCatalogo', {
  tipoPerfil: { type: DataTypes.STRING(20), primaryKey: true, field: 'tipo_perfil' },
  programaId: { type: DataTypes.INTEGER, primaryKey: true, field: 'id_programa' },
}, {
  tableName: 'programa_perfil_catalogo',
});

export default ProgramaPerfilCatalogo;
