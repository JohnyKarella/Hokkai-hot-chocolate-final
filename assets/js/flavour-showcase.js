/* =========================================================
   HOKKAI – Take home: hot chocolate product showcase
   (merged from the flavour-showcase section, now with real hot
   chocolate products and add to cart).
   Products, prices and pictures: index.html → Take home (THE PRODUCTS)
   Everything is scoped to .flavour-showcase.
   ========================================================= */
(function () {
  'use strict';

  var DURATION = 650;
  var EASE = 'cubic-bezier(.4,0,.2,1)';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function reduced() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  function Showcase(section, products) {
    this.section = section;
    this.flavours = products;
    this.count = products.length;
    this.active = 0;
    this.pos = 0; this.goal = 0; this.v = 0; this.grab = null; this.running = false;
    this.inView = false;
    this.qty = 1;

    var q = function (c) { return section.querySelector(c); };
    this.stage = q('.flavour-showcase__stage');
    this.headline = q('.flavour-showcase__headline');
    this.headlineText = q('.flavour-showcase__headline-text');
    this.info = q('.flavour-showcase__info');
    this.catEl = q('.flavour-showcase__cat');
    this.nameEl = q('.flavour-showcase__name');
    this.tagEl = q('.flavour-showcase__tagline');
    this.descEl = q('.flavour-showcase__desc');
    this.sizeEl = q('[data-fs-size]');
    this.counterEl = q('.flavour-showcase__counter');
    this.currentEl = q('[data-fs-current]');
    this.totalEl = q('[data-fs-total]');
    this.dialog = q('.flavour-showcase__dialog');
    this.thumbs = [].slice.call(section.querySelectorAll('[data-fs-go]'));

    this.build();
    section.classList.add('is-live');
    this.measure();
    this.bind();
    this.apply(0, false);
  }

  Showcase.prototype.build = function () {
    var self = this;
    this.stage.innerHTML = '';
    this.items = this.flavours.map(function (f, i) {
      var item = document.createElement('div');
      item.className = 'flavour-showcase__item';
      item.setAttribute('data-index', i);
      var img = document.createElement('img');
      img.src = f.image;
      img.alt = f.name + ' – ' + (f.tagline || '');
      img.decoding = 'async';
      img.loading = i < 3 || i > self.count - 3 ? 'eager' : 'lazy';
      img.draggable = false;
      item.appendChild(img);
      // a click on a side product brings it to the front
      item.addEventListener('click', function () {
        var p = (i - self.active + self.count) % self.count;
        if (p === 1) self.go(1); else if (p === self.count - 1) self.go(-1);
        else if (p === 0) self.openDialog();
      });
      self.stage.appendChild(item);
      return item;
    });
    this.totalEl.textContent = pad(this.count);
  };

  Showcase.prototype.bind = function () {
    var self = this, s = this.section;
    s.querySelector('[data-fs-next]').addEventListener('click', function () { self.go(1); });
    s.querySelector('[data-fs-prev]').addEventListener('click', function () { self.go(-1); });
    this.thumbs.forEach(function (b) {
      b.addEventListener('click', function () { self.goTo(+b.getAttribute('data-fs-go')); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (self.dialog && self.dialog.open) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.body.classList.contains('panel-open')) return;
      if (!self.inView && !s.contains(document.activeElement)) return;
      e.preventDefault();
      self.go(e.key === 'ArrowRight' ? 1 : -1);
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        self.inView = entries[0].intersectionRatio >= 0.5;
        s.classList.toggle('is-in', entries[0].intersectionRatio > 0.2);
      }, { threshold: [0, 0.2, 0.5, 1] }).observe(s);
    }

    this.bindDrag();

    // add to cart (from the section)
    s.querySelector('[data-fs-add]').addEventListener('click', function (e) {
      self.addToCart(1, self.items[self.active].querySelector('img'), e.currentTarget);
    });

    // dialog
    var openBtn = s.querySelector('[data-fs-open]');
    if (this.dialog && typeof this.dialog.showModal === 'function') {
      openBtn.addEventListener('click', function () { self.openDialog(); });
      s.querySelector('[data-fs-close]').addEventListener('click', function () { self.closeDialog(); });
      this.dialog.addEventListener('click', function (e) { if (e.target === self.dialog) self.closeDialog(); });
      this.dialog.addEventListener('close', function () { window.HokkaiScroll && window.HokkaiScroll.lock(false); });
      [].forEach.call(s.querySelectorAll('[data-fs-qty]'), function (b) {
        b.addEventListener('click', function () { self.setQty(self.qty + (+b.getAttribute('data-fs-qty'))); });
      });
      s.querySelector('[data-fs-dadd]').addEventListener('click', function (e) {
        self.addToCart(self.qty, self.dialog.querySelector('.flavour-showcase__portrait-img'), e.currentTarget);
        setTimeout(function () { self.closeDialog(); }, 450);
      });
    } else {
      openBtn.hidden = true;
    }

    var raf = 0, lw = window.innerWidth, lh = s.clientHeight;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lw && s.clientHeight === lh) return;      // only the browser's address bar moved
      lw = window.innerWidth; lh = s.clientHeight;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { self.measure(); self.fitHeadline(); });
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { self.fitHeadline(); });
  };

  Showcase.prototype.fitHeadline = function () {
    var h = this.headline;
    h.style.fontSize = '';
    var avail = this.section.clientWidth * 0.96;
    var w = this.headlineText.getBoundingClientRect().width;
    if (w > avail) {
      var size = parseFloat(getComputedStyle(h).fontSize);
      h.style.fontSize = Math.floor(size * avail / w) + 'px';
    }
  };

  Showcase.prototype.apply = function (dir, animate) {
    var self = this, f = this.flavours[this.active];
    this.items.forEach(function (item, i) {
      item.setAttribute('aria-hidden', i === self.active ? 'false' : 'true');
    });
    this.thumbs.forEach(function (b, i) {
      var on = i === self.active;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on);
    });
    this.section.style.setProperty('--fs-bg', f.background);
    this.section.style.setProperty('--fs-fg', f.text);
    this.section.style.setProperty('--fs-accent', f.accent || f.text);
    this.currentEl.textContent = pad(this.active + 1);

    var setText = function () {
      self.headlineText.textContent = f.headline || f.name;
      self.fitHeadline();
      self.catEl.textContent = f.category || '';
      self.nameEl.textContent = f.name;
      self.tagEl.textContent = f.tagline;
      self.descEl.textContent = f.description;
      self.sizeEl.textContent = f.size || '';
    };
    if (!animate || reduced() || !this.headlineText.animate) { setText(); return; }

    var half = DURATION / 2, shift = 8 * dir;
    var soft = window.matchMedia('(hover: none)').matches ? '0px' : '8px';     // phones: no blur to redraw
    clearTimeout(this.textT);
    this.headlineText.animate([
      { transform: 'translateX(0) scale(1)', opacity: 1, filter: 'blur(0px)' },
      { transform: 'translateX(' + (-shift) + '%) scale(.96)', opacity: 0, filter: 'blur(' + soft + ')' }
    ], { duration: half, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    this.info.animate([
      { transform: 'translateY(0)', opacity: 1 },
      { transform: 'translateY(10px)', opacity: 0 }
    ], { duration: half * 0.8, easing: 'ease-in', fill: 'forwards' });
    this.textT = setTimeout(function () {
      setText();
      self.headlineText.animate([
        { transform: 'translateX(' + shift + '%) scale(.96)', opacity: 0, filter: 'blur(' + soft + ')' },
        { transform: 'translateX(0) scale(1)', opacity: 1, filter: 'blur(0px)' }
      ], { duration: half, easing: 'cubic-bezier(0,0,.2,1)', fill: 'forwards' });
      self.info.animate([
        { transform: 'translateY(-10px)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 }
      ], { duration: half, easing: EASE, fill: 'forwards' });
    }, half);
  };

  /* ---------- the products' own motion: the same on every phone, computer and browser ----------
     pos = which product is in front, as a number that can stand between two of them (2.4 = on the way
     from the third to the fourth). A finger or mouse moves it directly; one spring carries it home.
     Only transform and opacity change, so nothing is laid out again while it moves.
     The places (left, front, right, back …) are still written in the CSS as --fs-x, --fs-b, --fs-s, --fs-op. */
  var SOFT = 6.5;   // smaller = slower and softer
  var SLOTS = { '0': 'center', '1': 'right', '2': 'back', '3': 'hidden', '-1': 'left', '-2': 'back2', '-3': 'hidden' };

  Showcase.prototype.measure = function () {
    var probe = document.createElement('div'), P = {};
    probe.className = 'flavour-showcase__item'; probe.style.visibility = 'hidden';
    this.stage.appendChild(probe);
    this.W = this.stage.clientWidth; this.H = this.stage.clientHeight;
    Object.keys(SLOTS).forEach(function (k) {
      probe.setAttribute('data-pos', SLOTS[k]);
      var cs = getComputedStyle(probe), n = function (v, d) { var x = parseFloat(cs.getPropertyValue(v)); return isNaN(x) ? d : x; };
      P[k] = [n('--fs-x', 50), n('--fs-b', 0), n('--fs-s', 1), n('--fs-op', 1)];
    });
    this.stage.removeChild(probe);
    this.places = P;
    this.render();
  };

  Showcase.prototype.render = function () {
    if (!this.places || !this.W) return;
    var n = this.count, self = this;
    this.items.forEach(function (item, i) {
      var r = i - self.pos; r -= Math.round(r / n) * n;                    // how many places away from the front, the short way round
      r = Math.max(-3, Math.min(3, r));
      var a = Math.floor(r), f = r - a, A = self.places[a], B = self.places[Math.min(3, a + 1)];
      var m = function (k) { return A[k] + (B[k] - A[k]) * f; };
      item.style.transform = 'translate3d(' + (m(0) / 100 * self.W).toFixed(2) + 'px,' + (-m(1) / 100 * self.H).toFixed(2) + 'px,0) translateX(-50%) scale(' + m(2).toFixed(4) + ')';
      item.style.opacity = m(3).toFixed(3);
      var slot = SLOTS[Math.round(r) || 0];
      if (item.__slot !== slot) { item.__slot = slot; item.setAttribute('data-pos', slot); }
    });
  };

  Showcase.prototype.run = function () {
    var self = this;
    if (this.running) return;
    this.running = true; this.lastT = 0;
    requestAnimationFrame(function step(now) {
      if (self.grab && self.grab.on) { self.running = false; return; }
      var dt = self.lastT ? Math.min(0.05, (now - self.lastT) / 1000) : 0.016; self.lastT = now;
      // a critically damped spring, solved exactly: no overshoot, the same at 30, 60 or 120 frames a second
      var d = self.pos - self.goal, c = self.v + SOFT * d, k = Math.exp(-SOFT * dt);
      self.pos = self.goal + (d + c * dt) * k; self.v = (self.v - SOFT * c * dt) * k;
      var rest = Math.abs(self.pos - self.goal) < 0.0006 && Math.abs(self.v) < 0.01;
      if (rest || reduced()) { self.pos = self.goal = ((self.goal % self.count) + self.count) % self.count; self.v = 0; self.running = false; }
      self.render();
      if (self.running) requestAnimationFrame(step);
    });
  };

  // settle on a product: the words change once, the pictures glide
  Showcase.prototype.send = function (goal) {
    var next = ((goal % this.count) + this.count) % this.count, dir = goal > this.goal ? 1 : -1, changed = next !== this.active;
    this.goal = goal; this.active = next;
    if (changed) this.apply(dir, true);
    this.run();
  };

  Showcase.prototype.bindDrag = function () {
    var self = this, s = this.section, block = -1e4, wheelT = 0;
    s.addEventListener('pointerdown', function (e) {
      if (self.grab || !e.isPrimary || e.button || e.target.closest('dialog')) return;
      self.grab = { id: e.pointerId, x0: e.clientX, y0: e.clientY, from: self.pos, start: self.goal, on: false, pts: [] };
    });
    window.addEventListener('pointermove', function (e) {
      var g = self.grab; if (!g || e.pointerId !== g.id) return;
      var dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (!g.on) {
        if (Math.abs(dx) < 7 || Math.abs(dx) <= Math.abs(dy)) return;
        g.on = true; g.x0 = e.clientX; g.from = self.pos; self.v = 0; s.classList.add('is-drag');
        try { s.setPointerCapture(e.pointerId); } catch (_) { /* fine without */ }
        return;
      }
      self.pos = Math.max(g.start - 1.6, Math.min(g.start + 1.6, g.from - dx / (Math.min(self.W, 900) * 0.55)));
      var t = performance.now(); g.pts.push([t, self.pos]);
      while (g.pts.length > 2 && t - g.pts[0][0] > 90) g.pts.shift();
      if (!g.raf) g.raf = requestAnimationFrame(function () { g.raf = 0; self.render(); });
    }, { passive: true });
    var drop = function (e) {
      var g = self.grab; if (!g || e.pointerId !== g.id) return;
      self.grab = null; s.classList.remove('is-drag');
      if (!g.on) return;
      block = performance.now();
      var a = g.pts[0], b = g.pts[g.pts.length - 1], moved = self.pos - g.start;
      self.v = a && b[0] - a[0] > 8 && block - b[0] < 80 ? Math.max(-7, Math.min(7, (b[1] - a[1]) / (b[0] - a[0]) * 1000)) : 0;
      var to = Math.round(self.pos + self.v * 0.14);
      if (to === g.start && Math.abs(moved) > 0.12 && self.v * moved >= 0) to += moved > 0 ? 1 : -1;     // a short swipe still turns one product
      self.send(Math.max(g.start - 2, Math.min(g.start + 2, to)));
    };
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    s.addEventListener('click', function (e) { if (performance.now() - block < 350) { e.preventDefault(); e.stopPropagation(); } block = -1e4; }, true);
    s.addEventListener('dragstart', function (e) { e.preventDefault(); });
    // trackpads: a sideways swipe turns the products, up / down keeps scrolling the page
    s.addEventListener('wheel', function (e) {
      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || e.target.closest('dialog')) return;
      e.preventDefault(); e.stopPropagation();
      self.goal = self.pos = self.pos + Math.max(-0.2, Math.min(0.2, e.deltaX / 620)); self.v = 0; self.render();
      clearTimeout(wheelT); wheelT = setTimeout(function () { self.send(Math.round(self.pos)); }, 110);
    }, { passive: false });
  };

  Showcase.prototype.go = function (dir) { this.send(Math.round(this.goal) + dir); };

  Showcase.prototype.goTo = function (i) {
    var d = i - this.active;
    d -= Math.round(d / this.count) * this.count;      // the short way round
    if (d) this.send(Math.round(this.goal) + d);
  };

  Showcase.prototype.setQty = function (n) {
    this.qty = Math.max(1, Math.min(20, n));
    this.dialog.querySelector('[data-fs-qtyv]').textContent = this.qty;
  };

  Showcase.prototype.addToCart = function (qty, fromImg, btn) {
    var f = this.flavours[this.active];
    if (window.HokkaiCart) window.HokkaiCart.add({ id: f.id, name: f.name, price: f.price, image: f.image, size: f.size }, qty, fromImg);
    if (btn) {
      btn.classList.remove('is-added'); void btn.offsetWidth; btn.classList.add('is-added');
      var label = btn.querySelector('span'), old = label.innerHTML;
      label.textContent = btn.getAttribute('data-added') || old;
      setTimeout(function () { label.innerHTML = old; btn.classList.remove('is-added'); }, 1400);
    }
  };

  Showcase.prototype.openDialog = function () {
    var f = this.flavours[this.active], d = this.dialog;
    var img = d.querySelector('.flavour-showcase__portrait-img');
    img.src = f.image;
    img.alt = f.name;
    d.querySelector('.flavour-showcase__portrait').style.setProperty('--fs-portrait-bg', f.background);
    d.querySelector('.flavour-showcase__dialog-cat').textContent = f.category || '';
    d.querySelector('.flavour-showcase__dialog-title').textContent = f.name;
    d.querySelector('.flavour-showcase__dialog-tagline').textContent = f.tagline + (f.size ? ' · ' + f.size : '');
    d.querySelector('.flavour-showcase__dialog-desc').textContent = f.description;
    d.querySelector('.flavour-showcase__dialog-ingredients').textContent = f.ingredients;
    this.setQty(1);
    d.showModal();
    window.HokkaiScroll && window.HokkaiScroll.lock(true);
  };
  Showcase.prototype.closeDialog = function () { if (this.dialog.open) this.dialog.close(); };

  function init() {
    var C = window.HOKKAI, list = C && C[C.site] && C[C.site].shop && C[C.site].shop.products;
    if (!list || !list.length) return;
    [].forEach.call(document.querySelectorAll('.flavour-showcase'), function (section) {
      if (section.__hokkaiFs) return;
      section.__hokkaiFs = new Showcase(section, list);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
