/* =============================================================
   HOKKAI — Cart + Checkout side panel
   • window.HokkaiCart.add(product, qty, fromImg) — used by the
     Take home showcase ("Add to cart").
   • "Checkout" in the menu bar opens the side panel:
       1. Your bag   (change quantities, remove, see the total)
       2. Details    (name, phone, address, delivery slot, payment)
       3. Done       (order number + send the order on WhatsApp / email)
   • The bag is kept in this browser (localStorage), so it survives a refresh.
   There is no online payment on this site yet: orders are confirmed
   by the HOKKAI team on WhatsApp / phone (Cash or UPI on delivery).
   Delivery fee / free-delivery limit: index.html → Checkout (data-delivery-fee, data-free-over).
   All words of the panel and the order message are in index.html too.
============================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const C = window.HOKKAI;
  const KEY = 'hokkai-choc-cart';
  const rs = (n) => $('#checkout').dataset.currency + ' ' + Math.round(n).toLocaleString('en-IN');
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let items = [];
  try { items = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { items = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* private mode: keep in memory */ } };

  const panel = $('#checkout'), T = panel.dataset, fill = window.HokkaiFill;
  const DELIVERY = { fee: +T.deliveryFee || 0, freeOver: +T.freeOver || Infinity };
  // a saved bag always follows the products as they are in index.html now
  items = items.map((it) => { const p = C[C.site].shop.products.find((q) => q.id === it.id); return p && { ...it, name: p.name, price: p.price, image: p.image, size: p.size }; }).filter(Boolean);
  const list = $('.co__list', panel);
  const form = $('#checkoutForm');
  const counts = $$('.js-cart-count');

  const totals = () => {
    const sub = items.reduce((a, it) => a + it.price * it.qty, 0);
    const qty = items.reduce((a, it) => a + it.qty, 0);
    const ship = sub === 0 || sub >= DELIVERY.freeOver ? 0 : DELIVERY.fee;
    return { sub, qty, ship, total: sub + ship };
  };

  function render() {
    const t = totals();
    counts.forEach((el) => {
      el.textContent = t.qty;
      el.classList.toggle('is-on', t.qty > 0);
    });
    panel.classList.toggle('is-empty', items.length === 0);
    list.textContent = '';
    items.forEach((it, i) => {
      const li = $('#bagItem').content.firstElementChild.cloneNode(true);
      li.dataset.i = i; $('img', li).src = it.image; $('b', li).textContent = it.name; $('small', li).textContent = it.size || '';
      $('output', li).textContent = it.qty; $('strong', li).textContent = rs(it.price * it.qty);
      list.appendChild(li);
    });
    $('.js-co-sub', panel).textContent = rs(t.sub);
    $('.js-co-ship', panel).textContent = t.ship ? rs(t.ship) : (t.sub ? T.textFree : '—');
    $$('.js-co-total', panel).forEach((el) => (el.textContent = rs(t.total)));
    const left = DELIVERY.freeOver - t.sub;
    const note = $('.co__free', panel);
    note.textContent = t.sub === 0 ? '' : left > 0 ? fill(T.textLeft, { amount: rs(left) }) : T.textDone;
    $('.co__freebar span', panel).style.transform = `scaleX(${Math.min(1, t.sub / DELIVERY.freeOver).toFixed(3)})`;
    $('.js-co-items', panel).textContent = `${t.qty} ${t.qty === 1 ? T.textItem : T.textItems}`;
  }

  list.addEventListener('click', (e) => {
    const li = e.target.closest('.co__item');
    if (!li) return;
    const i = +li.dataset.i;
    const q = e.target.closest('[data-co-qty]');
    if (q) { items[i].qty = Math.max(0, Math.min(20, items[i].qty + +q.dataset.coQty)); if (!items[i].qty) items.splice(i, 1); }
    if (e.target.closest('[data-co-rm]')) items.splice(i, 1);
    save(); render();
  });

  /* ---------- the flying cup: from the product to the Checkout button ---------- */
  function fly(img) {
    const target = [...$$('.js-cart-btn')].find((b) => b.offsetParent !== null);
    if (!img || !target || reduce) return bump(target);
    const a = img.getBoundingClientRect(), b = target.getBoundingClientRect();
    if (!a.width) return bump(target);
    const ghost = img.cloneNode();
    ghost.className = 'cart-ghost';
    const w = Math.min(a.width, 220), h = a.height * (w / a.width);
    Object.assign(ghost.style, { left: a.left + (a.width - w) / 2 + 'px', top: a.top + (a.height - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
    document.body.appendChild(ghost);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = ghost.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.35 - 120}px) scale(.55) rotate(-12deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(-24deg)`, opacity: 0.3 },
    ], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = () => { ghost.remove(); bump(target); };
  }
  function bump(btn) {
    $$('.js-cart-btn').forEach((b) => { b.classList.remove('is-bump'); void b.offsetWidth; b.classList.add('is-bump'); });
    toast();
  }
  let toastT;
  function toast() {
    const el = $('#cartToast');
    if (!el) return;
    el.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('is-on'), 2600);
  }

  function add(p, qty = 1, fromImg) {
    const found = items.find((it) => it.id === p.id);
    if (found) found.qty = Math.min(20, found.qty + qty);
    else items.push({ id: p.id, name: p.name, price: +p.price, image: p.image, size: p.size || '', qty });
    save(); render(); fly(fromImg);
  }

  /* ---------- open / close + steps ---------- */
  function setStep(n) {
    panel.dataset.step = n;
    $$('.co__steps li', panel).forEach((li, i) => { li.classList.toggle('is-on', i <= n); li.classList.toggle('is-cur', i === n); });
    $('.co__body', panel).scrollTop = 0;
  }
  function open() {
    document.dispatchEvent(new CustomEvent('hokkai:closepanels'));
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('panel-open', 'co-open');
    window.HokkaiScroll && window.HokkaiScroll.lock(true);
    if (panel.dataset.step === '2') { setStep(0); }
    render();
    setTimeout(() => $('.co__close', panel).focus({ preventScroll: true }), 400);
  }
  function close() {
    if (!panel.classList.contains('is-open')) return;
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('co-open');
    if (!$('.panel.is-open')) { document.body.classList.remove('panel-open'); window.HokkaiScroll && window.HokkaiScroll.lock(false); }
  }
  $$('[data-checkout]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); open(); }));
  $$('[data-co-close]', panel).forEach((b) => b.addEventListener('click', close));
  $('#scrim').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.addEventListener('hokkai:closecheckout', close);
  $('[data-co-next]', panel).addEventListener('click', () => { if (items.length) setStep(1); });
  $('[data-co-back]', panel).addEventListener('click', () => setStep(0));
  $('[data-co-shop]', panel).addEventListener('click', () => {
    close();
    const el = document.getElementById(C.site + '-shop');
    if (el) window.HokkaiScroll ? window.HokkaiScroll.to(el.getBoundingClientRect().top + window.scrollY) : el.scrollIntoView();
  });
  $$('[data-co-step]', panel).forEach((li) => li.addEventListener('click', () => { const n = +li.dataset.coStep; if (n < +panel.dataset.step && panel.dataset.step !== '2') setStep(n); }));

  // the earliest delivery date is today
  const dateIn = form.querySelector('[name=date]');
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  dateIn.min = today.toISOString().slice(0, 10);
  dateIn.value = dateIn.min;

  /* ---------- validation + place order ---------- */
  const rules = {
    name: (v) => v.trim().length >= 2,
    phone: (v) => /^(\+?91)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '')),
    email: (v) => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
    address: (v) => v.trim().length >= 8,
    city: (v) => v.trim().length >= 2,
    pin: (v) => /^\d{6}$/.test(v.trim()),
  };
  function check(input) {
    const fn = rules[input.name];
    if (!fn) return true;
    const ok = fn(input.value);
    const f = input.closest('.field');
    f.classList.toggle('is-invalid', !ok && (input.value !== '' || input.dataset.touched));
    f.classList.toggle('is-valid', ok && input.value.trim() !== '');
    return ok;
  }
  $$('input, textarea', form).forEach((i) => {
    i.addEventListener('blur', () => { i.dataset.touched = 1; check(i); });
    i.addEventListener('input', () => { if (i.closest('.field') && i.closest('.field').classList.contains('is-invalid')) check(i); });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!items.length) { setStep(0); return; }
    let ok = true, first = null;
    $$('input, textarea', form).forEach((i) => { i.dataset.touched = 1; if (!check(i)) { ok = false; first = first || i; } });
    if (!ok) { first.focus(); return; }
    const d = Object.fromEntries(new FormData(form));
    const t = totals();
    const id = T.orderPrefix + Date.now().toString(36).toUpperCase().slice(-6);
    const lines = items.map((it) => `• ${it.qty} × ${it.name} — ${rs(it.price * it.qty)}`).join('\n');
    const msg = fill($('#orderMessage').textContent, { ...d, id, items: lines, subtotal: rs(t.sub), delivery: t.ship ? rs(t.ship) : T.textFree, total: rs(t.total) });
    $('.js-co-id', panel).textContent = id;
    $('.js-co-name', panel).textContent = d.name.trim().split(' ')[0];
    $('.js-co-sum', panel).innerHTML = items.map((it) => `<li><span>${it.qty} × ${esc(it.name)}</span><b>${rs(it.price * it.qty)}</b></li>`).join('') +
      `<li class="is-total"><span>${esc(T.textTotal)} · ${esc(d.pay)}</span><b>${rs(t.total)}</b></li>`;
    $('.js-co-wa', panel).href = `https://wa.me/${C.contact.tel.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`;
    $('.js-co-mail', panel).href = `mailto:${C.contact.email}?subject=${encodeURIComponent(fill(T.mailSubject, { id }))}&body=${encodeURIComponent(msg)}`;
    items = []; save(); render();
    form.reset(); dateIn.value = dateIn.min;
    $$('.field', form).forEach((f) => f.classList.remove('is-valid', 'is-invalid'));
    setStep(2);
  });

  render();
  setStep(0);
  window.HokkaiCart = { add, open, close, items: () => items.slice() };
})();
