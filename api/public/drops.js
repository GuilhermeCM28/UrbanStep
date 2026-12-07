const elements = {
  grid: document.querySelector('#drops-grid'),
  message: document.querySelector('#drops-message'),
  count: document.querySelector('#drops-count'),
  refresh: document.querySelector('#refresh-drops'),
};

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

let loading = false;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDate(value) {
  const date = parseDropDate(value);
  return Number.isNaN(date.getTime()) ? 'Data indisponível' : dateFormatter.format(date);
}

function parseDropDate(value) {
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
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
  return card;
}

function renderDrops(drops) {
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

elements.refresh.addEventListener('click', loadDrops);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) loadDrops();
});
window.setInterval(() => {
  if (!document.hidden) loadDrops();
}, 30000);

loadDrops();
