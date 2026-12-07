import assert from 'node:assert/strict';
import test from 'node:test';
import { listarProgramasDoPerfil } from '../src/auth/permissionService.js';
import { Usuario } from '../src/models/index.js';

test('individual permissions are capped by the current profile permissions', async () => {
  const originalFindByPk = Usuario.findByPk;
  const individualPrograms = [
    { codigo: 'backend:GET:/pedidos' },
    { codigo: 'backend:POST:/produtos' },
  ];
  const profilePrograms = [{ codigo: 'backend:GET:/pedidos' }];
  Usuario.findByPk = async (id, options) => {
    assert.equal(id, 17);
    assert.deepEqual(options.attributes, ['id', 'permissoesPersonalizadas']);
    return {
      permissoesPersonalizadas: true,
      programas: individualPrograms,
      perfil: { codigo: 'customer', programas: profilePrograms },
    };
  };

  try {
    assert.deepEqual(await listarProgramasDoPerfil('customer', 17), profilePrograms);
  } finally {
    Usuario.findByPk = originalFindByPk;
  }
});

test('accounts without individual permissions use their associated profile defaults', async () => {
  const originalFindByPk = Usuario.findByPk;
  const profilePrograms = [{ codigo: 'backend:GET:/auth/me' }];
  Usuario.findByPk = async () => ({
    permissoesPersonalizadas: false,
    programas: [],
    perfil: { codigo: 'customer_support', programas: profilePrograms },
  });

  try {
    assert.deepEqual(await listarProgramasDoPerfil('stale-session-code', 17), profilePrograms);
  } finally {
    Usuario.findByPk = originalFindByPk;
  }
});
