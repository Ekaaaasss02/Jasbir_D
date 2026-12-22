function shopWhatsAppUrl(lines) {
  return 'https://wa.me/919301379366?text=' + encodeURIComponent(lines.join('\n'));
}

function openShopWhatsApp(lines) {
  window.open(shopWhatsAppUrl(lines), '_blank', 'noopener,noreferrer');
}
