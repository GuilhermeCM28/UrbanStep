import assert from 'node:assert/strict';
import test from 'node:test';
import { Op } from 'sequelize';
import { sequelize } from '../src/config/database.js';
import controller from '../src/controllers/adminUsuarioController.js';
import {
  Perfil,
  Programa,
  ProgramaPerfil,
  ProgramaPerfilCatalogo,
  Usuario,
  UsuarioPrograma,
} from '../src/models/index.js';

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(value) {
    this.body = value;
    return this;
  },
});

const admin = { id: null, profileCode: 'admin', accountType: 'staff' };
const requiredPrograms = [
  { id: 1, codigo: 'backend:GET:/auth/me', nomePrograma: 'Sessão', tipo: 'backend' },
  { id: 2, codigo: 'backend:GET:/auth/permissions', nomePrograma: 'Permissões', tipo: 'backend' },
  { id: 3, codigo: 'backend:POST:/auth/logout', nomePrograma: 'Sair', tipo: 'backend' },
];
const customerProgram = {
  id: 4,
  codigo: 'backend:GET:/pedidos',
  nomePrograma: 'Listar pedidos',
  tipo: 'backend',
};
const nonCustomerProgram = {
  id: 5,
  codigo: 'backend:POST:/produtos',
  nomePrograma: 'Criar produto',
  tipo: 'backend',
};

test('user permission management is restricted to the configured administrator session', async () => {
  const res = response();
  await controller.listarUsuarios({
    auth: { id: 14, profileCode: 'admin', accountType: 'staff' },
  }, res);

  assert.equal(res.statusCode, 403);
  assert.match(res.body.error, /administrador principal/);
});

test('user list exposes profiles and intersects individual permissions with profile permissions', async () => {
  const originalCatalogFindAll = ProgramaPerfilCatalogo.findAll;
  const originalProgramFindAll = Programa.findAll;
  const originalUserFindAll = Usuario.findAll;
  const catalog = [...requiredPrograms, customerProgram];
  ProgramaPerfilCatalogo.findAll = async () => catalog.map((program) => ({ programaId: program.id }));
  Programa.findAll = async () => catalog;
  Usuario.findAll = async (options) => {
    assert.equal(options.include[0].where, undefined);
    return [{
      id: 12,
      nome: 'Cliente',
      email: 'cliente@example.com',
      senhaHash: 'must-not-leak',
      permissoesPersonalizadas: true,
      perfil: {
        codigo: 'customer',
        nomePerfil: 'Cliente',
        tipoPerfil: 'customer',
        programas: [...requiredPrograms],
      },
      programas: [...requiredPrograms, customerProgram, nonCustomerProgram],
    }, {
      id: 13,
      nome: 'Equipe',
      email: 'equipe@example.com',
      permissoesPersonalizadas: true,
      perfil: {
        codigo: 'catalog_manager',
        nomePerfil: 'Gerente de catálogo',
        tipoPerfil: 'staff',
        programas: [nonCustomerProgram],
      },
      programas: [nonCustomerProgram],
    }];
  };

  try {
    const res = response();
    await controller.listarUsuarios({ auth: admin }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.users.length, 2);
    assert.equal(res.body.users[0].profileCode, 'customer');
    assert.deepEqual(res.body.users[0].profileProgramCodes, requiredPrograms.map((program) => program.codigo));
    assert.deepEqual(
      res.body.users[0].programs.map((program) => program.codigo),
      requiredPrograms.map((program) => program.codigo),
    );
    assert.equal(res.body.users[1].profileType, 'staff');
    assert.deepEqual(res.body.users[1].programs.map((program) => program.codigo), [nonCustomerProgram.codigo]);
    assert.equal(JSON.stringify(res.body).includes('must-not-leak'), false);
  } finally {
    ProgramaPerfilCatalogo.findAll = originalCatalogFindAll;
    Programa.findAll = originalProgramFindAll;
    Usuario.findAll = originalUserFindAll;
  }
});

test('permission updates store selected profile-allowed programs and retain session capabilities', async () => {
  const originalCatalogFindAll = ProgramaPerfilCatalogo.findAll;
  const originalProgramFindAll = Programa.findAll;
  const originalProfileFindByPk = Perfil.findByPk;
  const originalProfilePermissionsFindAll = ProgramaPerfil.findAll;
  const originalUserFindByPk = Usuario.findByPk;
  const originalPermissionDestroy = UsuarioPrograma.destroy;
  const originalPermissionBulkCreate = UsuarioPrograma.bulkCreate;
  const originalTransaction = sequelize.transaction;
  const catalog = [...requiredPrograms, customerProgram];
  let storedPermissions;
  let personalizedFlag;

  ProgramaPerfilCatalogo.findAll = async () => catalog.map((program) => ({ programaId: program.id }));
  Programa.findAll = async (options) => {
    const ids = options.where.id[Op.in];
    return catalog.filter((program) => ids.includes(program.id));
  };
  Perfil.findByPk = async () => ({ tipoPerfil: 'customer' });
  ProgramaPerfil.findAll = async () => catalog.map((program) => ({ programaId: program.id }));
  Usuario.findByPk = async () => ({
    id: 12,
    perfilId: 2,
    update: async (data) => {
      personalizedFlag = data.permissoesPersonalizadas;
    },
  });
  UsuarioPrograma.destroy = async () => {};
  UsuarioPrograma.bulkCreate = async (rows) => {
    storedPermissions = rows;
  };
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });

  try {
    const res = response();
    await controller.atualizarPermissoes({
      auth: admin,
      params: { id: '12' },
      body: { programCodes: [customerProgram.codigo] },
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(personalizedFlag, true);
    assert.deepEqual(res.body.programCodes, [
      customerProgram.codigo,
      ...requiredPrograms.map((program) => program.codigo),
    ]);
    assert.equal(storedPermissions.length, 4);
    assert.equal(storedPermissions.every((permission) => permission.usuarioId === 12), true);
  } finally {
    ProgramaPerfilCatalogo.findAll = originalCatalogFindAll;
    Programa.findAll = originalProgramFindAll;
    Perfil.findByPk = originalProfileFindByPk;
    ProgramaPerfil.findAll = originalProfilePermissionsFindAll;
    Usuario.findByPk = originalUserFindByPk;
    UsuarioPrograma.destroy = originalPermissionDestroy;
    UsuarioPrograma.bulkCreate = originalPermissionBulkCreate;
    sequelize.transaction = originalTransaction;
  }
});

test('permission updates cannot grant a program removed from the assigned profile', async () => {
  const originalCatalogFindAll = ProgramaPerfilCatalogo.findAll;
  const originalProgramFindAll = Programa.findAll;
  const originalProfileFindByPk = Perfil.findByPk;
  const originalProfilePermissionsFindAll = ProgramaPerfil.findAll;
  const originalUserFindByPk = Usuario.findByPk;
  const originalTransaction = sequelize.transaction;
  const catalog = [...requiredPrograms, customerProgram];
  ProgramaPerfilCatalogo.findAll = async () => catalog.map((program) => ({ programaId: program.id }));
  Programa.findAll = async () => catalog;
  Perfil.findByPk = async () => ({ tipoPerfil: 'customer' });
  ProgramaPerfil.findAll = async () => requiredPrograms.map((program) => ({ programaId: program.id }));
  Usuario.findByPk = async () => ({ id: 12, perfilId: 2 });
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });

  try {
    const res = response();
    await controller.atualizarPermissoes({
      auth: admin,
      params: { id: '12' },
      body: { programCodes: [customerProgram.codigo] },
    }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /permitidas pelo perfil/);
  } finally {
    ProgramaPerfilCatalogo.findAll = originalCatalogFindAll;
    Programa.findAll = originalProgramFindAll;
    Perfil.findByPk = originalProfileFindByPk;
    ProgramaPerfil.findAll = originalProfilePermissionsFindAll;
    Usuario.findByPk = originalUserFindByPk;
    sequelize.transaction = originalTransaction;
  }
});
