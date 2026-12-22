const login = document.querySelector('#login');
const editor = document.querySelector('#product-form');
const panel = document.querySelector('#admin-panel');
const list = document.querySelector('#admin-items');
const signOutButton = document.querySelector('#sign-out');
const notice = document.querySelector('#admin-notice');
const preview = document.querySelector('#admin-preview');
const passwordForm = document.querySelector('#change-password');
const passwordStatus = document.querySelector('#password-status');
const resetForm = document.querySelector('#reset-password');
const editableFields = ['en', 'hi', 'category', 'unit', 'description_en', 'description_hi',
  'ingredients_en', 'ingredients_hi', 'allergens_en', 'allergens_hi', 'storage_en', 'storage_hi'];
let accessToken;
let editing;
let busy = false;
let recovering = false;

function message(value) {
  notice.textContent = value;
}

function loggedIn(value) {
  login.hidden = value;
  resetForm.hidden = true;
  panel.hidden = !value || recovering;
  signOutButton.hidden = !value;
  passwordForm.hidden = !value;
  ordersDashboard.setAccess(value && !recovering);
  if (!value) {
    recovering = false;
    editor.reset();
    passwordForm.reset();
    editing = undefined;
    list.replaceChildren();
  }
}

async function run(action, errorMessage) {
  if (busy) return;
  busy = true;
  for (const button of document.querySelectorAll('form button, #admin-panel button, #orders-dashboard button, #sign-out')) button.disabled = true;
  try {
    await action();
  } catch (error) {
    if (error.status === 401 && accessToken) {
      accessToken = undefined;
      loggedIn(false);
      message('Your session expired. Sign in again to continue.');
    } else {
      message(error.catalogRequest ? errorMessage + ' (' + error.message + ')' : errorMessage);
    }
  } finally {
    busy = false;
    for (const button of document.querySelectorAll('form button, #admin-panel button, #orders-dashboard button, #sign-out')) button.disabled = false;
  }
}

function edit(product) {
  editing = product;
  editor.reset();
  document.querySelector('#editor-title').textContent = product ? 'Edit ' + product.en : 'Add product';
  for (const key of editableFields) {
    if (product) editor.elements[key].value = product[key] ?? '';
  }
  editor.elements.featured.checked = Boolean(product?.featured);
  preview.hidden = !product;
  if (product) preview.src = catalogBackend.photo(product);
}

function rowButton(label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button-light';
  button.textContent = label;
  button.addEventListener('click', action);
  return button;
}

async function refresh() {
  const items = await catalogBackend.list();
  list.replaceChildren(...items.map(product => {
    const row = document.createElement('li');
    const image = document.createElement('img');
    image.src = catalogBackend.photo(product);
    image.alt = '';
    image.loading = 'lazy';
    const name = document.createElement('strong');
    name.textContent = product.en + (product.featured ? ' · Featured' : '');
    const change = rowButton('Edit', () => {
      edit(product);
      editor.elements.en.focus();
    });
    const remove = rowButton('Remove', () => {
      if (!confirm('Remove ' + product.en + ' from the public catalog?')) return;
      run(async () => {
        const removed = await catalogBackend.remove(accessToken, product);
        if (editing?.id === product.id) edit();
        message(removed ? 'Product removed.' : 'This product changed elsewhere. Review the updated list.');
        await refresh();
      }, 'Could not confirm removal. Refresh before trying again.');
    });
    change.setAttribute('aria-label', 'Edit ' + product.en);
    remove.setAttribute('aria-label', 'Remove ' + product.en);
    row.append(image, name, change, remove);
    return row;
  }));
  if (!items.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No products yet.';
    list.append(empty);
  }
}

for (const category of categories) editor.elements.category.add(new Option(category.en, category.id));
for (const [key, unit] of Object.entries(units)) editor.elements.unit.add(new Option(unit.en, key));
ordersDashboard.connect(() => accessToken, run);

if (!catalogBackend.configured) {
  message('Admin sign-in will be available after the catalog backend is connected.');
} else {
  const callback = new URLSearchParams(location.hash.slice(1));
  const token = callback.get('access_token');
  const error = callback.has('error') || new URLSearchParams(location.search).has('error');
  if (token || error) history.replaceState(null, '', location.pathname);
  if (token && callback.get('type') === 'recovery') {
    message('Checking your password reset link…');
    run(async () => {
      try {
        await catalogBackend.requireAdmin(token);
        accessToken = token;
        recovering = true;
        loggedIn(true);
        message('Enter a new password below.');
        passwordForm.elements.password.focus();
      } catch (error) {
        loggedIn(false);
        throw error;
      }
    }, 'This password reset link could not be verified. Request a new one.');
  } else {
    loggedIn(false);
    if (error) message('This reset link is invalid or has expired. Request a new one.');
  }
}

document.querySelector('#show-reset').addEventListener('click', () => {
  resetForm.elements.email.value = login.elements.email.value;
  login.elements.password.value = '';
  login.hidden = true;
  resetForm.hidden = false;
  message('');
  resetForm.elements.email.focus();
});

document.querySelector('#back-to-login').addEventListener('click', () => {
  loggedIn(false);
  message('');
  login.elements.email.focus();
});

resetForm.addEventListener('submit', event => {
  event.preventDefault();
  const email = resetForm.elements.email.value.trim();
  if (!email) return;
  run(async () => {
    const redirect = new URL('admin.html', location.href);
    await catalogBackend.sendPasswordReset(email, redirect.href);
    message('If this address can receive a reset link, look for it in your inbox.');
  }, 'Could not request a reset link. Try again later.');
});

login.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(login);
  run(async () => {
    try {
      accessToken = await catalogBackend.signIn(fields.get('email').trim(), fields.get('password'));
    } finally {
      login.elements.password.value = '';
    }
    loggedIn(true);
    edit();
    message('');
    await refresh();
  }, 'Could not sign in or load the catalog. Check your credentials and connection.');
});

passwordForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!accessToken) return;
  const password = passwordForm.elements.password.value;
  const confirmation = passwordForm.elements.confirmation.value;
  if (password !== confirmation) {
    passwordStatus.textContent = 'The passwords must match.';
    return;
  }
  run(async () => {
    passwordStatus.textContent = '';
    try {
      await catalogBackend.changePassword(accessToken, password);
      if (recovering) {
        const token = accessToken;
        accessToken = undefined;
        loggedIn(false);
        await catalogBackend.signOut(token, 'global').catch(() => {});
        message('Password reset. Sign in with your new password.');
        return;
      }
      passwordStatus.textContent = 'Password updated. Use your new password the next time you sign in.';
    } catch (error) {
      passwordStatus.textContent = 'Could not update the password. Sign in again if your session has expired.';
      throw error;
    } finally {
      passwordForm.reset();
    }
  }, 'Could not update the password.');
});

signOutButton.addEventListener('click', () => run(async () => {
  const token = accessToken;
  accessToken = undefined;
  loggedIn(false);
  await catalogBackend.signOut(token);
  message('Signed out.');
}, 'Signed out on this page. The server could not confirm the end of the session.'));

document.querySelector('#new-product').addEventListener('click', () => {
  edit();
  editor.elements.en.focus();
});

document.querySelector('#backup-catalog').addEventListener('click', () => run(async () => {
  if (!accessToken || recovering) return;
  const rows = await catalogBackend.list();
  const exportedAt = new Date().toISOString();
  const data = {
    formatVersion: 1,
    exportedAt,
    products: rows.map(row => ({ ...row, photo_url: new URL(catalogBackend.photo(row), location.href).href }))
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'jasbir-dairy-catalog-' + exportedAt.slice(0, 10) + '.json';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  message('Catalog backup prepared with ' + rows.length + ' products.');
}, 'Could not download the catalog backup.'));

editor.addEventListener('submit', event => {
  event.preventDefault();
  if (!accessToken) return;
  const fields = new FormData(editor);
  const values = {};
  for (const key of editableFields) {
    values[key] = fields.get(key).trim();
  }
  values.featured = fields.has('featured');
  if (!values.en || !values.hi) {
    message('Enter a name in both languages.');
    return;
  }
  const file = fields.get('photo');
  if (file.name && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 5242880)) {
    message('Choose a JPEG, PNG, or WebP photo up to 5 MB.');
    return;
  }
  run(async () => {
    const existing = editing;
    if (!existing) {
      const stem = values.en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
      values.id = (stem || 'item') + '-' + crypto.randomUUID().slice(0, 8);
    }
    if (file.name) values.image_path = await catalogBackend.upload(accessToken, file);
    const saved = await catalogBackend.write(accessToken, values, existing);
    if (!saved) {
      message('This product changed elsewhere. Choose it again from the updated list before saving.');
      edit();
    } else {
      message('Product saved.');
      edit(saved);
    }
    await refresh();
  }, 'Could not confirm the save. Check the catalog before trying again.');
});
