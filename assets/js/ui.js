/* =============================================================
   HOKKAI — interface layer
   • mobile menu (hamburger) for About us / Enquiry
   • back-to-top: a gelato scoop / a cup of chocolate that fills
     as you scroll
   • gentle parallax for marked elements  [data-px="0.12"]
============================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const body = document.body;
  const C = window.HOKKAI;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- contact details wherever they are shown ---------- */
  $$('.js-phone').forEach((a) => { a.textContent = C.contact.phone; a.href = 'tel:' + C.contact.tel; });
  $$('.js-email').forEach((a) => { a.textContent = C.contact.email; a.href = 'mailto:' + C.contact.email; });
  const hours = () => C.contact.hours;
  const fillHours = () => $$('.js-hours').forEach((el) => (el.textContent = hours()));
  fillHours();

  /* ---------- switch to the Ice Cream website (address: href in index.html) ---------- */
  $$('.js-ice-link').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (reduce || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      body.classList.add('is-leaving');          // a cream wave sweeps up, then the ice cream site opens
      setTimeout(() => { window.location.href = a.href; }, 650);
    });
  });
  window.addEventListener('pageshow', () => body.classList.remove('is-leaving'));

  // jump to the Take home showcase and bring a product to the front
  window.HokkaiGoProduct = (i) => {
    const sec = document.getElementById(C.site + '-shop');
    if (!sec) return;
    const y = sec.getBoundingClientRect().top + window.scrollY;
    window.HokkaiScroll ? window.HokkaiScroll.to(y) : window.scrollTo({ top: y, behavior: 'smooth' });
    setTimeout(() => { if (sec.__hokkaiFs) sec.__hokkaiFs.goTo(i); }, 500);
  };

  /* ---------- mobile menu ---------- */
  const burger = $('#burger'), mnav = $('#mnav');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? burger.dataset.closeLabel : burger.dataset.openLabel);
    mnav.setAttribute('aria-hidden', !open);
    window.HokkaiScroll && window.HokkaiScroll.lock(open);
  }
  burger.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  // any menu choice closes it (the jump / enquiry itself is handled by main.js)
  mnav.addEventListener('click', (e) => { if (e.target.closest('[data-to], [data-open], [data-checkout]')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('menu-open')) setMenu(false); });
  window.addEventListener('resize', () => { if (window.innerWidth > 860 && body.classList.contains('menu-open')) setMenu(false); });

  /* ---------- back to top ---------- */
  const top = $('#totop');
  const bar = $('.totop__bar', top);
  const R = 29, CIRC = 2 * Math.PI * R;
  bar.style.strokeDasharray = CIRC.toFixed(2);
  const fills = $$('.totop__fill', top);
  let lastP = -1, shown = null;
  function placeTop() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? clamp(window.scrollY / max) : 0;
    if (Math.abs(p - lastP) > 0.001) {
      lastP = p;
      bar.style.strokeDashoffset = (CIRC * (1 - p)).toFixed(2);
      // scoop / chocolate level rises with the page
      fills.forEach((f) => {
        if (f.classList.contains('totop__liquid')) f.setAttribute('y', (49 - 22 * p).toFixed(2));
        else f.setAttribute('y', (36 - 22 * p).toFixed(2));
      });
    }
    const s = window.scrollY > window.innerHeight * 0.6;
    if (s !== shown) { shown = s; top.classList.toggle('is-on', s); }
  }
  top.addEventListener('click', () => {
    top.classList.remove('is-launch'); void top.offsetWidth; top.classList.add('is-launch');
    window.HokkaiScroll ? window.HokkaiScroll.to(0) : window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- parallax ---------- */
  function markParallax() {
    // section headings drift a little slower than the page
    $$('.sec-head, .foot__cta-copy').forEach((el) => el.dataset.px || (el.dataset.px = '0.08'));
    // product cards: alternate columns float at different depths, photos move inside their frames
    $$('.shop__grid').forEach((grid) => [...grid.children].forEach((card, i) => { card.dataset.px = i % 2 ? '-0.06' : '0.04'; }));
    $$('.pcard__media img').forEach((im) => { im.dataset.pxIn = '0.1'; });
    $$('.story__quote').forEach(() => {});
  }
  markParallax();
  let pxEls = [], pxIn = [];
  function collect() {
    pxEls = $$('[data-px]').map((el) => ({ el, k: parseFloat(el.dataset.px) || 0 }));
    pxIn = $$('[data-px-in]').map((el) => ({ el, k: parseFloat(el.dataset.pxIn) || 0 }));
  }
  collect();
  const vis = (el) => !el.closest('[hidden]');
  // on touch screens the page is scrolled by the phone itself, a moment ahead of any script:
  // headings and photos moved by script would tremble there, so they stay still
  const touch = window.matchMedia('(hover: none)').matches;
  function parallax() {
    if (reduce || touch) return;
    const vh = window.innerHeight;
    for (const o of pxEls) {
      if (!vis(o.el)) continue;
      const r = o.el.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      const d = (r.top + r.height / 2 - vh / 2);
      o.el.style.translate = `0 ${(d * o.k).toFixed(1)}px`;
    }
    for (const o of pxIn) {
      if (!vis(o.el)) continue;
      const r = o.el.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const d = (r.top + r.height / 2 - vh / 2) / vh;
      o.el.style.translate = `0 ${(d * o.k * -100).toFixed(2)}%`;
    }
  }

  /* ---------- loop ---------- */
  // only work when the page has actually moved (no layout reads on still frames)
  let lastY = -1, lastW = -1, settle = 0;
  window.addEventListener('resize', () => { lastW = -1; });
  function loop() {
    const y = window.scrollY, w = window.innerWidth;
    if (y !== lastY || w !== lastW) { lastY = y; lastW = w; settle = 6; }
    if (settle > 0) { settle--; placeTop(); parallax(); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
