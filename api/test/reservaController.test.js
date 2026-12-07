import assert from 'node:assert/strict';
import test from 'node:test';
import controller from '../src/controllers/reservaController.js';
import { Drop, Reserva } from '../src/models/index.js';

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

const customer = { id: 3, accountType: 'customer' };
const staff = { id: null, accountType: 'staff' };
const future = new Date(Date.now() + 86_400_000);
const past = new Date(Date.now() - 86_400_000);

async function cancel({ auth, reserva, drop }) {
  const originalReserva = Reserva.findByPk;
  const originalDrop = Drop.findByPk;
  let updatedTo = null;
  Reserva.findByPk = async () => reserva && {
    ...reserva,
    update: async (values) => { updatedTo = values; },
  };
  Drop.findByPk = async () => drop;
  try {
    const response = createResponse();
    await controller.atualizarStatus(
      { params: { id: '10' }, body: { status: 'cancelada' }, auth },
      response,
    );
    return { response, updatedTo };
  } finally {
    Reserva.findByPk = originalReserva;
    Drop.findByPk = originalDrop;
  }
}

test('customers can leave an active reservation before the drop launches', async () => {
  const { response, updatedTo } = await cancel({
    auth: customer,
    reserva: { usuarioId: 3, dropId: 1, status: 'ativa' },
    drop: { dataLancamento: future },
  });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(updatedTo, { status: 'cancelada' });
});

test('customers cannot leave a reservation already confirmed by the store', async () => {
  const { response, updatedTo } = await cancel({
    auth: customer,
    reserva: { usuarioId: 3, dropId: 1, status: 'confirmada' },
    drop: { dataLancamento: future },
  });
  assert.equal(response.statusCode, 409);
  assert.equal(updatedTo, null);
});

test('customers cannot leave a drop after its launch', async () => {
  const { response, updatedTo } = await cancel({
    auth: customer,
    reserva: { usuarioId: 3, dropId: 1, status: 'ativa' },
    drop: { dataLancamento: past },
  });
  assert.equal(response.statusCode, 409);
  assert.equal(updatedTo, null);
});

test('customers cannot cancel reservations from other accounts', async () => {
  const { response, updatedTo } = await cancel({
    auth: customer,
    reserva: { usuarioId: 99, dropId: 1, status: 'ativa' },
    drop: { dataLancamento: future },
  });
  assert.equal(response.statusCode, 404);
  assert.equal(updatedTo, null);
});

test('staff can still cancel any reservation', async () => {
  const { response, updatedTo } = await cancel({
    auth: staff,
    reserva: { usuarioId: 99, dropId: 1, status: 'confirmada' },
    drop: { dataLancamento: past },
  });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(updatedTo, { status: 'cancelada' });
});
