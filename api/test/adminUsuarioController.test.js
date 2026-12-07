import assert from 'node:assert/strict';
import test from 'node:test';
import { Op } from 'sequelize';
import { sequelize } from '../src/config/database.js';
import controller from '../src/controllers/adminUsuarioController.js';
import { Perfil, Programa, Usuario, UsuarioPrograma } from '../src/models/index.js';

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

test('user permission management is restricted to the configured administrator session', async () => {
  const res = response();
  await controller.listarUsuarios({
    auth: { id: 14, profileCode: 'admin', accountType: 'staff' },
  }, res);

  assert.equal(res.statusCode, 403);
  assert.match(res.body.error, /administrador principal/);
});

test('user list returns effective account permissions without password data', async () => {
  const originalProfileFindOne = Perfil.findOne;
  const originalUserFindAll = Usuario.findAll;
  const catalog = [...requiredPrograms, {
    id: 4,
    codigo: 'backend:GET:/pedidos',
    nomePrograma: 'Listar pedidos',
    tipo: 'backend',
  }];
  Perfil.findOne = async () => ({ programas: catalog });
  Usuario.findAll = async () => [{
    id: 12,
    nome: 'Cliente',
    email: 'cliente@example.com',
    senhaHash: 'must-not-leak',
    permissoesPersonalizadas: true,
    perfil: { codigo: 'customer', nomePerfil: 'Cliente', programas: catalog },
    programas: [catalog[0], catalog[1], catalog[2], catalog[3]],
  }];

  try {
    const res = response();
    await controller.listarUsuarios({ auth: admin }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.users.length, 1);
    assert.deepEqual(res.body.users[0].programs.map((program) => program.codigo), catalog.map((program) => program.codigo));
    assert.equal(JSON.stringify(res.body).includes('must-not-leak'), false);
  } finally {
    Perfil.findOne = originalProfileFindOne;
    Usuario.findAll = originalUserFindAll;
  }
});

test('permission updates store only selected customer programs and retain session capabilities', async () => {
  const originalProfileFindOne = Perfil.findOne;
  const originalProfileFindByPk = Perfil.findByPk;
  const originalUserFindByPk = Usuario.findByPk;
  const originalProgramFindAll = Programa.findAll;
  const originalPermissionDestroy = UsuarioPrograma.destroy;
  const originalPermissionBulkCreate = UsuarioPrograma.bulkCreate;
  const originalTransaction = sequelize.transaction;
  const catalog = [...requiredPrograms, {
    id: 4,
    codigo: 'backend:GET:/pedidos',
    nomePrograma: 'Listar pedidos',
    tipo: 'backend',
  }];
  let storedPermissions;
  let personalizedFlag;

  Perfil.findOne = async () => ({ programas: catalog });
  Perfil.findByPk = async () => ({ tipoPerfil: 'customer' });
  Usuario.findByPk = async () => ({
    id: 12,
    perfilId: 2,
    update: async (data) => {
      personalizedFlag = data.permissoesPersonalizadas;
    },
  });
  Programa.findAll = async (options) => {
    const codes = options.where.codigo[Op.in];
    return catalog.filter((program) => codes.includes(program.codigo));
  };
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
      body: { programCodes: ['backend:GET:/pedidos'] },
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(personalizedFlag, true);
    assert.deepEqual(res.body.programCodes, [
      'backend:GET:/pedidos',
      'backend:GET:/auth/me',
      'backend:GET:/auth/permissions',
      'backend:POST:/auth/logout',
    ]);
    assert.equal(storedPermissions.length, 4);
    assert.equal(storedPermissions.every((permission) => permission.usuarioId === 12), true);
  } finally {
    Perfil.findOne = originalProfileFindOne;
    Perfil.findByPk = originalProfileFindByPk;
    Usuario.findByPk = originalUserFindByPk;
    Programa.findAll = originalProgramFindAll;
    UsuarioPrograma.destroy = originalPermissionDestroy;
    UsuarioPrograma.bulkCreate = originalPermissionBulkCreate;
    sequelize.transaction = originalTransaction;
  }
});

test('permission updates cannot grant programs outside the customer catalog', async () => {
  const originalProfileFindOne = Perfil.findOne;
  const originalTransaction = sequelize.transaction;
  Perfil.findOne = async () => ({ programas: requiredPrograms });
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });

  try {
    const res = response();
    await controller.atualizarPermissoes({
      auth: admin,
      params: { id: '12' },
      body: { programCodes: ['backend:POST:/produtos'] },
    }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /disponíveis para o perfil de cliente/);
  } finally {
    Perfil.findOne = originalProfileFindOne;
    sequelize.transaction = originalTransaction;
  }
});
