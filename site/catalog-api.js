const catalogBackend = (() => {
  const url = backendConfig.url.trim().replace(/\/$/, '');
  const key = backendConfig.publishableKey.trim();
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)
    && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  const columns = 'id,category,en,hi,unit,description_en,description_hi,image_path,revision,position,featured'
    + ',ingredients_en,ingredients_hi,allergens_en,allergens_hi,storage_en,storage_hi';
  const mimeExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  const illustratedProducts = new Set(products.map(product => product.id));

  async function request(path, { token, method = 'GET', body, type, prefer, discardBody = false } = {}) {
    const headers = { apikey: key };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = type ?? 'application/json';
    if (prefer) headers.Prefer = prefer;
    const response = await fetch(url + path, {
      method, headers, body: body && (type ? body : JSON.stringify(body)),
      cache: 'no-store', signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      const route = path.split('?')[0].split('/').slice(1, 4).join('/');
      const code = typeof detail.code === 'string' && /^[0-9A-Z]{5,12}$/.test(detail.code) ? ' · ' + detail.code : '';
      const error = new Error(route + ' · HTTP ' + response.status + code);
      error.status = response.status;
      error.catalogRequest = true;
      throw error;
    }
    if (discardBody || response.status === 204) return null;
    return response.json();
  }

  async function list() {
    if (!configured) return products;
    const items = [];
    const limit = 100;
    for (let offset = 0; ; offset += limit) {
      const page = await request('/rest/v1/jd_products?select=' + columns
        + '&order=position.asc,id.asc&limit=' + limit + '&offset=' + offset);
      items.push(...page);
      if (page.length < limit) return items;
    }
  }

  async function get(id) {
    if (!configured) return products.find(product => product.id === id);
    const rows = await request('/rest/v1/jd_products?select=' + columns + '&id=eq.' + encodeURIComponent(id));
    return rows[0];
  }

  function photo(product) {
    const path = product.image_path;
    if (configured && /^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(path ?? '')) {
      return url + '/storage/v1/object/public/jd-product-photos/' + path;
    }
    if (illustratedProducts.has(product.id)) return 'assets/products/' + product.id + '.webp';
    const category = categories.find(item => item.id === product.category);
    return 'assets/' + category.image + '.webp';
  }

  async function signIn(email, password) {
    const session = await request('/auth/v1/token?grant_type=password', {
      method: 'POST', body: { email, password }
    });
    const token = session.access_token;
    try {
      await requireAdmin(token);
      return token;
    } catch (error) {
      await signOut(token).catch(() => {});
      throw error;
    }
  }

  async function requireAdmin(token) {
    const allowed = await request('/rest/v1/rpc/jd_is_admin', { method: 'POST', token, body: {} });
    if (allowed !== true) throw Error('Account is not a catalog administrator');
  }

  function signOut(token, scope = 'local') {
    return request('/auth/v1/logout?scope=' + encodeURIComponent(scope), { method: 'POST', token, discardBody: true });
  }

  function sendPasswordReset(email, redirect) {
    return request('/auth/v1/recover?redirect_to=' + encodeURIComponent(redirect), {
      method: 'POST', body: { email }, discardBody: true
    });
  }

  function changePassword(token, password) {
    return request('/auth/v1/user', { method: 'PUT', token, body: { password } });
  }

  function submitOrder(details) {
    return request('/rest/v1/rpc/jd_submit_order', { method: 'POST', body: details });
  }

  function trackOrder(reference, phone) {
    return request('/rest/v1/rpc/jd_track_order', {
      method: 'POST', body: { p_reference: reference, p_phone: phone }
    });
  }

  async function listOrders(token) {
    const fields = 'id,created_at,fulfilment,phone,area,preferred_time,items,status';
    const base = '/rest/v1/jd_orders?select=' + fields + '&order=id.desc';
    const open = [];
    for (let offset = 0; ; offset += 100) {
      const rows = await request(base + '&status=not.in.(completed,cancelled)&limit=100&offset=' + offset, { token });
      open.push(...rows);
      if (rows.length < 100) break;
    }
    const closed = await request(base + '&status=in.(completed,cancelled)&limit=30', { token });
    return [...open, ...closed];
  }

  function advanceOrder(token, order, next) {
    return request('/rest/v1/rpc/jd_advance_order', {
      method: 'POST', token, body: { p_id: order.id, p_expected: order.status, p_next: next }
    });
  }

  function matchingRow(product) {
    return '/rest/v1/jd_products?id=eq.' + encodeURIComponent(product.id)
      + '&revision=eq.' + encodeURIComponent(product.revision);
  }

  async function write(token, values, existing) {
    const rows = await request(existing ? matchingRow(existing) : '/rest/v1/jd_products', {
      method: existing ? 'PATCH' : 'POST', token, body: values, prefer: 'return=representation'
    });
    return rows[0];
  }

  async function remove(token, existing) {
    const rows = await request(matchingRow(existing), {
      method: 'DELETE', token, prefer: 'return=representation'
    });
    return rows.length === 1;
  }

  async function upload(token, file) {
    if (!Object.hasOwn(mimeExtensions, file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      throw Error('Choose a JPEG, PNG, or WebP photo up to 5 MB.');
    }
    const object = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(object.width, object.height));
    canvas.width = Math.max(1, Math.round(object.width * scale));
    canvas.height = Math.max(1, Math.round(object.height * scale));
    try {
      canvas.getContext('2d').drawImage(object, 0, 0, canvas.width, canvas.height);
    } finally {
      object.close();
    }
    const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .88));
    if (!image || image.type !== 'image/webp' || image.size > 5 * 1024 * 1024) {
      throw Error('Could not prepare the photo for upload.');
    }
    const path = crypto.randomUUID() + '.webp';
    await request('/storage/v1/object/jd-product-photos/' + path, {
      method: 'POST', token, body: image, type: image.type, discardBody: true
    });
    return path;
  }

  return { configured, list, get, photo, signIn, requireAdmin, signOut, sendPasswordReset, changePassword,
    write, remove, upload, submitOrder, trackOrder, listOrders, advanceOrder };
})();
