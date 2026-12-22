let catalogProducts = [];
let catalogStatus = '';
const productsById = new Map();
const categoryById = new Map(categories.map(category => [category.id, category]));
const quantityPattern = /^(?:[0-9]+(?:\.[0-9]{1,3})?|\.[0-9]{1,3})$/;
const pageSize = 8;

function readSaved(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The order still works for the current visit if browser storage is unavailable.
  }
}

function isValidQuantity(value) {
  return quantityPattern.test(value) && Number(value) > 0 && Number(value) <= 9999;
}

const savedOrder = readSaved('jd-order', []);
const order = new Map();
function restoreOrder() {
  if (Array.isArray(savedOrder)) {
    for (const entry of savedOrder) {
      if (!entry || !productsById.has(entry.id) || !Object.hasOwn(units, entry.unit)
        || !isValidQuantity(entry.quantity)) continue;
      order.set(entry.id, { quantity: String(entry.quantity), unit: entry.unit });
    }
  }
}

const state = {
  language: readSaved('jd-language', 'en') === 'hi' ? 'hi' : 'en',
  category: 'all',
  showAll: false
};

const languageButton = document.querySelector('#language');
const categoryCards = document.querySelector('#category-cards');
const filters = document.querySelector('#filters');
const productGrid = document.querySelector('#product-grid');
const featuredGrid = document.querySelector('#featured-grid');
const search = document.querySelector('#search');
const showMore = document.querySelector('#show-more');
const retryCatalog = document.querySelector('#retry-catalog');
const orderDialog = document.querySelector('#order-dialog');
const orderItems = document.querySelector('#order-items');
const orderForm = document.querySelector('#order-form');
const orderOptions = document.querySelector('#order-options');
const deliveryArea = document.querySelector('#delivery-area');
const requestOrderButton = document.querySelector('#submit-order-request');
const orderRequestStatus = document.querySelector('#order-request-status');
const orderConfirmation = document.querySelector('#order-confirmation');
const trackOrderLink = document.querySelector('#track-order-link');
const sendOrder = document.querySelector('#send-order');
const notice = document.querySelector('#notice');
let noticeTimer;
let orderSending = false;
let pendingOrder;
let requestMessage;
let confirmedOrderId;

function translate(key) {
  return text[key]?.[state.language === 'en' ? 0 : 1];
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function icon(name) {
  const namespace = 'http://www.w3.org/2000/svg';
  const graphic = document.createElementNS(namespace, 'svg');
  const use = document.createElementNS(namespace, 'use');
  graphic.setAttribute('class', 'icon');
  graphic.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + name);
  graphic.append(use);
  return graphic;
}

function updateLanguage() {
  document.documentElement.lang = state.language;
  document.title = translate('pageTitle');
  for (const node of document.querySelectorAll('[data-text]')) {
    const value = translate(node.dataset.text);
    if (value !== undefined) node.textContent = value;
  }
  for (const [attribute, key] of [['aria-label', 'label'], ['placeholder', 'placeholder'], ['alt', 'alt']]) {
    for (const node of document.querySelectorAll('[data-' + key + ']')) {
      const value = translate(node.dataset[key]);
      if (value !== undefined) node.setAttribute(attribute, value);
    }
  }
  const english = state.language === 'en';
  languageButton.textContent = english ? 'हिन्दी' : 'English';
  languageButton.lang = english ? 'hi' : 'en';
  languageButton.setAttribute('aria-label', english ? 'वेबसाइट हिंदी में देखें' : 'View website in English');
  renderCategories();
  renderFilters();
  renderProducts();
  renderFeatured();
  if (!catalogStatus) renderOrder();
  if (orderRequestStatus && requestMessage) {
    orderRequestStatus.textContent = translate(requestMessage) + (confirmedOrderId ? ': ' + confirmedOrderId : '');
  }
}

function renderFeatured() {
  if (!featuredGrid) return;
  const selections = catalogProducts.filter(product => product.featured);
  featuredGrid.closest('section').hidden = selections.length === 0;
  featuredGrid.replaceChildren(...selections.map(product => {
    const row = element('li');
    const link = element('a', 'featured-card');
    link.href = 'product.html?id=' + encodeURIComponent(product.id);
    const photo = element('img');
    photo.src = catalogBackend.photo(product);
    photo.alt = '';
    photo.loading = 'lazy';
    link.append(photo, element('strong', '', product[state.language]), icon('diagonal'));
    row.append(link);
    return row;
  }));
}

function renderCategories() {
  categoryCards.replaceChildren(...categories.map(category => {
    const card = element('a', 'category-card');
    const photo = element('img');
    photo.src = 'assets/' + category.image + '.webp';
    photo.alt = '';
    photo.width = 650;
    photo.height = 431;
    photo.decoding = 'async';
    card.href = '#browse';
    card.dataset.category = category.id;
    const caption = element('span', 'category-caption');
    caption.append(element('strong', '', category[state.language]), icon('diagonal'));
    card.append(photo, caption);
    return card;
  }));
}

function renderFilters() {
  const options = [{ id: 'all', [state.language]: translate('all') }, ...categories];
  filters.replaceChildren(...options.map(category => {
    const button = element('button', 'filter', category[state.language]);
    button.type = 'button';
    button.dataset.category = category.id;
    button.setAttribute('aria-pressed', category.id === state.category);
    return button;
  }));
}

function normalizeSearch(value) {
  return value.normalize('NFC').toLowerCase().trim();
}

function renderProducts() {
  const query = normalizeSearch(search.value);
  const matching = catalogProducts.filter(product => {
    const inCategory = state.category === 'all' || product.category === state.category;
    return inCategory && [product.en, product.hi].some(name => normalizeSearch(name).includes(query));
  });
  const visible = state.showAll ? matching : matching.slice(0, pageSize);
  productGrid.replaceChildren(...visible.map(product => {
    const row = element('li', 'product-item');
    const details = element('div', 'product-card-details');
    const thumbnail = element('img', 'product-thumbnail');
    thumbnail.src = catalogBackend.photo(product);
    thumbnail.alt = '';
    thumbnail.loading = 'lazy';
    thumbnail.width = 48;
    thumbnail.height = 48;
    const names = element('div');
    const title = element('h4');
    const link = element('a', 'product-link', product[state.language]);
    link.href = 'product.html?id=' + encodeURIComponent(product.id);
    title.append(link);
    const category = element('p', '', categoryById.get(product.category)[state.language]);
    names.append(title, category);
    details.append(thumbnail, names);
    const addButton = element('button', 'add-button');
    addButton.type = 'button';
    addButton.dataset.product = product.id;
    addButton.setAttribute('aria-label', translate('add') + ' ' + product[state.language]);
    addButton.append(icon('plus'), element('span', '', translate('add')));
    row.append(details, addButton);
    return row;
  }));
  const message = document.querySelector('#catalog-message');
  message.hidden = !catalogStatus;
  message.textContent = catalogStatus ? translate(catalogStatus) : '';
  if (retryCatalog) retryCatalog.hidden = catalogStatus !== 'catalogUnavailable';
  search.disabled = Boolean(catalogStatus);
  document.querySelector('#empty-products').hidden = Boolean(catalogStatus) || matching.length > 0;
  document.querySelector('#result-status').textContent = matching.length + ' ' + translate(matching.length === 1 ? 'item' : 'items');
  showMore.hidden = state.showAll || matching.length <= pageSize;
  showMore.textContent = translate('showMore') + ' (' + matching.length + ')';
}

function saveOrder() {
  save('jd-order', [...order].map(([id, entry]) => ({ id, ...entry })));
  for (const button of document.querySelectorAll('[data-open-order]')) {
    button.querySelector('[data-order-count]').textContent = order.size;
    button.setAttribute('aria-label', translate('orderList') + ' (' + order.size + ')');
  }
}

function validQuantity(input) {
  input.setCustomValidity(isValidQuantity(input.value) || input.value === '' ? '' : translate('quantityRange'));
}

function renderOrder() {
  const rows = [...order].map(([id, entry]) => {
    const product = productsById.get(id);
    const name = product[state.language];
    const row = element('li', 'order-item');
    row.dataset.product = id;
    const title = element('strong', 'order-name', name);
    const quantityLabel = element('label', 'quantity-label');
    const quantity = element('input', 'quantity');
    quantity.required = true;
    quantity.inputMode = 'decimal';
    quantity.maxLength = 8;
    quantity.value = entry.quantity;
    quantity.setAttribute('aria-label', translate('quantity') + ' — ' + name);
    quantityLabel.append(element('span', '', translate('quantity')), quantity);
    const unitLabel = element('label', 'quantity-label');
    const unit = element('select', 'unit');
    unit.setAttribute('aria-label', translate('unit') + ' — ' + name);
    for (const [value, display] of Object.entries(units)) {
      const option = element('option', '', display[state.language]);
      option.value = value;
      unit.append(option);
    }
    unit.value = entry.unit;
    unitLabel.append(element('span', '', translate('unit')), unit);
    const remove = element('button', 'icon-button remove-button');
    remove.type = 'button';
    remove.setAttribute('aria-label', translate('remove') + ' ' + name);
    remove.append(icon('close'));
    row.append(title, quantityLabel, unitLabel, remove);
    return row;
  });
  orderItems.replaceChildren(...rows);
  document.querySelector('#order-empty').hidden = order.size > 0;
  sendOrder.disabled = orderSending || order.size === 0;
  if (requestOrderButton) requestOrderButton.disabled = sendOrder.disabled || !catalogBackend.configured;
  if (orderOptions) {
    orderOptions.hidden = order.size === 0;
    orderOptions.disabled = order.size === 0;
  }
  saveOrder();
}

function selectCategory(id) {
  state.category = id;
  state.showAll = false;
  for (const filter of filters.children) {
    filter.setAttribute('aria-pressed', filter.dataset.category === id);
  }
  renderProducts();
}

languageButton.addEventListener('click', () => {
  state.language = state.language === 'en' ? 'hi' : 'en';
  save('jd-language', state.language);
  updateLanguage();
});

categoryCards.addEventListener('click', event => {
  const card = event.target.closest('[data-category]');
  if (card) {
    search.value = '';
    selectCategory(card.dataset.category);
  }
});

filters.addEventListener('click', event => {
  const button = event.target.closest('[data-category]');
  if (button) selectCategory(button.dataset.category);
});

search.addEventListener('input', () => {
  state.showAll = false;
  renderProducts();
});

showMore.addEventListener('click', () => {
  state.showAll = true;
  renderProducts();
  productGrid.children[pageSize]?.querySelector('button').focus();
});

productGrid.addEventListener('click', event => {
  const button = event.target.closest('[data-product]');
  if (!button) return;
  addToOrder(productsById.get(button.dataset.product));
});

function addToOrder(product) {
  const entry = order.get(product.id);
  const quantity = entry ? Math.min(Number(entry.quantity) + 1, 9999) : 1;
  order.set(product.id, { quantity: String(Number(quantity.toFixed(3))), unit: entry?.unit ?? product.unit });
  renderOrder();
  notice.textContent = product[state.language] + ' · ' + translate('added');
  notice.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => notice.classList.remove('visible'), 3400);
}

for (const button of document.querySelectorAll('[data-open-order]')) {
  button.addEventListener('click', () => orderDialog.showModal());
}

orderDialog.addEventListener('click', event => {
  if (event.target !== orderDialog) return;
  const rect = orderDialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
    orderDialog.close();
  }
});

orderItems.addEventListener('click', event => {
  if (!event.target.closest('.remove-button')) return;
  const row = event.target.closest('.order-item');
  const next = row.nextElementSibling ?? row.previousElementSibling;
  order.delete(row.dataset.product);
  renderOrder();
  const focusTarget = next
    ? [...orderItems.children].find(item => item.dataset.product === next.dataset.product)?.querySelector('.remove-button')
    : orderDialog.querySelector('[autofocus]');
  focusTarget?.focus();
});

orderItems.addEventListener('input', event => {
  const row = event.target.closest('.order-item');
  if (!row) return;
  const entry = order.get(row.dataset.product);
  if (event.target.matches('.quantity')) {
    validQuantity(event.target);
    if (isValidQuantity(event.target.value)) entry.quantity = event.target.value;
  } else if (event.target.matches('.unit')) {
    entry.unit = event.target.value;
  }
  saveOrder();
});

orderForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!order.size || orderSending) return;
  const lines = [...order].map(([id, entry]) =>
    '• ' + productsById.get(id)[state.language] + ' — ' + entry.quantity + ' ' + units[entry.unit][state.language]);
  const fields = new FormData(orderForm);
  const method = fields.get('fulfilment');
  const area = fields.get('area')?.trim();
  const time = fields.get('time');
  const details = [];
  if (method === 'pickup' || method === 'homeDelivery') details.push(translate(method));
  if (method === 'homeDelivery' && area) details.push(translate('locality') + ': ' + area);
  if (time) details.push(translate('preferredTimeLabel') + ': ' + time + ' IST');
  const message = [translate('messageIntro'), '', ...lines, '', ...details];
  if (details.length) message.push('');
  message.push(translate('messageEnd'));
  if (event.submitter?.value !== 'request') {
    openShopWhatsApp(message);
    return;
  }

  confirmedOrderId = undefined;
  orderConfirmation.hidden = true;
  if (trackOrderLink) trackOrderLink.href = 'track.html';
  const setStatus = key => {
    requestMessage = key;
    orderRequestStatus.textContent = translate(key) + (confirmedOrderId ? ': ' + confirmedOrderId : '');
  };
  if (method !== 'pickup' && method !== 'homeDelivery') {
    setStatus('orderChoose');
    orderForm.elements.fulfilment.focus();
    return;
  }
  const phone = (fields.get('phone') ?? '').replace(/[\s()+-]/g, '').replace(/^91(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(phone)) {
    setStatus('orderPhoneInvalid');
    orderForm.elements.phone.focus();
    return;
  }
  if (method === 'homeDelivery' && !area) {
    orderForm.elements.area.focus();
    return;
  }
  const snapshot = [...order].map(([id, entry]) => ({
    id, quantity: String(Number(entry.quantity)), unit: entry.unit
  }));
  const payload = {
    p_method: method === 'pickup' ? 'pickup' : 'delivery',
    p_phone: phone, p_area: area ?? '', p_time: time ?? '', p_items: snapshot
  };
  const serialized = JSON.stringify(payload);
  if (pendingOrder?.content !== serialized) pendingOrder = { content: serialized, id: crypto.randomUUID() };
  setStatus('orderRequestSending');
  orderSending = true;
  sendOrder.disabled = true;
  requestOrderButton.disabled = true;
  try {
    confirmedOrderId = await catalogBackend.submitOrder({ ...payload, p_request: pendingOrder.id });
    setStatus('orderRequestSaved');
    orderConfirmation.href = shopWhatsAppUrl([translate('orderReference') + ': ' + confirmedOrderId, '', ...message]);
    orderConfirmation.hidden = false;
    if (trackOrderLink) trackOrderLink.href = 'track.html?id=' + encodeURIComponent(confirmedOrderId);
    for (const line of snapshot) {
      const current = order.get(line.id);
      if (current && Number(current.quantity) === Number(line.quantity) && current.unit === line.unit) {
        order.delete(line.id);
      }
    }
    pendingOrder = undefined;
    orderForm.elements.phone.value = '';
  } catch {
    setStatus('orderRequestFailed');
  } finally {
    orderSending = false;
    renderOrder();
  }
});

orderForm.elements.fulfilment?.addEventListener('change', event => {
  const delivery = event.target.value === 'homeDelivery';
  deliveryArea.hidden = !delivery;
  orderForm.elements.area.required = delivery;
  orderForm.elements.area.disabled = !delivery;
  const showPhone = catalogBackend.configured && Boolean(event.target.value);
  if (orderForm.elements.phone) {
    document.querySelector('#order-phone-field').hidden = !showPhone;
    document.querySelector('#order-privacy').hidden = !showPhone;
  }
});

async function startCatalog() {
  catalogStatus = 'loadingCatalog';
  updateLanguage();
  try {
    catalogProducts = await catalogBackend.list();
  } catch {
    catalogStatus = 'catalogUnavailable';
    updateLanguage();
    return;
  }
  catalogStatus = '';
  for (const product of catalogProducts) productsById.set(product.id, product);
  restoreOrder();
  updateLanguage();
  const url = new URL(location.href);
  const id = url.searchParams.get('add');
  if (id !== null) {
    url.searchParams.delete('add');
    history.replaceState(null, '', url);
    const product = productsById.get(id);
    if (product) {
      addToOrder(product);
      if (!orderDialog.open) orderDialog.showModal();
    }
  }
}

retryCatalog?.addEventListener('click', startCatalog);
startCatalog();
