/* =============================================================
   HOKKAI Hot Chocolate — reads the page
   All words, prices and pictures live in index.html. This file only
   reads them, hands them to the other scripts, and repeats the parts
   that appear twice (moving words, dots, thumbnails, waves).
   There is nothing to edit here.
============================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const txt = (s, el) => { const e = $(s, el); return e ? e.textContent.trim() : ''; };
  const src = (el) => { const i = $('img', el); return i ? i.getAttribute('src') : ''; };
  const pad = (n) => String(n).padStart(2, '0');
  const make = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
  const site = document.body.dataset.theme;

  // "Hello {name}" + { name: 'Asha' } → "Hello Asha"; a line whose detail is empty is left out
  window.HokkaiFill = (text, data) => text.split('\n').filter((line) => {
    const keys = line.match(/\{(\w+)\}/g);
    return !keys || keys.some((k) => data[k.slice(1, -1)]);
  }).join('\n').replace(/\{(\w+)\}/g, (m, k) => (data[k] == null ? '' : data[k]));

  /* contact */
  const cb = $('#siteContact');
  const contact = { phone: txt('[data-phone]', cb), email: txt('[data-email]', cb), hours: txt('[data-hours]', cb) };
  contact.tel = contact.phone.replace(/[^0-9+]/g, '');
  $$('[data-link="whatsapp"]').forEach((a) => { a.href = 'https://wa.me/' + contact.tel.replace(/\D/g, ''); });
  $$('[data-link="email"]').forEach((a) => { a.href = 'mailto:' + contact.email; });
  $$('.js-year').forEach((el) => { el.textContent = new Date().getFullYear(); });

  $$('.navlink__roll').forEach((el) => { el.dataset.text = el.textContent.trim(); });   // the second word of the roll-over effect

  /* moving words: written once in the HTML, repeated here so the loop never ends */
  const mq = $('.hero__marquee > div'), one = mq.innerHTML; mq.innerHTML = one.repeat(8);
  const run = $('.foot__run'), phrases = $$('span', run);
  phrases.forEach((s) => { const st = make('i', 'foot__star'); st.textContent = '✦'; s.after(st); });
  run.innerHTML = [...run.children].map((e) => e.outerHTML).join('').repeat(3);

  /* the living wave edges */
  const wave = (per, amp, base) => {
    let d = `M0 ${base}`; const h = per / 2;
    for (let x = 0; x < 2880; x += per) d += ` Q ${x + h / 2} ${base - amp} ${x + h} ${base} Q ${x + h * 1.5} ${base + amp} ${x + per} ${base}`;
    return d + ' V 120 H 0 Z';
  };
  $$('.wave').forEach((w) => {
    w.innerHTML = [[1440, 16, 52], [960, 13, 66], [720, 10, 80]].map((a, i) => `<svg class="wave__l wave__l${i + 1}" viewBox="0 0 2880 120" preserveAspectRatio="none"><path d="${wave(...a)}"/></svg>`).join('');
  });

  /* about: varieties, counting numbers, the letters that rise one by one */
  const sec = $('[data-promise]');
  const varieties = $$('.pvar', sec).map((b, i) => {
    const pct = parseInt(txt('.pvar__pct', b), 10);
    b.dataset.pvar = i; b.style.setProperty('--p', pct);
    make('span', '', $('.pbig', sec)).textContent = pct + '%';
    return { pct, name: txt('strong', b) };
  });
  $$('.js-count').forEach((e) => { e.dataset.to = parseInt(e.textContent, 10) || 0; e.textContent = '0'; });
  $$('[data-letters]').forEach((e) => { const t = e.textContent.trim(); e.textContent = ''; [...t].forEach((c, i) => { const l = make('i', '', e); l.style.setProperty('--i', i); l.textContent = c === ' ' ? '\u00a0' : c; }); });

  /* the process: steps → card, dots, floating pictures */
  const pz = $('[data-pz]');
  const steps = $$('.pz__data > li', pz).map((li) => ({ name: txt('h3', li), line: txt('p', li), stat: [txt('strong', li), txt('small', li)], from: +li.dataset.from || 0, img: src(li) }));
  $('.js-pz-total', pz).textContent = pad(steps.length);
  for (let n = 0; n < 6; n++) make('img', '', make('figure', 'pz__float f' + n, $('.pz__floats', pz))).src = steps[(n + 1) % steps.length].img;
  steps.forEach((s, i) => {
    const b = make('button', '', make('li', '', $('.pz__steps', pz)));
    b.dataset.pzGo = i; b.setAttribute('aria-label', `${pad(i + 1)} ${s.name}`);
    make('i', '', b); make('span', '', b).textContent = `${pad(i + 1)} ${s.name}`;
  });

  /* take home: products */
  const shop = $('.flavour-showcase');
  const products = $$('.flavour-showcase__data > article', shop).map((a, i) => {
    const p = {
      id: a.dataset.id, price: +a.dataset.price || 0, background: a.dataset.background, text: a.dataset.text, accent: a.dataset.accent, image: src(a),
      name: txt('.p-name', a), headline: txt('.p-word', a), category: txt('.p-category', a), tagline: txt('.p-tagline', a), size: txt('.p-size', a),
      description: txt('.p-description', a), ingredients: txt('.p-ingredients', a),
    };
    const b = make('button', '', $('.flavour-showcase__thumbs', shop));
    b.type = 'button'; b.dataset.fsGo = i; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', p.name);
    const im = make('img', '', b); im.loading = 'lazy'; im.alt = ''; im.src = p.image;
    return p;
  });

  /* occasions */
  const occ = $('[data-occ]'), infos = $$('.oinfo3', occ);
  const occasions = infos.map((a, i) => {
    const nameEl = $('.oinfo3__name', a), name = nameEl.textContent.trim(), img = $('.oinfo3__photo', a).getAttribute('src'), word = a.dataset.word || '';
    $('.oinfo3__num span', a).textContent = pad(i + 1);
    $('.oinfo3__num span', a).after(` / ${pad(infos.length)} ·`);
    nameEl.textContent = '';
    name.split(/\s+/).forEach((w, k) => { if (k) nameEl.append(' '); const s = make('span', '', make('span', 'w', nameEl)); s.style.setProperty('--w', k); s.textContent = w; });
    $('[data-open="enquiry"]', a).dataset.product = name;
    (a.dataset.pairs || '').split(',').map((id) => products.findIndex((p) => p.id === id.trim())).filter((k) => k >= 0).forEach((k) => {
      const b = make('button', 'occ3__pair', $('.oinfo3__pairs', a)); b.type = 'button'; b.dataset.occProd = k;
      const im = make('img', '', b); im.loading = 'lazy'; im.alt = ''; im.src = products[k].image;
      make('span', '', b).textContent = products[k].name;
    });
    make('span', '', $('.occ3__words', occ)).textContent = word;
    const g = make('button', '', make('li', '', $('.occ3__list', occ))); g.type = 'button'; g.dataset.occGo = i; g.setAttribute('aria-label', name);
    const gi = make('img', '', make('i', '', g)); gi.loading = 'lazy'; gi.alt = ''; gi.src = img; make('span', '', g).textContent = name;
    return { name, word, img, tint: a.dataset.tint };
  });
  occ.style.setProperty('--n', occasions.length);
  $('.occ3__ring textPath', occ).textContent = (occasions.map((o) => o.word).join(' · ') + ' · ').repeat(2).toUpperCase();

  window.HOKKAI = { site, contact, [site]: { highlights: { varieties }, shop: { products }, occasions: { items: occasions, chocolate: occ.dataset.chocolate } } };
  window.HOKKAI_PROC_ITEMS = { [site]: steps };
})();
