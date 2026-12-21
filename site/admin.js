const login = document.querySelector('#login');
const editor = document.querySelector('#product-form');
const panel = document.querySelector('#admin-panel');
const list = document.querySelector('#admin-items');
const signOutButton = document.querySelector('#sign-out');
const notice = document.querySelector('#admin-notice');
const preview = document.querySelector('#admin-preview');
const passwordForm = document.querySelector('#change-password');
const passwordStatus = document.querySelector('#password-status');
let accessToken;
let editing;
let busy = false;

function message(value) {
  notice.textContent = value;
}

function loggedIn(value) {
  login.hidden = value;
  panel.hidden = !value;
  signOutButton.hidden = !value;
  passwordForm.hidden = !value;
  if (!value) {
    editor.reset();
    passwordForm.reset();
    editing = undefined;
    list.replaceChildren();
  }
}

async function run(action, errorMessage) {
  if (busy) return;
  busy = true;
  for (const button of document.querySelectorAll('form button, #admin-panel button, #sign-out')) button.disabled = true;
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
    for (const button of document.querySelectorAll('form button, #admin-panel button, #sign-out')) button.disabled = false;
  }
}

function edit(product) {
  editing = product;
  editor.reset();
  document.querySelector('#editor-title').textContent = product ? 'Edit ' + product.en : 'Add product';
  for (const key of ['en', 'hi', 'category', 'unit', 'description_en', 'description_hi']) {
    if (product) editor.elements[key].value = product[key] ?? '';
  }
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
    name.textContent = product.en;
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

if (catalogBackend.configured) {
  loggedIn(false);
} else {
  message('Admin sign-in will be available after the catalog backend is connected.');
}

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

editor.addEventListener('submit', event => {
  event.preventDefault();
  if (!accessToken) return;
  const fields = new FormData(editor);
  const values = {};
  for (const key of ['en', 'hi', 'category', 'unit', 'description_en', 'description_hi']) {
    values[key] = fields.get(key).trim();
  }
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
