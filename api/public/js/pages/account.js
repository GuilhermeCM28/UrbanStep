// Área do cliente: itens salvos, pedidos e reservas. O acesso é feito pelo login único
// (/login.html); contas da equipe são encaminhadas para a administração.
import { api } from '../core/http.js';
import { canOpenAdmin, redirectToLogin } from '../core/auth.js';
import { initHeader } from '../core/header.js';
import { createElement, formatDate, money } from '../core/dom.js';

const elements = {
  status: document.querySelector('#account-status'),
  profilePanel: document.querySelector('#profile-panel'),
  profileMessage: document.querySelector('#profile-message'),
  savedItems: document.querySelector('#saved-items'),
  orderList: document.querySelector('#order-list'),
  reservationList: document.querySelector('#reservation-list'),
};

function renderEmpty(container, message) {
  container.replaceChildren(createElement('p', 'account-list-empty', message));
}

function renderFailure(container, error) {
  container.replaceChildren(createElement('p', 'account-list-error', error.message));
}

function renderSavedItems(items) {
  elements.savedItems.replaceChildren();
  if (!items.length) {
    renderEmpty(elements.savedItems, 'Você ainda não salvou nenhum produto.');
    return;
  }

  for (const item of items) {
    const row = createElement('article', 'account-item');
    const main = createElement(item.produto ? 'a' : 'div', 'account-item-main');
    if (item.produto) {
      main.classList.add('account-item-link');
      main.href = `/?produto=${encodeURIComponent(item.produtoId)}#catalogo`;
      main.setAttribute('aria-label', `Ver detalhes de ${item.produto.nome}`);
    }
    const product = item.produto;
    main.append(
      createElement('p', 'account-item-title', product?.nome ?? `Produto #${item.produtoId}`),
      createElement('p', 'account-item-detail', product
        ? money.format(Number(product.precoPromocional ?? product.preco))
        : 'Produto indisponível'),
    );
    const remove = createElement('button', 'account-item-action', 'Remover');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      remove.disabled = true;
      try {
        await api(`/itens-salvos/${item.produtoId}`, { method: 'DELETE' });
        renderSavedItems(await api('/itens-salvos'));
      } catch (error) {
        renderFailure(elements.savedItems, error);
      }
    });
    row.append(main, remove);
    elements.savedItems.append(row);
  }
}

function renderOrders(orders) {
  elements.orderList.replaceChildren();
  if (!orders.length) {
    renderEmpty(elements.orderList, 'Suas compras aparecerão aqui.');
    return;
  }

  for (const order of orders) {
    const products = (order.itens ?? []).map((item) => {
      const product = item.estoque?.produto?.nome ?? 'Produto';
      const size = item.estoque?.tamanho ? ` · tam. ${item.estoque.tamanho}` : '';
      return `${product}${size} × ${item.quantidade}`;
    }).join(', ');
    const row = createElement('article', 'account-item');
    const main = createElement('div', 'account-item-main');
    main.append(
      createElement('p', 'account-item-title', `Pedido #${order.id} · ${order.status}`),
      createElement('p', 'account-item-detail', `${formatDate(order.criadoEm)} · ${products || 'Sem itens detalhados'}`),
    );
    row.append(main, createElement('strong', 'account-order-total', money.format(Number(order.total))));
    elements.orderList.append(row);
  }
}

function renderReservations(reservations) {
  elements.reservationList.replaceChildren();
  if (!reservations.length) {
    renderEmpty(elements.reservationList, 'Você ainda não fez reservas em drops.');
    return;
  }

  for (const reservation of reservations) {
    const row = createElement('article', 'account-item');
    const main = createElement('div', 'account-item-main');
    const product = reservation.drop?.produto?.nome ?? `Drop #${reservation.dropId}`;
    main.append(
      createElement('p', 'account-item-title', product),
      createElement('p', 'account-item-detail', `Tamanho ${reservation.tamanho} · ${reservation.status} · ${formatDate(reservation.criadoEm)}`),
    );
    row.append(main);
    if (canLeaveDrop(reservation)) row.append(createLeaveButton(reservation, product));
    elements.reservationList.append(row);
  }
}

function canLeaveDrop(reservation) {
  if (reservation.status !== 'ativa') return false;
  const launch = new Date(reservation.drop?.dataLancamento);
  return Number.isNaN(launch.getTime()) || Date.now() < launch.getTime();
}

function createLeaveButton(reservation, product) {
  const button = createElement('button', 'account-item-action', 'Sair do drop');
  button.type = 'button';
  button.addEventListener('click', async () => {
    if (!window.confirm(`Sair do drop ${product}? Sua reserva será cancelada.`)) return;
    button.disabled = true;
    try {
      await api(`/reservas/${reservation.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelada' }),
      });
      renderReservations(await api('/reservas'));
    } catch (error) {
      if (error.status === 401) {
        redirectToLogin();
        return;
      }
      elements.profileMessage.textContent = error.message;
      button.disabled = false;
    }
  });
  return button;
}

async function loadSection(container, path, render) {
  try {
    render(await api(path));
  } catch (error) {
    if (error.status === 401) {
      redirectToLogin();
      return;
    }
    renderFailure(container, error);
  }
}

async function initialize() {
  const session = await initHeader();
  if (!session.authenticated) {
    redirectToLogin();
    return;
  }
  if (!session.customer) {
    window.location.replace(canOpenAdmin(session) ? '/admin.html' : '/');
    return;
  }

  elements.status.hidden = true;
  elements.profilePanel.hidden = false;
  document.querySelector('#profile-name').textContent = session.user.nome;
  document.querySelector('#profile-email').textContent = session.user.email;
  await Promise.all([
    loadSection(elements.savedItems, '/itens-salvos', renderSavedItems),
    loadSection(elements.orderList, '/pedidos', renderOrders),
    loadSection(elements.reservationList, '/reservas', renderReservations),
  ]);
}

initialize();
