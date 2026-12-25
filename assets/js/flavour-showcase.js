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
    this.busy = false;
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
      img.loading = i < 3 || i === self.count - 1 ? 'eager' : 'lazy';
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

  /* slots: 0 = centre, 1 = right (next), count-1 = left (previous), 2 = back, rest hidden */
  Showcase.prototype.slotFor = function (i) {
    var p = (i - this.active + this.count) % this.count;
    if (p === 0) return 'center';
    if (p === 1) return 'right';
    if (p === this.count - 1) return 'left';
    if (p === 2) return 'back';
    if (p === this.count - 2) return 'back2';
    return 'hidden';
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

    // touch swipe
    var startX = null, startY = null;
    s.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX; startY = e.touches[0].clientY;
    }, { passive: true });
    s.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
      startX = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) self.go(dx < 0 ? 1 : -1);
    }, { passive: true });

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

    var raf = 0;
    window.addEventListener('resize', function () {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { self.fitHeadline(); });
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
      var slot = self.slotFor(i);
      item.setAttribute('data-pos', slot);
      item.setAttribute('aria-hidden', slot === 'center' ? 'false' : 'true');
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
    this.headlineText.animate([
      { transform: 'translateX(0) scale(1)', opacity: 1, filter: 'blur(0px)' },
      { transform: 'translateX(' + (-shift) + '%) scale(.96)', opacity: 0, filter: 'blur(8px)' }
    ], { duration: half, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    this.info.animate([
      { transform: 'translateY(0)', opacity: 1 },
      { transform: 'translateY(10px)', opacity: 0 }
    ], { duration: half * 0.8, easing: 'ease-in', fill: 'forwards' });
    setTimeout(function () {
      setText();
      self.headlineText.animate([
        { transform: 'translateX(' + shift + '%) scale(.96)', opacity: 0, filter: 'blur(8px)' },
        { transform: 'translateX(0) scale(1)', opacity: 1, filter: 'blur(0px)' }
      ], { duration: half, easing: 'cubic-bezier(0,0,.2,1)', fill: 'forwards' });
      self.info.animate([
        { transform: 'translateY(-10px)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 }
      ], { duration: half, easing: EASE, fill: 'forwards' });
    }, half);
  };

  Showcase.prototype.go = function (dir) {
    if (this.busy) return;
    this.busy = true;
    this.active = (this.active + dir + this.count) % this.count;
    this.apply(dir, true);
    var self = this;
    setTimeout(function () { self.busy = false; }, reduced() ? 50 : DURATION);
  };

  Showcase.prototype.goTo = function (i) {
    if (i === this.active || this.busy) return;
    var fwd = (i - this.active + this.count) % this.count;
    var dir = fwd <= this.count / 2 ? 1 : -1;
    this.busy = true;
    this.active = i;
    this.apply(dir, true);
    var self = this;
    setTimeout(function () { self.busy = false; }, reduced() ? 50 : DURATION);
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
