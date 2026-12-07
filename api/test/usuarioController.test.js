import assert from 'node:assert/strict';
import test from 'node:test';
import controller from '../src/controllers/usuarioController.js';
import { sequelize } from '../src/config/database.js';
import { Perfil, ProgramaPerfil, Usuario, UsuarioPrograma } from '../src/models/index.js';

const createResponse = () => ({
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

test('new accounts are assigned the database customer profile', async () => {
  const originalFindOne = Perfil.findOne;
  const originalProgramFindAll = ProgramaPerfil.findAll;
  const originalCreate = Usuario.create;
  const originalBulkCreate = UsuarioPrograma.bulkCreate;
  const originalTransaction = sequelize.transaction;
  let createdData;
  let createdPermissions;
  Perfil.findOne = async (options) => {
    assert.deepEqual(options.where, { codigo: 'customer' });
    return { id: 27 };
  };
  ProgramaPerfil.findAll = async (options) => {
    assert.equal(options.where.perfilId, 27);
    return [
      { programaId: 5, programa: { codigo: 'backend:GET:/auth/me' } },
      { programaId: 6, programa: { codigo: 'backend:GET:/auth/permissions' } },
      { programaId: 7, programa: { codigo: 'backend:POST:/auth/logout' } },
    ];
  };
  sequelize.transaction = async (callback) => callback({ id: 'test-transaction' });
  Usuario.create = async (data, options) => {
    assert.equal(options.transaction.id, 'test-transaction');
    createdData = data;
    return { id: 1, nome: data.nome, email: data.email };
  };
  UsuarioPrograma.bulkCreate = async (permissions, options) => {
    assert.equal(options.transaction.id, 'test-transaction');
    createdPermissions = permissions;
  };

  try {
    const response = createResponse();
    await controller.criar({
      body: {
        nome: 'Cliente',
        email: 'customer@example.com',
        senha: 'password123',
        perfilId: 1,
      },
    }, response);

    assert.equal(response.statusCode, 201);
    assert.equal(createdData.perfilId, 27);
    assert.equal(createdData.permissoesPersonalizadas, true);
    assert.notEqual(createdData.perfilId, 1);
    assert.deepEqual(createdPermissions, [
      { usuarioId: 1, programaId: 5 },
      { usuarioId: 1, programaId: 6 },
      { usuarioId: 1, programaId: 7 },
    ]);
  } finally {
    Perfil.findOne = originalFindOne;
    ProgramaPerfil.findAll = originalProgramFindAll;
    Usuario.create = originalCreate;
    UsuarioPrograma.bulkCreate = originalBulkCreate;
    sequelize.transaction = originalTransaction;
  }
});

test('account creation reports missing customer profile configuration', async () => {
  const originalFindOne = Perfil.findOne;
  const originalCreate = Usuario.create;
  Perfil.findOne = async () => null;
  Usuario.create = async () => {
    throw new Error('Account should not be created without the profile');
  };

  try {
    const response = createResponse();
    await controller.criar({
      body: { nome: 'Cliente', email: 'customer@example.com', senha: 'password123' },
    }, response);

    assert.equal(response.statusCode, 503);
    assert.equal(response.body.error, 'O perfil de cliente não está configurado');
  } finally {
    Perfil.findOne = originalFindOne;
    Usuario.create = originalCreate;
  }
});

test('new account registration fails when session permissions are absent from customer defaults', async () => {
  const originalFindOne = Perfil.findOne;
  const originalProgramFindAll = ProgramaPerfil.findAll;
  const originalCreate = Usuario.create;
  Perfil.findOne = async () => ({ id: 27 });
  ProgramaPerfil.findAll = async () => [{
    programaId: 5,
    programa: { codigo: 'backend:GET:/auth/me' },
  }];
  Usuario.create = async () => {
    throw new Error('Account should not be created without required permissions');
  };

  try {
    const response = createResponse();
    await controller.criar({
      body: { nome: 'Cliente', email: 'customer@example.com', senha: 'password123' },
    }, response);

    assert.equal(response.statusCode, 503);
    assert.equal(response.body.error, 'As permissões padrão para contas de cliente não estão configuradas');
  } finally {
    Perfil.findOne = originalFindOne;
    ProgramaPerfil.findAll = originalProgramFindAll;
    Usuario.create = originalCreate;
  }
});
