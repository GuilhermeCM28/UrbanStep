import assert from 'node:assert/strict';
import test from 'node:test';
import controller from '../src/controllers/usuarioController.js';
import { Perfil, Usuario } from '../src/models/index.js';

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
  const originalCreate = Usuario.create;
  let createdData;
  Perfil.findOne = async (options) => {
    assert.deepEqual(options.where, { codigo: 'customer' });
    return { id: 27 };
  };
  Usuario.create = async (data) => {
    createdData = data;
    return { id: 1, nome: data.nome, email: data.email };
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
    assert.notEqual(createdData.perfilId, 1);
  } finally {
    Perfil.findOne = originalFindOne;
    Usuario.create = originalCreate;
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
