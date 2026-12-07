// Página de drops: lista os lançamentos, permite reserva para clientes e
// cadastro de drops para perfis da equipe com permissão.
import { api } from '../core/http.js';
import { GUEST_SESSION, PERMISSIONS, redirectToLogin } from '../core/auth.js';
import { initHeader } from '../core/header.js';
import { createElement } from '../core/dom.js';

const elements = {
  grid: document.querySelector('#drops-grid'),
  message: document.querySelector('#drops-message'),
  count: document.querySelector('#drops-count'),
  refresh: document.querySelector('#refresh-drops'),
  reservationDialog: document.querySelector('#reservation-dialog'),
  reservationTitle: document.querySelector('#reservation-title'),
  reservationMessage: document.querySelector('#reservation-message'),
  reservationSize: document.querySelector('#reservation-size'),
  submitReservation: document.querySelector('#submit-reservation'),
  adminDropActions: document.querySelector('#admin-drop-actions'),
  adminDropDialog: document.querySelector('#admin-drop-dialog'),
  adminDropForm: document.querySelector('#admin-drop-form'),
  adminDropProduct: document.querySelector('#new-drop-product'),
  adminDropMessage: document.querySelector('#admin-drop-message'),
  adminDropSubmit: document.querySelector('#submit-drop'),
};

const state = {
  session: GUEST_SESSION,
  drops: [],
  // Reserva ativa do cliente em cada drop (dropId -> reserva).
  reservations: new Map(),
  activeDrop: null,
  submittingReservation: false,
};
const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

let loading = false;

function formatDate(value) {
  const date = parseDropDate(value);
  return Number.isNaN(date.getTime()) ? 'Data indisponível' : dateFormatter.format(date);
}

function parseDropDate(value) {
  const dateValue = String(value);
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(dateValue)) return new Date(dateValue);

  const match = dateValue.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return new Date(value);

  const [, year, month, day, hour, minute, second = '00'] = match;
  return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}-03:00`);
}

function dropStatus(drop, now) {
  const startsAt = parseDropDate(drop.inicioReservas).getTime();
  const launchesAt = parseDropDate(drop.dataLancamento).getTime();
  const active = Number(drop.reservasAtivas) || 0;
  const total = Number(drop.quantidadeTotal) || 0;

  if (Number.isFinite(launchesAt) && now >= launchesAt) {
    return { label: 'Lançado', className: 'is-released' };
  }
  if (Number.isFinite(startsAt) && now < startsAt) {
    return { label: 'Em breve', className: '' };
  }
  if (total > 0 && active >= total) {
    return { label: 'Reservas esgotadas', className: 'is-full' };
  }
  return { label: 'Reservas abertas', className: 'is-open' };
}

function detail(label, value) {
  const item = createElement('div', 'drop-detail');
  item.append(createElement('dt', '', label), createElement('dd', '', value));
  return item;
}

function renderDrop(drop, index, now) {
  const card = createElement('article', 'drop-card');
  const top = createElement('div', 'drop-card-top');
  const dropId = drop.id ?? index + 1;
  const number = createElement('p', 'drop-number', `DROP ${String(dropId).padStart(2, '0')}`);
  const status = dropStatus(drop, now);
  const badge = createElement('span', `drop-status ${status.className}`, status.label);
  top.append(number, badge);

  const product = createElement('h3', 'drop-product', drop.produto?.nome ?? `Produto #${drop.produtoId}`);
  if (drop.produto?.imagemUrl) {
    const image = createElement('img', 'drop-product-image');
    image.src = drop.produto.imagemUrl;
    image.alt = drop.produto.nome;
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove(), { once: true });
    card.append(image);
  }
  const productId = createElement('p', 'drop-product-id', `ID do produto: ${drop.produtoId}`);
  const details = createElement('dl', 'drop-details');
  details.append(
    detail('Início das reservas', formatDate(drop.inicioReservas)),
    detail('Data de lançamento', formatDate(drop.dataLancamento)),
  );
  card.append(top, product, productId, details);

  const capacity = createElement('div', 'drop-capacity');
  const active = Math.max(0, Number(drop.reservasAtivas) || 0);
  const total = Math.max(0, Number(drop.quantidadeTotal) || 0);
  const remaining = Math.max(0, total - active);
  const label = createElement('div', 'drop-capacity-label');
  label.append(
    createElement('span', '', `${active} de ${total} reservas`),
    createElement('span', '', `${remaining} disponíveis`),
  );
  const progress = createElement('div', 'drop-progress');
  progress.setAttribute('role', 'progressbar');
  progress.setAttribute('aria-label', 'Reservas realizadas');
  progress.setAttribute('aria-valuemin', '0');
  progress.setAttribute('aria-valuemax', String(total));
  progress.setAttribute('aria-valuenow', String(Math.min(active, total)));
  const fill = document.createElement('span');
  fill.style.width = `${total ? Math.min((active / total) * 100, 100) : 0}%`;
  progress.append(fill);
  capacity.append(label, progress);
  card.append(capacity);

  const reservation = state.reservations.get(Number(drop.id));
  const alreadyReserved = Boolean(reservation);
  const reserveLabel = alreadyReserved
    ? `Você reservou · tam. ${reservation.tamanho}`
    : status.label !== 'Reservas abertas'
      ? status.label
      : reserveActionLabel();
  const reserve = createElement('button', 'button button-dark drop-reserve', reserveLabel);
  reserve.type = 'button';
  reserve.disabled = alreadyReserved || status.label !== 'Reservas abertas' || state.session.staff;
  reserve.addEventListener('click', () => beginReservation(drop));
  card.append(reserve);

  if (reservation?.status === 'ativa' && now < parseDropDate(drop.dataLancamento)) {
    const leave = createElement('button', 'drop-leave', 'Sair do drop');
    leave.type = 'button';
    leave.addEventListener('click', () => leaveDrop(drop, reservation, leave));
    card.append(leave);
  }
  return card;
}

function renderDrops(drops) {
  state.drops = drops;
  elements.grid.replaceChildren();
  elements.count.textContent = `${drops.length} ${drops.length === 1 ? 'drop' : 'drops'}`;

  if (!drops.length) {
    elements.grid.append(createElement(
      'p',
      'drop-empty',
      'Nenhum drop cadastrado. Os lançamentos publicados pela equipe aparecerão aqui.',
    ));
    elements.message.textContent = '';
    return;
  }

  const now = Date.now();
  drops.forEach((drop, index) => elements.grid.append(renderDrop(drop, index, now)));
  elements.message.textContent = 'A lista é atualizada automaticamente a cada 30 segundos.';
  elements.message.classList.remove('is-error');
}

async function loadDrops() {
  if (loading) return;
  loading = true;
  elements.refresh.disabled = true;
  if (!elements.grid.children.length) elements.message.textContent = 'Carregando drops…';

  try {
    const response = await fetch('/drops');
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? `Falha ao carregar os drops (${response.status}).`);
    if (!Array.isArray(result)) throw new Error('A API retornou uma lista de drops inválida.');
    renderDrops(result);
  } catch (error) {
    elements.message.textContent = error.message || 'Não foi possível carregar os drops.';
    elements.message.classList.add('is-error');
    if (!elements.grid.children.length) {
      elements.count.textContent = '';
      elements.grid.replaceChildren(createElement(
        'p',
        'drop-empty',
        'Tente atualizar a lista novamente em instantes.',
      ));
    }
  } finally {
    loading = false;
    elements.refresh.disabled = false;
  }
}

function reserveActionLabel() {
  if (state.session.customer) return 'Reservar';
  return state.session.staff ? 'Reservas para clientes' : 'Entrar para reservar';
}

function goToLogin(dropId, size) {
  const params = new URLSearchParams({ reservar: String(dropId) });
  if (size) params.set('tamanho', String(size));
  redirectToLogin(`/drops.html?${params}`);
}

async function beginReservation(drop) {
  if (!state.session.customer) {
    goToLogin(drop.id, new URLSearchParams(window.location.search).get('tamanho'));
    return;
  }

  state.activeDrop = drop;
  elements.reservationTitle.textContent = drop.produto?.nome ?? `Produto #${drop.produtoId}`;
  elements.reservationMessage.textContent = 'Carregando numerações…';
  elements.reservationMessage.classList.remove('is-error');
  elements.submitReservation.disabled = true;
  elements.reservationSize.replaceChildren(createElement('option', '', 'Selecione um tamanho'));
  elements.reservationSize.firstElementChild.value = '';
  elements.reservationDialog.showModal();

  try {
    const stock = await api(`/estoque?produtoId=${encodeURIComponent(drop.produtoId)}`);
    const configuredSizes = [...new Set(stock
      .filter((item) => Number(item.produtoId) === Number(drop.produtoId))
      .map((item) => Number(item.tamanho))
      .filter((size) => Number.isInteger(size) && size >= 30 && size <= 50))]
      .sort((a, b) => a - b);
    const sizes = configuredSizes.length
      ? configuredSizes
      : Array.from({ length: 21 }, (_, index) => index + 30);

    for (const size of sizes) {
      const option = createElement('option', '', `BR ${size}`);
      option.value = String(size);
      elements.reservationSize.append(option);
    }
    elements.reservationMessage.textContent = configuredSizes.length
      ? 'Escolha a numeração para confirmar a reserva.'
      : 'Este produto ainda não tem tamanhos cadastrados; selecione de 30 a 50.';
    const requestedSize = new URLSearchParams(window.location.search).get('tamanho');
    if (requestedSize && sizes.includes(Number(requestedSize))) {
      elements.reservationSize.value = requestedSize;
    }
    elements.submitReservation.disabled = sizes.length === 0 || !elements.reservationSize.value;
  } catch (error) {
    if (error.status === 401) {
      goToLogin(state.activeDrop.id, elements.reservationSize.value);
      return;
    }
    elements.reservationMessage.textContent = error.message;
    elements.reservationMessage.classList.add('is-error');
  }
}

async function loadReservations() {
  if (!state.session.customer) return;
  const reservations = await api('/reservas');
  state.reservations = new Map(reservations
    .filter((reservation) => reservation.status !== 'cancelada')
    .map((reservation) => [Number(reservation.dropId), reservation]));
}

async function leaveDrop(drop, reservation, button) {
  const name = drop.produto?.nome ?? `Drop #${drop.id}`;
  if (!window.confirm(`Sair do drop ${name}? Sua reserva será cancelada e a vaga ficará disponível para outra pessoa.`)) return;
  button.disabled = true;
  elements.message.textContent = '';
  try {
    await api(`/reservas/${reservation.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'cancelada' }),
    });
    state.reservations.delete(Number(drop.id));
    await loadDrops();
    elements.message.textContent = `Você saiu do drop ${name}.`;
  } catch (error) {
    if (error.status === 401) {
      redirectToLogin();
      return;
    }
    elements.message.textContent = error.message;
    elements.message.classList.add('is-error');
    button.disabled = false;
  }
}

async function submitReservation() {
  if (!state.activeDrop || !elements.reservationSize.value || state.submittingReservation) return;
  state.submittingReservation = true;
  elements.submitReservation.disabled = true;
  elements.reservationMessage.textContent = 'Confirmando sua reserva…';
  elements.reservationMessage.classList.remove('is-error');

  try {
    await api('/reservas', {
      method: 'POST',
      body: JSON.stringify({
        dropId: state.activeDrop.id,
        usuarioId: state.session.user.id,
        tamanho: Number(elements.reservationSize.value),
      }),
    });
    await loadReservations();
    elements.reservationDialog.close();
    window.history.replaceState(null, '', '/drops.html');
    await loadDrops();
  } catch (error) {
    if (error.status === 401) {
      goToLogin(state.activeDrop.id, elements.reservationSize.value);
      return;
    }
    elements.reservationMessage.textContent = error.message;
    elements.reservationMessage.classList.add('is-error');
    elements.submitReservation.disabled = false;
  } finally {
    state.submittingReservation = false;
  }
}

async function openDropForm() {
  if (!state.session.can(PERMISSIONS.createDrop)) return;
  elements.adminDropMessage.textContent = 'Carregando tênis…';
  elements.adminDropMessage.classList.remove('is-error');
  elements.adminDropProduct.replaceChildren(new Option('Selecione um tênis', ''));
  elements.adminDropDialog.showModal();

  try {
    const products = await api('/produtos');
    for (const product of products) {
      elements.adminDropProduct.append(new Option(product.nome, String(product.id)));
    }
    elements.adminDropMessage.textContent = products.length
      ? ''
      : 'Cadastre um tênis ativo antes de criar um drop.';
  } catch (error) {
    elements.adminDropMessage.textContent = error.message;
    elements.adminDropMessage.classList.add('is-error');
  }
}

async function submitDrop(event) {
  event.preventDefault();
  elements.adminDropMessage.textContent = '';
  elements.adminDropMessage.classList.remove('is-error');
  elements.adminDropSubmit.disabled = true;

  try {
    const form = new FormData(elements.adminDropForm);
    const inicioReservas = String(form.get('inicioReservas') ?? '');
    const dataLancamento = String(form.get('dataLancamento') ?? '');
    const inicioReservasDate = new Date(inicioReservas);
    const dataLancamentoDate = new Date(dataLancamento);
    const quantidadeTotal = Number(form.get('quantidadeTotal'));
    if (!Number.isFinite(inicioReservasDate.getTime())
      || !Number.isFinite(dataLancamentoDate.getTime())
      || dataLancamentoDate <= inicioReservasDate) {
      throw new Error('A data de lançamento deve ser posterior ao início das reservas.');
    }
    if (!Number.isInteger(quantidadeTotal) || quantidadeTotal < 1) {
      throw new Error('A quantidade total deve ser um inteiro maior que zero.');
    }

    const drop = await api('/drops', {
      method: 'POST',
      body: JSON.stringify({
        produtoId: Number(form.get('produtoId')),
        inicioReservas: inicioReservasDate.toISOString(),
        dataLancamento: dataLancamentoDate.toISOString(),
        quantidadeTotal,
      }),
    });
    elements.adminDropDialog.close();
    elements.adminDropForm.reset();
    await loadDrops();
    elements.message.textContent = `Drop #${drop.id} cadastrado.`;
  } catch (error) {
    elements.adminDropMessage.textContent = error.message;
    elements.adminDropMessage.classList.add('is-error');
  } finally {
    elements.adminDropSubmit.disabled = false;
  }
}

async function initialize() {
  state.session = await initHeader();

  if (state.session.customer) {
    try {
      await loadReservations();
    } catch (error) {
      if (error.status !== 401) elements.message.textContent = error.message;
    }
  }
  elements.adminDropActions.hidden = !state.session.can(PERMISSIONS.createDrop);

  await loadDrops();
  if (new URLSearchParams(window.location.search).get('acao') === 'cadastrar-drop') {
    window.history.replaceState(null, '', '/drops.html');
    await openDropForm();
    return;
  }
  const requestedDropId = Number(new URLSearchParams(window.location.search).get('reservar'));
  if (!Number.isInteger(requestedDropId) || requestedDropId < 1) return;
  const drop = state.drops.find((item) => Number(item.id) === requestedDropId);
  if (!drop) {
    elements.message.textContent = 'O drop selecionado não está mais disponível.';
    return;
  }
  await beginReservation(drop);
}

elements.refresh.addEventListener('click', loadDrops);
elements.submitReservation.addEventListener('click', submitReservation);
document.querySelector('#open-drop-form').addEventListener('click', openDropForm);
document.querySelector('#close-drop-form').addEventListener('click', () => elements.adminDropDialog.close());
elements.adminDropForm.addEventListener('submit', submitDrop);
elements.reservationSize.addEventListener('change', () => {
  elements.submitReservation.disabled = !elements.reservationSize.value || state.submittingReservation;
});
document.querySelector('#close-reservation').addEventListener('click', () => elements.reservationDialog.close());
elements.reservationDialog.addEventListener('close', () => {
  if (new URLSearchParams(window.location.search).has('reservar')) {
    window.history.replaceState(null, '', '/drops.html');
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) loadDrops();
});
window.setInterval(() => {
  if (!document.hidden) loadDrops();
}, 30000);

initialize();
