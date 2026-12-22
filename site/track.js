const trackerCopy = {
  ...text,
  trackerIntro: ['Enter your order ID and the mobile number you used when you requested it.', 'अपनी ऑर्डर आईडी और अनुरोध के समय इस्तेमाल किया गया मोबाइल नंबर डालें।'],
  trackerPhone: ['Mobile number', 'मोबाइल नंबर'],
  checkStatus: ['Check status', 'स्थिति देखें'],
  currentStatus: ['Current status', 'वर्तमान स्थिति'],
  statusUpdated: ['Last updated', 'पिछला अपडेट'],
  trackerLoading: ['Checking your order…', 'आपका ऑर्डर खोज रहे हैं…'],
  trackerInvalid: ['Enter an order ID like JD-123 and a valid 10-digit Indian mobile number.', 'JD-123 जैसी ऑर्डर आईडी और 10 अंकों का सही भारतीय मोबाइल नंबर डालें।'],
  trackerNoMatch: ['We couldn’t find a matching order. Check both details or try again later.', 'इस जानकारी से ऑर्डर नहीं मिला। दोनों विवरण जाँचें या बाद में फिर कोशिश करें।'],
  trackerUnavailable: ['Order tracking is temporarily unavailable. Please try again or call the shop.', 'ऑर्डर ट्रैकिंग अभी उपलब्ध नहीं है। फिर कोशिश करें या दुकान पर कॉल करें।'],
  received: ['Received', 'अनुरोध मिला'],
  confirmed: ['Confirmed', 'पुष्टि हो गई'],
  ready: ['Ready for pickup', 'पिकअप के लिए तैयार'],
  out_for_delivery: ['Out for delivery', 'डिलीवरी के लिए निकल गया'],
  completed: ['Completed', 'पूरा हुआ'],
  cancelled: ['Cancelled', 'रद्द हुआ']
};

const tracker = document.querySelector('#tracker-form');
const trackButton = tracker.querySelector('button');
const trackerLanguage = document.querySelector('#tracker-language');
const output = document.querySelector('#tracker-result');
const notice = document.querySelector('#tracker-message');
let language = 'en';
try {
  if (JSON.parse(localStorage.getItem('jd-language')) === 'hi') language = 'hi';
} catch {}
let message = catalogBackend.configured ? '' : 'trackerUnavailable';
let result;

function copy(key) {
  return trackerCopy[key][language === 'hi' ? 1 : 0];
}

function display() {
  document.documentElement.lang = language;
  document.title = copy('trackOrder') + ' | ' + copy('brand');
  trackerLanguage.textContent = language === 'hi' ? 'English' : 'हिन्दी';
  trackerLanguage.lang = language === 'hi' ? 'en' : 'hi';
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = copy(node.dataset.copy);
  notice.textContent = message ? copy(message) : '';
  output.hidden = !result;
  if (!result) return;
  const formatter = new Intl.DateTimeFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata'
  });
  document.querySelector('#tracker-status').textContent = copy(result.status);
  document.querySelector('#tracker-date').textContent = copy('statusUpdated') + ': ' + formatter.format(result.date) + ' IST';
}

trackerLanguage.addEventListener('click', () => {
  language = language === 'hi' ? 'en' : 'hi';
  try { localStorage.setItem('jd-language', JSON.stringify(language)); } catch {}
  display();
});

tracker.addEventListener('submit', async event => {
  event.preventDefault();
  if (trackButton.disabled) return;
  const field = tracker.elements.reference.value.trim().toUpperCase();
  const reference = field.startsWith('JD-') ? field : 'JD-' + field;
  const phone = tracker.elements.phone.value.trim().replace(/[\s()+-]/g, '').replace(/^91(?=\d{10}$)/, '');
  result = undefined;
  if (!/^JD-[1-9]\d{0,17}$/.test(reference) || !/^[6-9]\d{9}$/.test(phone)) {
    message = 'trackerInvalid';
    display();
    return;
  }
  tracker.elements.reference.value = reference;
  const inputs = [tracker.elements.reference, tracker.elements.phone, trackButton];
  for (const input of inputs) input.disabled = true;
  message = 'trackerLoading';
  display();
  try {
    const response = await catalogBackend.trackOrder(reference, phone);
    const date = new Date(response?.updated_at ?? NaN);
    if (response && ['received', 'confirmed', 'ready', 'out_for_delivery', 'completed', 'cancelled'].includes(response.status)
      && !Number.isNaN(date.getTime())) result = { status: response.status, date };
    message = result ? '' : 'trackerNoMatch';
  } catch {
    message = 'trackerUnavailable';
  } finally {
    for (const input of inputs) input.disabled = false;
    display();
  }
});

tracker.addEventListener('input', () => {
  if (!result && !message) return;
  result = undefined;
  message = '';
  display();
});

const initialReference = new URLSearchParams(location.search).get('id');
if (/^JD-[1-9]\d{0,17}$/.test(initialReference ?? '')) tracker.elements.reference.value = initialReference;
trackButton.disabled = !catalogBackend.configured;
display();
