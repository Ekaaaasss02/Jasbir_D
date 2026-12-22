const ordersDashboard = (() => {
  const dashboard = document.querySelector('#orders-dashboard');
  const queues = {
    pickup: document.querySelector('#pickup-queue'),
    delivery: document.querySelector('#delivery-queue'),
    closed: document.querySelector('#closed-orders')
  };
  const status = document.querySelector('#orders-status');
  const formatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
  const labels = {
    received: 'Received', confirmed: 'Confirmed', ready: 'Ready for pickup',
    out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled'
  };
  let getToken;
  let run;

  function node(tag, value, className) {
    const result = document.createElement(tag);
    if (value !== undefined) result.textContent = value;
    if (className) result.className = className;
    return result;
  }

  function nextStatus(order) {
    if (order.status === 'received') return 'confirmed';
    if (order.status === 'confirmed') return order.fulfilment === 'pickup' ? 'ready' : 'out_for_delivery';
    if (order.status === 'ready' || order.status === 'out_for_delivery') return 'completed';
    return null;
  }

  function orderRow(order) {
    const id = 'JD-' + order.id;
    const row = node('li', undefined, 'queue-order');
    const heading = node('div', undefined, 'queue-order-heading');
    heading.append(node('strong', id), node('span', labels[order.status], 'queue-status'));
    const booked = formatter.format(new Date(order.created_at)) + ' IST';
    const method = order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery';
    row.append(heading, node('p', method + ' · ' + booked));
    if (order.area) row.append(node('p', 'Area: ' + order.area));
    if (order.preferred_time) row.append(node('p', 'Preferred time: ' + order.preferred_time.slice(0, 5) + ' IST'));
    const phone = node('a', 'Call ' + order.phone, 'text-link');
    phone.href = 'tel:+91' + order.phone;
    row.append(phone);
    const items = node('ul', undefined, 'queue-order-items');
    for (const product of order.items) {
      items.append(node('li', product.en + ' · ' + product.quantity + ' ' + units[product.unit].en));
    }
    row.append(items);
    const next = nextStatus(order);
    if (next) {
      const actions = node('div', undefined, 'queue-actions');
      for (const [label, value] of [[labels[next], next], ['Cancel order', 'cancelled']]) {
        const action = node('button', label, 'button button-light');
        action.type = 'button';
        action.setAttribute('aria-label', label + ' ' + id);
        action.disabled = true;
        action.addEventListener('click', () => {
          if (value === 'cancelled' && !confirm('Cancel order ' + id + '?')) return;
          run(async () => {
            const changed = await catalogBackend.advanceOrder(getToken(), order, value);
            await refresh(changed ? id + ' updated.' : id + ' changed elsewhere. The latest status is shown.');
          }, 'Could not update ' + id + '. Refresh the queue and try again.');
        });
        actions.append(action);
      }
      row.append(actions);
    }
    return row;
  }

  async function refresh(message = '') {
    status.textContent = 'Loading orders…';
    try {
      const orders = await catalogBackend.listOrders(getToken());
      const groups = { pickup: [], delivery: [], closed: [] };
      for (const order of orders) {
        groups[nextStatus(order) ? order.fulfilment : 'closed'].push(orderRow(order));
      }
      for (const [name, queue] of Object.entries(queues)) {
        queue.replaceChildren(...(groups[name].length ? groups[name] : [node('li', 'No orders.')]));
      }
      status.textContent = message || groups.pickup.length + ' open pickup · ' + groups.delivery.length + ' open delivery';
    } catch (error) {
      status.textContent = 'Could not load the queues.';
      throw error;
    }
  }

  function connect(credential, runAction) {
    getToken = credential;
    run = runAction;
    const load = () => {
      if (getToken()) run(() => refresh(), 'Could not load the order dashboard.');
    };
    dashboard.addEventListener('toggle', () => { if (dashboard.open) load(); });
    document.querySelector('#refresh-orders').addEventListener('click', load);
  }

  function setAccess(visible) {
    dashboard.hidden = !visible;
    if (visible) return;
    dashboard.open = false;
    status.textContent = '';
    for (const queue of Object.values(queues)) queue.replaceChildren();
  }

  return { connect, setAccess };
})();
