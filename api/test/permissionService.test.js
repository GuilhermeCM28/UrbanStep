import assert from 'node:assert/strict';
import test from 'node:test';
import { listarProgramasDoPerfil } from '../src/auth/permissionService.js';
import { Perfil, Usuario } from '../src/models/index.js';

test('individual permission lists take precedence over profile permissions', async () => {
  const originalFindByPk = Usuario.findByPk;
  const originalFindOne = Perfil.findOne;
  const individualPrograms = [{ codigo: 'backend:GET:/pedidos' }];
  Usuario.findByPk = async (id, options) => {
    assert.equal(id, 17);
    assert.deepEqual(options.attributes, ['id', 'permissoesPersonalizadas']);
    return {
      permissoesPersonalizadas: true,
      programas: individualPrograms,
      perfil: { codigo: 'customer' },
    };
  };
  Perfil.findOne = async () => {
    throw new Error('Profile permissions must not replace an individual permission list');
  };

  try {
    assert.deepEqual(await listarProgramasDoPerfil('customer', 17), individualPrograms);
  } finally {
    Usuario.findByPk = originalFindByPk;
    Perfil.findOne = originalFindOne;
  }
});

test('accounts without individual permissions use their database profile defaults', async () => {
  const originalFindByPk = Usuario.findByPk;
  const originalFindOne = Perfil.findOne;
  const profilePrograms = [{ codigo: 'backend:GET:/auth/me' }];
  Usuario.findByPk = async () => ({
    permissoesPersonalizadas: false,
    programas: [],
    perfil: { codigo: 'customer_support' },
  });
  Perfil.findOne = async (options) => {
    assert.deepEqual(options.where, { codigo: 'customer_support' });
    return { programas: profilePrograms };
  };

  try {
    assert.deepEqual(await listarProgramasDoPerfil('stale-session-code', 17), profilePrograms);
  } finally {
    Usuario.findByPk = originalFindByPk;
    Perfil.findOne = originalFindOne;
  }
});
