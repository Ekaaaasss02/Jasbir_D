const enquiryCopy = {
  ...text,
  enquiryTitle: ['Bulk and repeat enquiries', 'थोक और नियमित ऑर्डर की पूछताछ'],
  enquiryIntro: ['Tell us what you need. Your details will open in WhatsApp for you to send to the shop.', 'अपनी ज़रूरत बताएँ। आपकी जानकारी WhatsApp में खुलेगी, जहाँ से आप उसे दुकान को भेज सकते हैं।'],
  bulkTitle: ['Festival and bulk mithai', 'त्योहार और थोक मिठाई'],
  bulkHelp: ['Ask about mithai boxes for festivals, weddings, and other occasions.', 'त्योहार, शादी और दूसरे मौकों के लिए मिठाई के डिब्बों की पूछताछ करें।'],
  occasion: ['Occasion', 'अवसर'],
  eventDate: ['Event date', 'कार्यक्रम की तारीख़'],
  bulkQuantity: ['Quantity', 'मात्रा'],
  quantityHint: ['e.g. 30 boxes', 'जैसे 30 डिब्बे'],
  budget: ['Total budget in ₹ (optional)', 'कुल बजट ₹ में (ज़रूरी नहीं)'],
  sweetsNote: ['Preferred sweets or other details (optional)', 'पसंदीदा मिठाई या अन्य जानकारी (ज़रूरी नहीं)'],
  milkTitle: ['Repeat milk delivery', 'नियमित दूध डिलीवरी'],
  milkHelp: ['Ask the shop about a daily or weekly milk delivery in Jabalpur.', 'जबलपुर में रोज़ या हफ़्ते में एक बार दूध की डिलीवरी के बारे में पूछें।'],
  milkType: ['Milk type', 'दूध का प्रकार'],
  cowMilk: ['Cow milk', 'गाय का दूध'],
  buffaloMilk: ['Buffalo milk', 'भैंस का दूध'],
  milkQuantity: ['Litres per delivery', 'हर डिलीवरी में लीटर'],
  frequency: ['How often?', 'कितनी बार?'],
  everyDay: ['Daily', 'रोज़'],
  everyWeek: ['Weekly', 'हर हफ़्ते'],
  milkNote: ['Preferred start date or other details (optional)', 'शुरू करने की तारीख़ या अन्य जानकारी (ज़रूरी नहीं)'],
  sendEnquiry: ['Open WhatsApp enquiry', 'WhatsApp पर पूछताछ खोलें'],
  bulkIntro: ['Hello Jasbir Dairy! I’d like a quote for a bulk mithai order.', 'नमस्ते जसबीर डेयरी! मुझे थोक मिठाई के ऑर्डर का भाव जानना है।'],
  milkIntro: ['Hello Jasbir Dairy! I’d like to ask about repeat milk delivery.', 'नमस्ते जसबीर डेयरी! मुझे नियमित दूध डिलीवरी के बारे में पूछना है।'],
  enquiryEnd: ['Please confirm availability and the price. Thank you!', 'कृपया उपलब्धता और कीमत की पुष्टि करें। धन्यवाद!']
};

let enquiryLanguage = 'en';
try {
  if (JSON.parse(localStorage.getItem('jd-language')) === 'hi') enquiryLanguage = 'hi';
} catch {}
const languageToggle = document.querySelector('#enquiry-language');

function enquiryTranslation(key) {
  return enquiryCopy[key][enquiryLanguage === 'hi' ? 1 : 0];
}

function displayEnquiryLanguage() {
  document.documentElement.lang = enquiryLanguage;
  document.title = enquiryTranslation('enquiryTitle') + ' | ' + enquiryTranslation('brand');
  languageToggle.textContent = enquiryLanguage === 'hi' ? 'English' : 'हिन्दी';
  languageToggle.lang = enquiryLanguage === 'hi' ? 'en' : 'hi';
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = enquiryTranslation(node.dataset.copy);
  for (const node of document.querySelectorAll('[data-hint]')) node.placeholder = enquiryTranslation(node.dataset.hint);
}

languageToggle.addEventListener('click', () => {
  enquiryLanguage = enquiryLanguage === 'hi' ? 'en' : 'hi';
  try { localStorage.setItem('jd-language', JSON.stringify(enquiryLanguage)); } catch {}
  displayEnquiryLanguage();
});

for (const form of document.querySelectorAll('[data-enquiry]')) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    const lines = [];
    for (const [field, raw] of new FormData(form)) {
      const input = form.elements.namedItem(field);
      const value = input instanceof HTMLSelectElement ? input.selectedOptions[0].textContent : raw.trim();
      if (!value) continue;
      const suffix = input.type === 'time' ? ' IST' : '';
      lines.push(enquiryTranslation(field) + ': ' + value + suffix);
    }
    openShopWhatsApp([enquiryTranslation(form.dataset.enquiry), '', ...lines, '', enquiryTranslation('enquiryEnd')]);
  });
  form.querySelector('button[type=submit]').disabled = false;
}

displayEnquiryLanguage();
