const detail = document.querySelector('#product');
const status = document.querySelector('#product-status');
const languageControl = document.querySelector('#product-language');
let language = 'en';
try {
  language = JSON.parse(localStorage.getItem('jd-language')) === 'hi' ? 'hi' : 'en';
} catch {}
let item;
let message = 'loadingCatalog';

function copy(key) {
  return text[key][language === 'hi' ? 1 : 0];
}

function display() {
  document.documentElement.lang = language;
  languageControl.textContent = language === 'hi' ? 'English' : 'हिन्दी';
  languageControl.lang = language === 'hi' ? 'en' : 'hi';
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = copy(node.dataset.text);
  status.hidden = Boolean(item);
  detail.hidden = !item;
  if (!item) {
    status.textContent = copy(message);
    return;
  }
  const category = categories.find(entry => entry.id === item.category);
  document.title = item[language] + ' | ' + copy('brand');
  document.querySelector('#product-name').textContent = item[language];
  document.querySelector('#product-category').textContent = category[language];
  document.querySelector('#product-description').textContent = item['description_' + language]
    || (language === 'hi' ? 'आज के भाव और उपलब्धता के लिए दुकान पर कॉल करें।' : 'Call the shop for current prices and availability.');
  const photo = document.querySelector('#photo');
  photo.src = catalogBackend.photo(item);
  photo.alt = item.image_path ? item[language] : '';
  document.querySelector('#photo-caption').hidden = Boolean(item.image_path);
  const add = document.querySelector('#product-add');
  add.textContent = copy('addToList');
  add.href = 'index.html?add=' + encodeURIComponent(item.id) + '#products';
}

languageControl.addEventListener('click', () => {
  language = language === 'hi' ? 'en' : 'hi';
  try { localStorage.setItem('jd-language', JSON.stringify(language)); } catch {}
  display();
});

display();
const itemId = new URLSearchParams(location.search).get('id') ?? '';
if (/^[a-z0-9][a-z0-9-]{0,95}$/.test(itemId)) {
  catalogBackend.get(itemId)
    .then(product => { item = product; message = 'productMissing'; })
    .catch(() => { message = 'catalogUnavailable'; })
    .finally(display);
} else {
  message = 'productMissing';
  display();
}
