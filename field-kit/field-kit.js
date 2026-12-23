/* Field Kit page (docs/launch/checkout.md).
   The committed page shows the live $12 Buy link so a no-JS visit and a link
   preview match checkout. field-kit.js still closes that button unless
   fieldKit.checkoutOpen is true, AND fieldKit.checkout names a provider and a
   valid link on that provider's site (js/sbd-checkout.js), AND no block is
   still marked data-dave-placeholder, AND fieldKit.priceLabel is a real price.
   checkoutOpen false puts "Checkout opens soon" back and does not leave the
   Buy button pointed at a Payment Link. Events go to the no-op dispatcher
   (js/sbd-events.js). */
(function () {
  'use strict';
  var cfg = (window.SBD_LAUNCH && window.SBD_LAUNCH.fieldKit) || {};
  var events = window.SBDEvents || { track: function () {} };
  var price = document.getElementById('kit-price');
  var priceSet = typeof cfg.priceLabel === 'string' && cfg.priceLabel.trim() !== '' &&
    cfg.priceLabel !== 'Price TBD' && !/^\s*\[/.test(cfg.priceLabel);
  // The static page shows $12 (Dave, 2026-10-30) so it reads right without
  // JavaScript. A placeholder in the config still shows "Price TBD".
  if (price && priceSet) {
    price.firstChild.nodeValue = cfg.priceLabel;
    var small = price.querySelector('small');
    if (small) small.textContent = small.textContent.replace(/\s*Price not set yet\.?/, '');
  } else if (price) {
    price.firstChild.nodeValue = 'Price TBD';
    var note0 = price.querySelector('small');
    if (note0 && !/not set yet/.test(note0.textContent)) note0.textContent += ' Price not set yet.';
  }
  events.track('page_view', { page: 'field-kit' });

  // The reader opens the right tab for a sheet link; bring the sheet itself into view.
  function showSheet() {
    var match = /^#(tearing-card|edid-hdcp-tree|genlock-checklist|tear-test)$/.exec(location.hash);
    var sheet = match && document.getElementById(match[1]);
    if (sheet) sheet.scrollIntoView({ block: 'start' });
  }
  // js/public-viewport.js handles in-page links with pushState, which fires no hashchange.
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href^="#"]');
    if (link) setTimeout(showSheet, 0);
  });
  window.addEventListener('hashchange', function () { setTimeout(showSheet, 0); });
  window.addEventListener('load', function () { setTimeout(showSheet, 0); });

  var checkout = window.SBDCheckout ? window.SBDCheckout.resolve(cfg.checkout) : null;
  var placeholders = document.querySelectorAll('[data-dave-placeholder]').length;
  var buy = document.getElementById('kit-buy');
  var off = document.getElementById('kit-buy-disabled');
  // The second Buy button, after the previews. It follows the same switch.
  var again = document.getElementById('kit-buy-again');
  var inside = document.getElementById('kit-buy-inside');
  var note = document.getElementById('kit-buy-note');
  var status = document.getElementById('kit-status');
  var closedNote = 'Want it when it\'s ready? Email <a href="mailto:avbydave@gmail.com?subject=Field%20Kit">avbydave@gmail.com</a>.';
  function showClosed() {
    if (buy) {
      buy.hidden = true;
      buy.removeAttribute('target');
      buy.href = '#';
    }
    if (again) again.hidden = true;
    if (inside) {
      inside.removeAttribute('target');
      inside.href = '#';
    }
    if (off) off.hidden = false;
    if (status) status.hidden = false;
    if (note) note.innerHTML = closedNote;
  }
  // The one switch. false (or a placeholder price, a bad link, or a leftover
  // [DAVE] block) puts the closed state back, including over the committed
  // open Buy link, and never leaves a Payment Link on the button.
  if (cfg.checkoutOpen !== true || !checkout || !buy || !priceSet || placeholders) {
    if (cfg.checkoutOpen === true && buy && !priceSet && window.console) console.warn('Field Kit checkout is configured but the price is still a placeholder; checkout stays closed.');
    if (cfg.checkoutOpen === true && buy && placeholders && window.console) console.warn('Field Kit checkout is configured but ' + placeholders + ' [DAVE] placeholder(s) remain; checkout stays closed.');
    showClosed();
    return;
  }
  buy.href = checkout.url;
  buy.hidden = false;
  if (off) off.hidden = true;
  if (status) status.hidden = true;
  if (note) note.textContent = 'Secure checkout by ' + checkout.label + '. Your download link appears right after payment.';
  buy.addEventListener('click', function () { events.track('kit_click', { placement: 'field-kit', provider: checkout.provider }); });
  if (inside) {
    inside.href = checkout.url;
    inside.addEventListener('click', function () { events.track('kit_click', { placement: 'field-kit-inside', provider: checkout.provider }); });
  }
  if (again) again.hidden = false;

  if (!checkout.overlay) {
    [buy, inside].forEach(function (link) {
      if (!link) return;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
    return;
  }
  // Overlay: load the provider's script. If the CSP blocks it (see checkout.md),
  // the button stays a normal link to the same checkout.
  buy.classList.add(checkout.overlay.className);
  if (inside) inside.classList.add(checkout.overlay.className);
  var script = document.createElement('script');
  script.src = checkout.overlay.script;
  script.async = true;
  script.onload = function () { if (typeof window.createLemonSqueezy === 'function') window.createLemonSqueezy(); };
  document.body.appendChild(script);
})();
