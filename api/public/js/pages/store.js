// Página inicial da loja: catálogo, sacola e checkout. As ações extras aparecem
// conforme o perfil logado (cliente salva produtos; equipe cadastra tênis).
import { api } from '../core/http.js';
import { GUEST_SESSION, PERMISSIONS, redirectToLogin } from '../core/auth.js';
import { initHeader } from '../core/header.js';
import { createElement, money } from '../core/dom.js';

const CART_STORAGE_KEY = 'urbanstep:cart';
const CHECKOUT_RETURN_PATH = '/?sacola=1';

const state = {
  products: [],
  stock: [],
  cart: [],
  selectedProduct: null,
  selectedSize: null,
  session: GUEST_SESSION,
  savedProductIds: new Set(),
  toastTimer: null,
};

const elements = {
  productGrid: document.querySelector('#product-grid'),
  catalogMessage: document.querySelector('#catalog-message'),
  resultCount: document.querySelector('#result-count'),
  search: document.querySelector('#search'),
  brandFilter: document.querySelector('#brand-filter'),
  categoryFilter: document.querySelector('#category-filter'),
  sizeFilter: document.querySelector('#size-filter'),
  productDialog: document.querySelector('#product-dialog'),
  adminProductActions: document.querySelector('#admin-product-actions'),
  adminProductDialog: document.querySelector('#admin-product-dialog'),
  adminProductForm: document.querySelector('#admin-product-form'),
  adminProductMessage: document.querySelector('#admin-product-message'),
  adminProductSubmit: document.querySelector('#submit-product'),
  productStockRows: document.querySelector('#product-stock-rows'),
  productImage: document.querySelector('#new-product-image'),
  cartDialog: document.querySelector('#cart-dialog'),
  cartItems: document.querySelector('#cart-items'),
  cartEmpty: document.querySelector('#cart-empty'),
  cartSummary: document.querySelector('#cart-summary'),
  checkoutPanel: document.querySelector('#checkout-panel'),
  checkoutTitle: document.querySelector('#checkout-title'),
  checkoutCopy: document.querySelector('#checkout-copy'),
  checkoutMessage: document.querySelector('#checkout-message'),
  submitOrder: document.querySelector('#submit-order'),
  toast: document.querySelector('#toast'),
};

function productStock(productId) {
  return state.stock.filter((item) => Number(item.produtoId) === Number(productId));
}

function availableSizes(productId) {
  return productStock(productId).filter((item) => Number(item.quantidade) > 0);
}

function finalPrice(product) {
  return Number(product.precoPromocional ?? product.preco);
}

function productTone(productId) {
  return ((Number(productId) - 1) % 6) + 1;
}

function showCatalogMessage(message, isError = false) {
  elements.catalogMessage.textContent = message;
  elements.catalogMessage.classList.toggle('is-error', isError);
}

function populateFilters(brands, categories) {
  for (const brand of brands) {
    const option = createElement('option', '', brand.nome);
    option.value = brand.id;
    elements.brandFilter.append(option);
  }

  for (const category of categories) {
    const option = createElement('option', '', category.nome);
    option.value = category.id;
    elements.categoryFilter.append(option);
  }

  const sizes = [...new Set(state.stock.map((item) => Number(item.tamanho)))]
    .filter((size) => Number.isInteger(size))
    .sort((a, b) => a - b);
  for (const size of sizes) {
    const option = createElement('option', '', `BR ${size}`);
    option.value = size;
    elements.sizeFilter.append(option);
  }
}

function populateProductFormOptions(brands, categories) {
  const brandSelect = document.querySelector('#new-product-brand');
  const categorySelect = document.querySelector('#new-product-category');
  for (const brand of brands) brandSelect.append(new Option(brand.nome, String(brand.id)));
  for (const category of categories) categorySelect.append(new Option(category.nome, String(category.id)));
}

function addProductStockRow() {
  const row = createElement('div', 'product-stock-row');
  const size = document.createElement('select');
  size.setAttribute('aria-label', 'Numeração');
  size.required = true;
  size.append(new Option('Tamanho', ''));
  for (let value = 30; value <= 50; value += 1) size.append(new Option(`BR ${value}`, String(value)));

  const quantity = document.createElement('input');
  quantity.type = 'number';
  quantity.min = '0';
  quantity.step = '1';
  quantity.value = '1';
  quantity.required = true;
  quantity.setAttribute('aria-label', 'Quantidade');

  const remove = createElement('button', 'admin-stock-remove', 'Remover');
  remove.type = 'button';
  remove.addEventListener('click', () => row.remove());
  row.append(size, quantity, remove);
  elements.productStockRows.append(row);
}

function validProductStock() {
  const sizes = new Set();
  const stock = [...elements.productStockRows.querySelectorAll('.product-stock-row')].map((row) => ({
    tamanho: Number(row.querySelector('select').value),
    quantidade: Number(row.querySelector('input').value),
  }));
  const valid = stock.length > 0
    && stock.every((item) => Number.isInteger(item.tamanho)
      && item.tamanho >= 30 && item.tamanho <= 50
      && Number.isInteger(item.quantidade) && item.quantidade >= 0
      && !sizes.has(item.tamanho) && sizes.add(item.tamanho))
    && stock.some((item) => item.quantidade > 0);
  if (!valid) throw new Error('Informe tamanhos únicos entre 30 e 50 e ao menos uma quantidade disponível.');
  return stock;
}

async function reloadCatalogProducts() {
  const [products, stock] = await Promise.all([api('/produtos'), api('/estoque')]);
  state.products = products;
  state.stock = stock;
  renderProducts();
}

async function submitProduct(event) {
  event.preventDefault();
  elements.adminProductMessage.textContent = '';
  elements.adminProductSubmit.disabled = true;
  let uploadedImageId = null;
  let productCreated = false;

  try {
    const form = new FormData(elements.adminProductForm);
    const stock = validProductStock();
    const file = elements.productImage.files[0];
    if (file && file.size > 4 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 4 MB.');

    let imagemUrl = null;
    if (file) {
      const uploaded = await api('/admin/product-images', {
        method: 'POST',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      uploadedImageId = uploaded.imageId;
      imagemUrl = uploaded.imagemUrl;
    }

    const precoPromocional = form.get('precoPromocional');
    const productData = {
      nome: String(form.get('nome')).trim(),
      descricao: String(form.get('descricao')).trim() || null,
      marcaId: Number(form.get('marcaId')),
      categoriaId: Number(form.get('categoriaId')),
      genero: form.get('genero'),
      cor: String(form.get('cor')).trim() || null,
      material: String(form.get('material')).trim() || null,
      preco: Number(form.get('preco')),
      precoPromocional: precoPromocional ? Number(precoPromocional) : null,
      imagemUrl,
      ativo: true,
      estoque: stock,
    };
    const product = await api('/produtos', {
      method: 'POST',
      body: JSON.stringify(productData),
    });
    productCreated = true;
    elements.adminProductDialog.close();
    elements.adminProductForm.reset();
    elements.productStockRows.replaceChildren();
    addProductStockRow();

    try {
      await reloadCatalogProducts();
      showToast(`${product.nome} foi cadastrado para venda.`);
    } catch (error) {
      showToast(`Tênis #${product.id} cadastrado; não foi possível atualizar a lista: ${error.message}`);
    }
  } catch (error) {
    let cleanupMessage = '';
    if (uploadedImageId && !productCreated) {
      try {
        await api(`/admin/product-images/${encodeURIComponent(uploadedImageId)}`, { method: 'DELETE' });
      } catch (cleanupError) {
        cleanupMessage = ` A imagem temporária não pôde ser removida: ${cleanupError.message}`;
      }
    }
    elements.adminProductMessage.textContent = `${error.message}${cleanupMessage}`;
  } finally {
    elements.adminProductSubmit.disabled = false;
  }
}

function filteredProducts() {
  const term = elements.search.value.trim().toLocaleLowerCase('pt-BR');
  const brandId = elements.brandFilter.value;
  const categoryId = elements.categoryFilter.value;
  const size = elements.sizeFilter.value;

  return state.products.filter((product) => {
    const matchesText = !term
      || `${product.nome} ${product.marca?.nome ?? ''}`.toLocaleLowerCase('pt-BR').includes(term);
    const matchesBrand = !brandId || String(product.marcaId) === brandId;
    const matchesCategory = !categoryId || String(product.categoriaId) === categoryId;
    const matchesSize = !size || availableSizes(product.id).some((item) => Number(item.tamanho) === Number(size));
    return matchesText && matchesBrand && matchesCategory && matchesSize;
  });
}

function renderProducts() {
  const products = filteredProducts();
  elements.productGrid.replaceChildren();
  elements.resultCount.textContent = `${products.length} ${products.length === 1 ? 'modelo' : 'modelos'}`;

  if (!products.length) {
    elements.productGrid.append(createElement('p', 'empty-state', 'Nenhum modelo encontrado com esses filtros.'));
    return;
  }

  for (const product of products) {
    const sizes = productStock(product.id);
    const availableCount = sizes.reduce((total, item) => total + Math.max(0, Number(item.quantidade)), 0);
    const card = createElement('article', 'product-card');
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `${product.marca?.nome ?? ''} ${product.nome}, ${money.format(finalPrice(product))}`);

    const art = createElement('div', 'product-art');
    art.dataset.tone = productTone(product.id);
    const brand = createElement('span', 'art-brand', product.marca?.nome ?? 'UrbanStep');
    art.append(brand);
    if (product.imagemUrl) {
      const image = createElement('img', 'product-image');
      image.src = product.imagemUrl;
      image.alt = '';
      image.loading = 'lazy';
      image.addEventListener('error', () => image.remove(), { once: true });
      art.append(image);
    }

    const badge = createElement('span', `product-badge${availableCount ? '' : ' is-muted'}`, availableCount ? 'Em estoque' : 'Indisponível');
    art.append(badge);

    const info = createElement('div', 'product-info');
    info.append(createElement('p', 'product-brand', product.marca?.nome ?? ''));
    info.append(createElement('h3', 'product-name', product.nome));
    const bottom = createElement('div', 'product-bottom');
    const price = createElement('p', 'product-price', money.format(finalPrice(product)));
    if (product.precoPromocional) {
      price.append(createElement('span', 'old-price', money.format(Number(product.preco))));
    }
    bottom.append(price, createElement('span', 'product-stock', availableCount ? `${availableCount} pares` : 'Sem estoque'));
    info.append(bottom);
    card.append(art, info);

    card.addEventListener('click', () => openProduct(product));
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openProduct(product);
      }
    });
    elements.productGrid.append(card);
  }
}

function openProduct(product) {
  state.selectedProduct = product;
  const sizes = productStock(product.id).sort((a, b) => Number(a.tamanho) - Number(b.tamanho));
  state.selectedSize = sizes.find((item) => Number(item.quantidade) > 0) ?? null;

  const art = document.querySelector('#dialog-product-art');
  art.dataset.tone = productTone(product.id);
  const artBrand = createElement('span', 'art-brand', product.marca?.nome ?? 'UrbanStep');
  art.replaceChildren(artBrand);
  if (product.imagemUrl) {
    const image = createElement('img', 'dialog-product-image');
    image.src = product.imagemUrl;
    image.alt = product.nome;
    image.addEventListener('error', () => image.remove(), { once: true });
    art.append(image);
  }
  document.querySelector('#dialog-product-brand').textContent = `${product.marca?.nome ?? ''} · ${product.categoria?.nome ?? ''}`;
  document.querySelector('#dialog-product-name').textContent = product.nome;
  document.querySelector('#dialog-product-description').textContent = product.descricao || 'Um modelo selecionado para acompanhar sua rotina.';

  const price = document.querySelector('#dialog-product-price');
  price.replaceChildren(document.createTextNode(money.format(finalPrice(product))));
  if (product.precoPromocional) {
    price.append(createElement('span', 'old-price', money.format(Number(product.preco))));
  }

  renderSizeOptions(sizes);
  updateSaveButton();
  elements.productDialog.showModal();
}

function updateSaveButton() {
  const button = document.querySelector('#save-product');
  button.hidden = state.session.staff;
  const saved = state.savedProductIds.has(Number(state.selectedProduct?.id));
  button.textContent = saved ? 'Remover dos itens salvos' : 'Salvar produto';
  button.setAttribute('aria-pressed', String(saved));
}

function openLoginForSaving(productId) {
  redirectToLogin(`/?salvar=${encodeURIComponent(productId)}`);
}

async function toggleSavedProduct() {
  const product = state.selectedProduct;
  if (!product) return;
  if (!state.session.customer) {
    openLoginForSaving(product.id);
    return;
  }

  const saved = state.savedProductIds.has(Number(product.id));
  try {
    if (saved) {
      await api(`/itens-salvos/${product.id}`, { method: 'DELETE' });
      state.savedProductIds.delete(Number(product.id));
      showToast('Produto removido dos itens salvos.');
    } else {
      await api('/itens-salvos', {
        method: 'POST',
        body: JSON.stringify({ produtoId: product.id }),
      });
      state.savedProductIds.add(Number(product.id));
      showToast('Produto salvo na sua conta.');
    }
    updateSaveButton();
  } catch (error) {
    if (error.status === 401) {
      openLoginForSaving(product.id);
      return;
    }
    showToast(error.message);
  }
}

function renderSizeOptions(sizes) {
  const container = document.querySelector('#dialog-size-options');
  container.replaceChildren();
  const availableCount = sizes.reduce((total, item) => total + Math.max(0, Number(item.quantidade)), 0);
  document.querySelector('#dialog-stock-note').textContent = availableCount ? `${availableCount} pares disponíveis` : 'Sem estoque';

  for (const item of sizes) {
    const available = Number(item.quantidade) > 0;
    const button = createElement('button', 'size-option', String(item.tamanho));
    button.type = 'button';
    button.disabled = !available;
    button.setAttribute('aria-pressed', String(state.selectedSize?.id === item.id));
    button.setAttribute('aria-label', `Tamanho ${item.tamanho}${available ? '' : ', indisponível'}`);
    button.addEventListener('click', () => {
      state.selectedSize = item;
      for (const option of container.children) option.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
    });
    container.append(button);
  }

  const addButton = document.querySelector('#add-to-cart');
  addButton.disabled = !state.selectedSize;
}

function addToCart() {
  if (!state.selectedSize || !state.selectedProduct) return;
  const existing = state.cart.find((line) => Number(line.stock.id) === Number(state.selectedSize.id));
  const inStock = Number(state.selectedSize.quantidade);
  if (existing && existing.quantity >= inStock) {
    showToast('Não há mais pares disponíveis nesse tamanho.');
    return;
  }
  if (existing) existing.quantity += 1;
  else state.cart.push({ product: state.selectedProduct, stock: state.selectedSize, quantity: 1 });

  updateCart();
  elements.productDialog.close();
  showToast('Adicionado à sacola.');
}

function cartQuantity() {
  return state.cart.reduce((total, line) => total + line.quantity, 0);
}

function cartTotal() {
  return state.cart.reduce((total, line) => total + finalPrice(line.product) * line.quantity, 0);
}

function updateCart() {
  const quantity = cartQuantity();
  document.querySelector('#cart-count').textContent = String(quantity);
  document.querySelector('#cart-title-count').textContent = quantity ? `(${quantity})` : '';
  elements.cartItems.replaceChildren();
  elements.cartEmpty.hidden = quantity > 0;
  elements.cartSummary.hidden = quantity === 0;
  elements.checkoutPanel.hidden = true;
  document.querySelector('#cart-total').textContent = money.format(cartTotal());
  persistCart();

  for (const [index, line] of state.cart.entries()) {
    const row = createElement('div', 'cart-line');
    const art = createElement('div', 'cart-line-art', line.product.marca?.nome ?? 'US');
    const info = createElement('div');
    info.append(createElement('p', 'cart-line-name', line.product.nome));
    info.append(createElement('p', 'cart-line-detail', `Tam. ${line.stock.tamanho} · ${line.quantity} ${line.quantity === 1 ? 'par' : 'pares'}`));
    const remove = createElement('button', 'cart-remove', 'Remover');
    remove.type = 'button';
    remove.addEventListener('click', () => {
      state.cart.splice(index, 1);
      updateCart();
    });
    info.append(remove);
    row.append(art, info, createElement('p', 'cart-line-price', money.format(finalPrice(line.product) * line.quantity)));
    elements.cartItems.append(row);
  }
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('is-visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => elements.toast.classList.remove('is-visible'), 2200);
}

function persistCart() {
  try {
    const lines = state.cart.map((line) => ({
      productId: line.product.id,
      stockId: line.stock.id,
      quantity: line.quantity,
    }));
    sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Sem armazenamento disponível: a sacola continua funcionando apenas nesta página.
  }
}

function restoreCart() {
  let saved = [];
  try {
    saved = JSON.parse(sessionStorage.getItem(CART_STORAGE_KEY) ?? '[]');
  } catch {
    saved = [];
  }
  state.cart = (Array.isArray(saved) ? saved : []).map((line) => {
    const product = state.products.find((item) => Number(item.id) === Number(line.productId));
    const stock = state.stock.find((item) => Number(item.id) === Number(line.stockId));
    if (!product || !stock) return null;
    const quantity = Math.min(Number(line.quantity), Number(stock.quantidade));
    return quantity > 0 ? { product, stock, quantity } : null;
  }).filter(Boolean);
  updateCart();
}

function renderCheckout() {
  const { session } = state;
  elements.checkoutMessage.textContent = '';
  elements.submitOrder.hidden = false;
  if (session.customer) {
    elements.checkoutTitle.textContent = 'Confirmar pedido';
    elements.checkoutCopy.textContent = `Pedido em nome de ${session.user.nome} (${session.user.email}).`;
    elements.submitOrder.textContent = 'Confirmar pedido';
  } else if (session.authenticated) {
    elements.checkoutTitle.textContent = 'Conta da equipe';
    elements.checkoutCopy.textContent = 'Pedidos são registrados por contas de cliente. Saia e entre com uma conta de cliente para comprar.';
    elements.submitOrder.hidden = true;
  } else {
    elements.checkoutTitle.textContent = 'Entre para finalizar';
    elements.checkoutCopy.textContent = 'Entre ou crie sua conta para registrar o pedido. Sua sacola fica guardada.';
    elements.submitOrder.textContent = 'Entrar e finalizar';
  }
}

function openCheckout() {
  elements.cartSummary.hidden = true;
  elements.checkoutPanel.hidden = false;
  renderCheckout();
  elements.submitOrder.focus();
}

async function createOrder() {
  if (!state.session.authenticated) {
    redirectToLogin(CHECKOUT_RETURN_PATH);
    return;
  }
  if (!state.session.customer) return;

  elements.checkoutMessage.textContent = '';
  elements.submitOrder.disabled = true;
  try {
    const order = await api('/pedidos', {
      method: 'POST',
      body: JSON.stringify({
        usuarioId: state.session.user.id,
        itens: state.cart.map((line) => ({ estoqueId: line.stock.id, quantidade: line.quantity })),
      }),
    });

    document.querySelector('#confirmation-copy').textContent = `Seu pedido #${order.id} foi registrado. Total: ${money.format(Number(order.total))}.`;
    for (const line of state.cart) {
      line.stock.quantidade = Math.max(0, Number(line.stock.quantidade) - line.quantity);
    }
    state.cart = [];
    renderProducts();
    updateCart();
    elements.cartSummary.hidden = true;
    elements.cartEmpty.hidden = true;
    document.querySelector('#order-confirmation').hidden = false;
  } catch (error) {
    if (error.status === 401) {
      redirectToLogin(CHECKOUT_RETURN_PATH);
      return;
    }
    elements.checkoutMessage.textContent = error.message;
  } finally {
    elements.submitOrder.disabled = false;
  }
}

function resetCartDialog() {
  document.querySelector('#order-confirmation').hidden = true;
  elements.checkoutPanel.hidden = true;
  elements.checkoutMessage.textContent = '';
}

function openProductForm() {
  if (state.session.can(PERMISSIONS.createProduct)) elements.adminProductDialog.showModal();
}

function bindEvents() {
  elements.search.addEventListener('input', renderProducts);
  elements.brandFilter.addEventListener('change', renderProducts);
  elements.categoryFilter.addEventListener('change', renderProducts);
  elements.sizeFilter.addEventListener('change', renderProducts);

  document.querySelector('#clear-filters').addEventListener('click', () => {
    elements.search.value = '';
    elements.brandFilter.value = '';
    elements.categoryFilter.value = '';
    elements.sizeFilter.value = '';
    renderProducts();
  });

  document.querySelector('#open-cart').addEventListener('click', () => {
    updateCart();
    elements.cartDialog.showModal();
  });
  document.querySelectorAll('[data-close-product]').forEach((button) => {
    button.addEventListener('click', () => elements.productDialog.close());
  });
  document.querySelectorAll('[data-close-cart]').forEach((button) => {
    button.addEventListener('click', () => {
      resetCartDialog();
      elements.cartDialog.close();
    });
  });
  document.querySelector('#add-to-cart').addEventListener('click', addToCart);
  document.querySelector('#save-product').addEventListener('click', toggleSavedProduct);
  document.querySelector('#start-checkout').addEventListener('click', openCheckout);
  elements.submitOrder.addEventListener('click', createOrder);
  document.querySelector('#open-product-form').addEventListener('click', openProductForm);
  document.querySelector('#close-product-form').addEventListener('click', () => elements.adminProductDialog.close());
  document.querySelector('#add-product-stock-row').addEventListener('click', addProductStockRow);
  elements.adminProductForm.addEventListener('submit', submitProduct);
  elements.cartDialog.addEventListener('close', resetCartDialog);
}

async function handleRequestedAction(params) {
  const savedProductId = Number(params.get('salvar'));
  if (state.session.customer && Number.isInteger(savedProductId) && savedProductId > 0) {
    const product = state.products.find((item) => Number(item.id) === savedProductId);
    if (product && !state.savedProductIds.has(savedProductId)) {
      state.selectedProduct = product;
      await toggleSavedProduct();
    }
  }

  const requestedProductId = Number(params.get('produto'));
  if (Number.isInteger(requestedProductId) && requestedProductId > 0) {
    const product = state.products.find((item) => Number(item.id) === requestedProductId);
    if (product) openProduct(product);
  }

  if (params.has('sacola') && state.cart.length) {
    elements.cartDialog.showModal();
    openCheckout();
  }

  if (params.get('acao') === 'cadastrar-tenis') openProductForm();

  if ([...params.keys()].length) window.history.replaceState(null, '', '/#catalogo');
}

async function initialize() {
  bindEvents();
  const sessionPromise = initHeader();
  try {
    const [products, brands, categories, stock] = await Promise.all([
      api('/produtos'),
      api('/marcas'),
      api('/categorias'),
      api('/estoque'),
    ]);
    state.products = products;
    state.stock = stock;
    state.session = await sessionPromise;

    if (state.session.customer) {
      try {
        const savedItems = await api('/itens-salvos');
        state.savedProductIds = new Set(savedItems.map((item) => Number(item.produtoId)));
      } catch (error) {
        showToast(error.message);
      }
    }

    if (state.session.can(PERMISSIONS.createProduct)) {
      elements.adminProductActions.hidden = false;
      populateProductFormOptions(brands, categories);
      addProductStockRow();
    }

    populateFilters(brands, categories);
    showCatalogMessage('');
    renderProducts();
    restoreCart();
    await handleRequestedAction(new URLSearchParams(window.location.search));
  } catch (error) {
    showCatalogMessage(`${error.message} Verifique se a API está em execução e tente recarregar a página.`, true);
  }
}

initialize();
