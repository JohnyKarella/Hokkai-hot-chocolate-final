/* =============================================================
   HOKKAI — main
============================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const body = document.body;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const absTop = (el) => el.getBoundingClientRect().top + window.scrollY;

  /* ---------- smooth scrolling (mouse / trackpad / keys); touch stays native ---------- */
  const Scroll = (() => {
    const html = document.documentElement;
    const fine = window.matchMedia('(pointer: fine)').matches;
    let target = window.scrollY, cur = window.scrollY, running = false, locked = false, last = 0;
    const max = () => html.scrollHeight - window.innerHeight;
    const clampY = (y) => Math.max(0, Math.min(max(), y));
    function step(now) {
      const dt = last ? Math.min(3, (now - last) / 16.67) : 1;
      last = now;
      const d = target - cur;
      cur += d * (1 - Math.pow(1 - 0.085, dt));
      if (Math.abs(d) < 0.4) { cur = target; running = false; last = 0; }
      window.scrollTo(0, cur);
      if (running) requestAnimationFrame(step);
    }
    function start() { if (!running) { running = true; last = 0; requestAnimationFrame(step); } }
    function to(y, instant) {
      target = clampY(y);
      if (instant || reduce) { cur = target; running = false; window.scrollTo(0, cur); return; }
      cur = window.scrollY; start();
    }
    if (fine && !reduce) {
      window.addEventListener('wheel', (e) => {
        if (locked || e.ctrlKey || e.defaultPrevented) return;
        if (e.target.closest && e.target.closest('.panel, .co, dialog, textarea, select')) return;
        e.preventDefault();
        let dy = e.deltaY;
        if (e.deltaMode === 1) dy *= 36; else if (e.deltaMode === 2) dy *= window.innerHeight;
        if (!running) { cur = window.scrollY; target = cur; }
        target = clampY(target + dy * (Math.abs(dy) >= 60 ? 0.9 : 1.1));
        start();
      }, { passive: false });
    }
    window.addEventListener('scroll', () => { if (!running) cur = target = window.scrollY; }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (!fine || locked || /input|textarea|select|button/i.test(document.activeElement.tagName)) return;
      const vh = window.innerHeight;
      const map = { ArrowDown: 100, ArrowUp: -100, PageDown: vh * 0.85, PageUp: -vh * 0.85, ' ': e.shiftKey ? -vh * 0.85 : vh * 0.85 };
      if (e.key in map) { e.preventDefault(); if (!running) cur = target = window.scrollY; to(target + map[e.key]); }
      if (e.key === 'Home') { e.preventDefault(); to(0); }
      if (e.key === 'End') { e.preventDefault(); to(max()); }
    });
    return { to, lock(v) { locked = v; }, smooth: fine && !reduce };
  })();
  window.HokkaiScroll = Scroll;

  /* ---------- modules ---------- */
  const C = window.HOKKAI;
  const hero = window.HokkaiHeroVideo(document);
  const worlds = {};
  [C.site].forEach((k) => {
    const w = $('#' + k);
    worlds[k] = {
      el: w,
      sections: new window.HokkaiSections(w),
      // the process: scroll zooms you into each step's photograph, then through it
      proc: new window.HokkaiProcZoom($('[data-pz]', w), window.HOKKAI_PROC_ITEMS[k]),
      occ: new window.HokkaiOccasions($('[data-occ]', w), k),
      foot: new window.HokkaiFooter($('[data-foot]', w), k),
    };
    window.HokkaiPromise($('[data-promise]', w), C[k]);
    window.HokkaiReveals(w);
  });

  /* ---------- loader ---------- */
  const loader = $('#loader');
  const hide = () => {
    if (loader.classList.contains('is-hidden')) return;
    loader.classList.add('is-hidden');
    body.classList.add('is-ready');
    worlds[body.dataset.theme].sections.intro();
  };
  const bar = $('#loaderBar');
  bar.style.width = '40%';
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
    bar.style.width = '100%';
    setTimeout(hide, 450);
  });
  setTimeout(hide, 3500);

  /* ---------- header ---------- */
  const header = $('#header');
  const onHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onHeader, { passive: true });
  onHeader();

  /* ---------- in-page links ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-jump], [data-to]');
    if (!a) return;
    e.preventDefault();
    closeMenu();
    let href = a.getAttribute('href');
    if (a.dataset.to) href = `#${body.dataset.theme}-${a.dataset.to}`;
    const el = $(href);
    if (el) Scroll.to(absTop(el));
  });
  $('.logo').addEventListener('click', (e) => { e.preventDefault(); Scroll.to(0); });

  /* ---------- header tabs: highlight the section you are in ---------- */
  function closeMenu() {}
  const tabs = $$('.header [data-to]');
  function spy() {
    const k = body.dataset.theme, mid = window.innerHeight * 0.45;
    let on = null;
    tabs.forEach((a) => {
      const el = $(`#${k}-${a.dataset.to}`);
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < mid && r.bottom > mid) on = a;
    });
    tabs.forEach((a) => a.classList.toggle('is-on', a === on));
  }
  window.addEventListener('scroll', spy, { passive: true });

  /* ---------- magnetic buttons (footer icons) ---------- */
  document.addEventListener('pointermove', (e) => {
    const m = e.target.closest && e.target.closest('[data-magnet]');
    $$('[data-magnet].is-pull').forEach((b) => { if (b !== m) { b.classList.remove('is-pull'); b.style.transform = ''; } });
    if (!m) return;
    const r = m.getBoundingClientRect();
    m.classList.add('is-pull');
    m.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.35).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.35).toFixed(1)}px)`;
  }, { passive: true });

  /* ---------- enquiry pop-up ---------- */
  const scrim = $('#scrim');
  function openPanel(id, product) {
    document.dispatchEvent(new CustomEvent('hokkai:closecheckout'));
    $$('.panel').forEach((p) => p.classList.remove('is-open'));
    const p = $('#' + id);
    if (!p) return;
    p.classList.add('is-open');
    p.setAttribute('aria-hidden', 'false');
    body.classList.add('panel-open');
    Scroll.lock(true);
    if (id === 'enquiry') {
      $('#enqInterest').value = $('#enquiryForm input[name="pick"]').value;   // the first choice
      $('#enqMessage').value = product ? window.HokkaiFill($('#enquiryForm').dataset.orderText, { product }) : '';
      setTimeout(() => p.querySelector('input').focus({ preventScroll: true }), 500);
    }
  }
  function closePanels() {
    if (!$('.panel.is-open')) return;
    $$('.panel').forEach((p) => { p.classList.remove('is-open'); p.setAttribute('aria-hidden', 'true'); });
    if (body.classList.contains('co-open')) return;
    body.classList.remove('panel-open');
    Scroll.lock(false);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (!b) return;
    closeMenu();
    openPanel(b.dataset.open, b.dataset.product);
  });
  $$('[data-close-panel]').forEach((b) => b.addEventListener('click', closePanels));
  document.addEventListener('hokkai:closepanels', () => $$('.panel').forEach((p) => { p.classList.remove('is-open'); p.setAttribute('aria-hidden', 'true'); }));
  scrim.addEventListener('click', closePanels);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanels(); });

  const form = $('#enquiryForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ok = form.querySelector('.enquiry__ok');
    const d = Object.fromEntries(new FormData(form));
    if (!d.name.trim() || !d.phone.trim()) { ok.textContent = form.dataset.missing; ok.classList.add('is-error'); return; }
    ok.classList.remove('is-error');
    const txt = window.HokkaiFill($('#enquiryMail').textContent, { ...d, date: form.dataset.ask === 'date' ? d.date : '', city: form.dataset.ask === 'city' ? d.city : '' });
    window.location.href = `mailto:${C.contact.email}?subject=${encodeURIComponent(window.HokkaiFill(form.dataset.mailSubject, d))}&body=${encodeURIComponent(txt)}`;
    ok.textContent = form.dataset.thanks;
    form.reset();
  });

  /* ---------- main loop ---------- */
  function loop(now) {
    const w = worlds[body.dataset.theme];
    w.sections.tick(now);
    hero.tick(now);
    w.proc.tick(now);
    w.occ.tick(now);
    w.foot.tick(now);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const w = worlds[body.dataset.theme];
      w.proc.layout(); w.occ.measure(); w.foot.resize();
    }, 150);
  });
  window.addEventListener('load', () => Object.values(worlds).forEach((w) => { w.proc.layout(); w.occ.measure(); }));
})();
