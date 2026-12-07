const elements = {
  authPanel: document.querySelector('#auth-panel'),
  adminNotice: document.querySelector('#admin-notice'),
  profilePanel: document.querySelector('#profile-panel'),
  loginForm: document.querySelector('#login-form'),
  registerForm: document.querySelector('#register-form'),
  loginMessage: document.querySelector('#login-message'),
  registerMessage: document.querySelector('#register-message'),
  adminMessage: document.querySelector('#admin-message'),
  profileMessage: document.querySelector('#profile-message'),
  savedItems: document.querySelector('#saved-items'),
  orderList: document.querySelector('#order-list'),
  reservationList: document.querySelector('#reservation-list'),
};

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });

  if (!response.ok) {
    let message = `Não foi possível concluir a solicitação (${response.status}).`;
    try {
      const body = await response.json();
      if (body.error) message = body.error;
    } catch {
      // Use a mensagem HTTP quando a resposta não contém JSON.
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return response.status === 204 ? null : response.json();
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Data indisponível' : dateFormatter.format(date);
}

function showAuthMode(mode) {
  const registering = mode === 'register';
  elements.loginForm.hidden = registering;
  elements.registerForm.hidden = !registering;
  elements.loginMessage.textContent = '';
  elements.registerMessage.textContent = '';
  document.querySelectorAll('[data-auth-mode]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.authMode === mode));
  });
  document.querySelector('#auth-title').textContent = registering ? 'Crie sua conta' : 'Entre na sua conta';
}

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
        await loadSavedItems();
      } catch (error) {
        renderFailure(elements.savedItems, error);
      }
    });
    row.append(main, remove);
    elements.savedItems.append(row);
  }
}

async function loadSavedItems() {
  renderSavedItems(await api('/itens-salvos'));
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
    elements.reservationList.append(row);
  }
}

async function loadSection(container, path, render) {
  try {
    render(await api(path));
  } catch (error) {
    if (error.status === 401) {
      elements.profilePanel.hidden = true;
      elements.authPanel.hidden = false;
      showAuthMode('login');
      return;
    }
    renderFailure(container, error);
  }
}

async function loadProfile(user) {
  elements.authPanel.hidden = true;
  elements.adminNotice.hidden = true;
  elements.profilePanel.hidden = false;
  document.querySelector('#profile-name').textContent = user.nome;
  document.querySelector('#profile-email').textContent = user.email;
  await Promise.all([
    loadSection(elements.savedItems, '/itens-salvos', renderSavedItems),
    loadSection(elements.orderList, '/pedidos', renderOrders),
    loadSection(elements.reservationList, '/reservas', renderReservations),
  ]);
}

function safeReturnPath() {
  const returnTo = new URLSearchParams(window.location.search).get('returnTo');
  if (!returnTo || !returnTo.startsWith('/') || returnTo.startsWith('//')) return null;
  const destination = new URL(returnTo, window.location.origin);
  if (destination.origin !== window.location.origin) return null;
  return `${destination.pathname}${destination.search}${destination.hash}`;
}

async function acceptCustomerSession(user) {
  if (user.role !== 'customer') {
    await api('/auth/logout', { method: 'POST' });
    throw new Error('Esta opção é exclusiva para contas de cliente.');
  }
  window.setAccountNavUser?.(user);
  const returnTo = safeReturnPath();
  if (returnTo) {
    window.location.replace(returnTo);
    return;
  }
  await loadProfile(user);
}

document.querySelectorAll('[data-auth-mode]').forEach((button) => {
  button.addEventListener('click', () => showAuthMode(button.dataset.authMode));
});

elements.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  elements.loginMessage.textContent = '';
  const submit = elements.loginForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const user = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify(Object.fromEntries(new FormData(elements.loginForm))),
    });
    await acceptCustomerSession(user);
  } catch (error) {
    elements.loginMessage.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

elements.registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  elements.registerMessage.textContent = '';
  const submit = elements.registerForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const customer = Object.fromEntries(new FormData(elements.registerForm));
    await api('/usuarios', { method: 'POST', body: JSON.stringify(customer) });
    const user = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: customer.email, senha: customer.senha }),
    });
    await acceptCustomerSession(user);
  } catch (error) {
    elements.registerMessage.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

document.querySelector('#logout-button').addEventListener('click', async (event) => {
  event.currentTarget.disabled = true;
  try {
    await api('/auth/logout', { method: 'POST' });
    window.setAccountNavUser?.(null);
    elements.profilePanel.hidden = true;
    elements.authPanel.hidden = false;
    showAuthMode('login');
  } catch (error) {
    elements.profileMessage.textContent = error.message;
  } finally {
    event.currentTarget.disabled = false;
  }
});

document.querySelector('#admin-logout-button').addEventListener('click', async (event) => {
  event.currentTarget.disabled = true;
  try {
    await api('/auth/logout', { method: 'POST' });
    elements.adminNotice.hidden = true;
    elements.authPanel.hidden = false;
    window.setAccountNavUser?.(null);
    showAuthMode('login');
  } catch (error) {
    elements.adminMessage.textContent = error.message;
  } finally {
    event.currentTarget.disabled = false;
  }
});

async function initialize() {
  try {
    const user = await (window.accountSessionPromise ?? api('/auth/me'));
    if (!user) {
      showAuthMode('login');
      return;
    }
    window.setAccountNavUser?.(user);
    if (user.accountType === 'customer' || user.role === 'customer') {
      await loadProfile(user);
      return;
    }
    if (user.accountType === 'staff' || user.role === 'admin') {
      window.location.replace('/admin-profile.html');
      return;
    }
    elements.authPanel.hidden = true;
    elements.adminNotice.hidden = false;
  } catch (error) {
    showAuthMode('login');
    if (error.status !== 401) elements.loginMessage.textContent = error.message;
  }
}

initialize();
