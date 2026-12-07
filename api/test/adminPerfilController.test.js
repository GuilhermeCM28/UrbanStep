import assert from 'node:assert/strict';
import test from 'node:test';
import { Op } from 'sequelize';
import { sequelize } from '../src/config/database.js';
import controller from '../src/controllers/adminPerfilController.js';
import { Perfil, Programa, ProgramaPerfil, ProgramaPerfilCatalogo } from '../src/models/index.js';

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
const requiredAdminCodes = [
  'backend:GET:/auth/me',
  'backend:GET:/auth/permissions',
  'backend:POST:/auth/logout',
  'backend:GET:/admin/users',
  'backend:PUT:/admin/users/{id}/permissions',
  'backend:GET:/admin/profiles',
  'backend:GET:/admin/profiles/{code}',
  'backend:PUT:/admin/profiles/{code}/permissions',
  'frontend:admin.panel',
  'frontend:admin.users',
  'frontend:admin.profiles',
];

test('profile management is restricted to the configured administrator session', async () => {
  const res = response();
  await controller.listarPerfis({
    auth: { id: 21, profileCode: 'admin', accountType: 'staff' },
  }, res);

  assert.equal(res.statusCode, 403);
  assert.match(res.body.error, /administrador principal/);
});

test('profile updates preserve essential administration permissions', async () => {
  const originalProfileFindOne = Perfil.findOne;
  const originalCatalogFindAll = ProgramaPerfilCatalogo.findAll;
  const originalProgramFindAll = Programa.findAll;
  const originalPermissionDestroy = ProgramaPerfil.destroy;
  const originalPermissionBulkCreate = ProgramaPerfil.bulkCreate;
  const originalTransaction = sequelize.transaction;
  const catalog = requiredAdminCodes.map((codigo, index) => ({
    id: index + 1,
    codigo,
    nomePrograma: codigo,
    tipo: codigo.startsWith('frontend:') ? 'frontend' : 'backend',
  }));
  let insertedPermissions;

  Perfil.findOne = async () => ({ id: 1, codigo: 'admin', tipoPerfil: 'staff' });
  ProgramaPerfilCatalogo.findAll = async () => catalog.map((program) => ({ programaId: program.id }));
  Programa.findAll = async (options) => {
    const ids = options.where.id[Op.in];
    return catalog.filter((program) => ids.includes(program.id));
  };
  ProgramaPerfil.destroy = async () => {};
  ProgramaPerfil.bulkCreate = async (rows) => {
    insertedPermissions = rows;
  };
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });

  try {
    const res = response();
    await controller.atualizarPermissoes({
      auth: admin,
      params: { code: 'admin' },
      body: { programCodes: [] },
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.programCodes, requiredAdminCodes);
    assert.equal(insertedPermissions.length, requiredAdminCodes.length);
    assert.equal(insertedPermissions.every((permission) => permission.perfilId === 1), true);
  } finally {
    Perfil.findOne = originalProfileFindOne;
    ProgramaPerfilCatalogo.findAll = originalCatalogFindAll;
    Programa.findAll = originalProgramFindAll;
    ProgramaPerfil.destroy = originalPermissionDestroy;
    ProgramaPerfil.bulkCreate = originalPermissionBulkCreate;
    sequelize.transaction = originalTransaction;
  }
});

test('customer profiles always retain the session routes', async () => {
  const originalProfileFindOne = Perfil.findOne;
  const originalCatalogFindAll = ProgramaPerfilCatalogo.findAll;
  const originalProgramFindAll = Programa.findAll;
  const originalPermissionDestroy = ProgramaPerfil.destroy;
  const originalPermissionBulkCreate = ProgramaPerfil.bulkCreate;
  const originalTransaction = sequelize.transaction;
  const sessionCodes = [
    'backend:GET:/auth/me',
    'backend:GET:/auth/permissions',
    'backend:POST:/auth/logout',
  ];
  const catalog = sessionCodes.map((codigo, index) => ({
    id: index + 1,
    codigo,
    nomePrograma: codigo,
    tipo: 'backend',
  }));
  Perfil.findOne = async () => ({ id: 2, codigo: 'customer', tipoPerfil: 'customer' });
  ProgramaPerfilCatalogo.findAll = async () => catalog.map((program) => ({ programaId: program.id }));
  Programa.findAll = async () => catalog;
  ProgramaPerfil.destroy = async () => {};
  ProgramaPerfil.bulkCreate = async () => {};
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });

  try {
    const res = response();
    await controller.atualizarPermissoes({
      auth: admin,
      params: { code: 'customer' },
      body: { programCodes: [] },
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.programCodes, sessionCodes);
  } finally {
    Perfil.findOne = originalProfileFindOne;
    ProgramaPerfilCatalogo.findAll = originalCatalogFindAll;
    Programa.findAll = originalProgramFindAll;
    ProgramaPerfil.destroy = originalPermissionDestroy;
    ProgramaPerfil.bulkCreate = originalPermissionBulkCreate;
    sequelize.transaction = originalTransaction;
  }
});

test('profile updates reject programs outside the profile type catalog', async () => {
  const originalProfileFindOne = Perfil.findOne;
  const originalCatalogFindAll = ProgramaPerfilCatalogo.findAll;
  const originalProgramFindAll = Programa.findAll;
  const originalTransaction = sequelize.transaction;
  const catalog = requiredAdminCodes.map((codigo, index) => ({
    id: index + 1,
    codigo,
    nomePrograma: codigo,
    tipo: 'backend',
  }));
  Perfil.findOne = async () => ({ id: 1, codigo: 'admin', tipoPerfil: 'staff' });
  ProgramaPerfilCatalogo.findAll = async () => catalog.map((program) => ({ programaId: program.id }));
  Programa.findAll = async () => catalog;
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });

  try {
    const res = response();
    await controller.atualizarPermissoes({
      auth: admin,
      params: { code: 'admin' },
      body: { programCodes: ['backend:POST:/produtos'] },
    }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /tipo deste perfil/);
  } finally {
    Perfil.findOne = originalProfileFindOne;
    ProgramaPerfilCatalogo.findAll = originalCatalogFindAll;
    Programa.findAll = originalProgramFindAll;
    sequelize.transaction = originalTransaction;
  }
});
