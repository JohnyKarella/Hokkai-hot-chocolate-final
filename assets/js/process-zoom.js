/* =============================================================
   HOKKAI — The process: your film in a soft frame
   • Opening (zoom-in parallax): the film starts in a small window
     in the middle with stills of the steps floating around it;
     scroll and it grows into its frame while the stills fly out.
   • The film does NOT play by itself: it is a strip of video frames and
     your scroll is the playhead — down = forwards, up = backwards — so the
     chocolate process flows gradually, frame by frame, as you scroll.
   • The frame is not full screen. Its edges are feathered; while
     you scroll they soften further into a pale, see-through rim.
   • Layout: Ice Cream — film left, step card right;
             Hot Chocolate — card left, film right;
             phones — film on top, card below.
============================================================= */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = (n) => String(n).padStart(2, '0');
  const pad3 = (n) => String(n).padStart(3, '0');
  const touch = window.matchMedia('(hover: none)').matches;
  const GLIDE = 0.24;   // seconds the film takes to catch up with the scroll: bigger = softer

  // the film (folders, number of pictures) and where each step begins are written in index.html
  const FLOATS = [
    { x: -0.31, y: -0.25, w: 0.19, m: 2.6 }, { x: 0.3, y: -0.27, w: 0.16, m: 3.2 },
    { x: -0.34, y: 0.22, w: 0.16, m: 3.0 }, { x: 0.32, y: 0.24, w: 0.2, m: 2.4 },
    { x: -0.37, y: -0.02, w: 0.08, m: 3.8 }, { x: 0.375, y: -0.04, w: 0.08, m: 3.5 },
  ];
  const FLOATS_P = [
    { x: -0.27, y: -0.25, w: 0.3, m: 2.6 }, { x: 0.28, y: -0.26, w: 0.27, m: 3.2 },
    { x: -0.4, y: 0.0, w: 0.15, m: 3.0 }, { x: 0.4, y: -0.01, w: 0.15, m: 2.4 },
    { x: -0.02, y: -0.3, w: 0.14, m: 3.8 }, { x: 0.02, y: 0.12, w: 0.0001, m: 3.5 },
  ];

  /* frames load coarse-to-fine, so the film is watchable early */
  class Frames {
    constructor(dir, count, onProgress) {
      this.dir = dir; this.count = count; this.imgs = new Array(count); this.ok = new Uint8Array(count);
      this.bmp = new Map(); this.want = 0;
      this.done = 0; this.onProgress = onProgress; this.started = false;
    }
    start() {
      if (this.started) return; this.started = true;
      // the page itself comes first
      const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(() => this.pump0(), { timeout: 1200 }) : setTimeout(() => this.pump0(), 300));
      if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
    }
    pump0() {
      const order = [], seen = new Uint8Array(this.count);
      [24, 12, 6, 3, 2, 1].forEach((st) => { for (let i = 0; i < this.count; i += st) if (!seen[i]) { seen[i] = 1; order.push(i); } });
      let next = 0;
      const pump = () => {
        if (next >= order.length) return;
        const i = order[next++], im = new Image();
        im.decoding = 'async';
        im.onload = () => { this.ok[i] = 1; this.imgs[i] = im; this.done++; this.onProgress && this.onProgress(this.done / this.count); pump(); };
        im.onerror = () => { this.done++; pump(); };
        im.src = `${this.dir}/f${pad3(i + 1)}.webp`;
      };
      for (let k = 0; k < 6; k++) pump();
    }
    /* decode the frames just ahead of (and behind) the playhead in the background,
       so drawing never has to wait for a picture — this keeps the scroll soft */
    warm(i, dir) {
      if (!window.createImageBitmap) return;
      i = clamp(Math.round(i), 0, this.count - 1);
      const ahead = 14, back = 5;
      for (const [k, b] of this.bmp) if (Math.abs(k - i) > ahead + 6) { this.bmp.delete(k); if (b && b.close) b.close(); }
      for (let d = 0; d <= ahead && this.want < 3; d++) {
        for (const k of [i + d * dir, d <= back ? i - d * dir : -1]) {
          if (k < 0 || k >= this.count || !this.ok[k] || this.bmp.has(k)) continue;
          this.bmp.set(k, null); this.want++;
          createImageBitmap(this.imgs[k]).then((b) => { this.bmp.has(k) ? this.bmp.set(k, b) : b.close(); }, () => { this.bmp.delete(k); }).then(() => { this.want--; });
        }
      }
    }
    cool() { this.bmp.forEach((b) => b && b.close && b.close()); this.bmp.clear(); }
    near(i) {
      i = clamp(Math.round(i), 0, this.count - 1);
      const b = this.bmp.get(i);
      if (b) return b;
      if (this.ok[i]) return this.imgs[i];
      for (let d = 1; d < this.count; d++) {
        if (i - d >= 0 && this.ok[i - d]) return this.imgs[i - d];
        if (i + d < this.count && this.ok[i + d]) return this.imgs[i + d];
      }
      return null;
    }
  }

  class ProcFilm {
    constructor(sec, items) {
      this.sec = sec; this.items = items; this.N = items.length;
      this.key = sec.dataset.pz; this.F = { count: +sec.dataset.count, from: 0, to: +sec.dataset.count - 1, cuts: items.map((it) => it.from) };
      this.span = this.F.to - this.F.from;
      this.stage = sec.querySelector('.pz__stage');
      this.win = sec.querySelector('.pz__win');
      this.canvas = sec.querySelector('.pz__canvas');
      this.ctx = this.canvas.getContext('2d');
      this.floats = [...sec.querySelectorAll('.pz__float')];
      this.intro = sec.querySelector('.pz__intro');
      this.card = sec.querySelector('.pz__card');
      this.ring = sec.querySelector('.pz__ring');
      this.bar = sec.querySelector('.pz__bar');
      this.loadEl = sec.querySelector('.pz__load');
      this.dots = [...sec.querySelectorAll('[data-pz-go]')];
      this.q = (c) => sec.querySelector(c);
      this.dots.forEach((b) => b.addEventListener('click', () => this.jumpTo(this.F.cuts[+b.dataset.pzGo] + 2)));
      this.sets = {};
      this.f = this.F.from;            // the playhead (in frames)
      this.fade = null;                // soft cross-fade when the playhead jumps (loop / dot)
      this.soft = 0;                   // how much the rim is softened (follows scroll speed)
      this.lastY = window.scrollY; this.ys = null; this.vy = 0;   // the softened scroll position and its speed
      this.idx = -1; this.active = false; this.near = false;
      this.lastT = performance.now();
      new IntersectionObserver((es) => es.forEach((e) => {
        this.near = e.isIntersecting;
        if (e.isIntersecting) { this.layout(); this.frames.start(); }
      }), { rootMargin: '150% 0px 150% 0px' }).observe(sec);
      new IntersectionObserver((es) => es.forEach((e) => { this.active = e.isIntersecting; if (e.isIntersecting) this.snap(); else this.frames.cool(); }),
        { rootMargin: '10% 0px 10% 0px' }).observe(sec);
      this.layout();
    }

    layout() {
      const vw = this.stage.clientWidth || window.innerWidth, vh = this.stage.clientHeight || window.innerHeight;
      this.vw = vw; this.vh = vh;
      // phones: how much of the stage lies behind the browser's address bar (--tb in v3.css)
      this.tb = parseFloat(getComputedStyle(this.stage).paddingBottom) || 0;
      const sv = vh - this.tb;
      this.mobile = vw <= 860;
      this.portrait = vh > vw;
      this.top = this.sec.getBoundingClientRect().top + window.scrollY;
      this.len = Math.max(1, this.sec.offsetHeight - vh);
      this.introPx = sv * 0.9;
      const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head-h')) || 66;
      const pad = clamp(vw * 0.04, 18, 64);
      // full screen: the film runs edge to edge, right up behind the logo and the menu bar
      const fx = 0, fy = 0, fw = vw, fh = vh;
      Object.assign(this, { fx, fy, fw, fh });
      const st = this.sec.style;
      st.setProperty('--fx', fx + 'px'); st.setProperty('--fy', fy + 'px');
      st.setProperty('--fw', fw + 'px'); st.setProperty('--fh', fh + 'px');
      const dpr = Math.min(window.devicePixelRatio || 1, 2, 1920 / Math.max(fw, fh));   // sharp enough for the film, never bigger than it needs
      const cw = Math.round(fw * dpr), ch = Math.round(fh * dpr);
      if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; this.drawn = ''; }
      // the small 16:9 opening window in the middle, and how far it grows to fill the screen
      this.w0 = this.portrait ? vw * 0.62 : Math.min(vw * 0.3, sv * 0.42 * 16 / 9);
      this.h0 = this.w0 * 9 / 16;
      this.cover = Math.max(vw / this.w0, vh / this.h0);
      this.floats.forEach((f, k) => {
        const F = (this.portrait ? FLOATS_P : FLOATS)[k], w = F.w * vw;
        f.style.width = w + 'px';
        f.style.height = (this.portrait ? w * 1.25 : w * 0.75) + 'px';
      });
      // narrow frames use the upright crop of the film
      const dir = vh > vw * 1.05 ? this.sec.dataset.framesPhone : this.sec.dataset.frames;
      if (!this.sets[dir]) {
        this.sets[dir] = new Frames(dir, this.F.count, (p) => {
          if (this.frames !== this.sets[dir]) return;
          this.loadEl.lastElementChild.textContent = Math.min(100, Math.round((p / 0.25) * 100)) + '%';
          if (p >= 0.25) this.loadEl.classList.add('is-done');
        });
      }
      if (this.frames !== this.sets[dir]) { this.frames = this.sets[dir]; this.drawn = ''; if (this.near) this.frames.start(); }
    }

    snap() { this.layout(); this.lastY = this.ys = window.scrollY; this.vy = 0; }

    wrap(f) { const a = this.F.from, n = this.span; return a + ((((f - a) % n) + n) % n); }

    filmLen() { return Math.max(1, this.len - this.introPx - this.vh * 0.1); }

    jumpTo(f) {
      // the scroll is the playhead: move the page to where that frame lives
      const p = (clamp(f, this.F.from, this.F.to) - this.F.from) / this.span;
      const y = this.top + this.introPx + p * this.filmLen();
      window.HokkaiScroll ? window.HokkaiScroll.to(y) : window.scrollTo(0, y);
      this.fade = null;
    }

    setStep(i) {
      const it = this.items[i];
      this.q('.js-pz-num').textContent = pad(i + 1);
      this.q('.js-pz-title').textContent = it.name;
      this.q('.js-pz-line').textContent = it.line;
      this.q('.js-pz-stat').textContent = it.stat[0];
      this.q('.js-pz-stat2').textContent = it.stat[1];
      this.card.classList.remove('is-swap'); void this.card.offsetWidth; this.card.classList.add('is-swap');
      this.dots.forEach((d, k) => { d.classList.toggle('is-on', k === i); d.classList.toggle('is-past', k < i); });
    }

    drawFrame(f, alpha, zoom = this.zoom || 1) {
      const a = Math.floor(f), frac = f - a;
      const A = this.frames.near(a), B = frac > 0.04 ? this.frames.near(a + 1 > this.F.to ? this.F.from : a + 1) : null;
      if (!A) return false;
      const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
      const aw = A.naturalWidth || A.width, ah = A.naturalHeight || A.height;   // a decoded bitmap or a plain picture
      const s = Math.max(W / aw, H / ah) * zoom;
      const w = aw * s, h = ah * s, x = (W - w) / 2, y = (H - h) / 2 - (this.tb / 2) * (1 - (this.open || 0)) * (H / this.vh);
      c.globalAlpha = alpha; c.drawImage(A, x, y, w, h);
      if (B && B !== A) { c.globalAlpha = alpha * frac; c.drawImage(B, x, y, w, h); }
      c.globalAlpha = 1;
      return true;
    }

    paint() {
      const fd = this.fade;
      const tag = this.f.toFixed(2) + (fd ? '|' + fd.t.toFixed(2) : '') + '|' + this.frames.done + '|' + (this.zoom || 1).toFixed(3);
      if (tag === this.drawn) return;
      this.drawn = tag;
      const c = this.ctx;
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      if (!this.drawFrame(this.f, 1)) return;
      if (fd) this.drawFrame(fd.from, 1 - smooth(0, 1, fd.t)); // the old moment melts away
    }

    tick(now) {
      const dts = Math.min(0.1, (now - this.lastT) / 1000);
      const dt = dts * 60;
      this.lastT = now;
      if (!this.active || this.sec.closest('[hidden]') || !this.vw) return;

      const y = window.scrollY;
      const dy = y - this.lastY; this.lastY = y;
      // one critically damped spring carries the scroll into the film: it eases in, eases out,
      // never overshoots, and gives the same feel at 60, 90 or 120 Hz
      if (this.ys == null || reduce) { this.ys = y; this.vy = 0; }
      const om = 2 / GLIDE, k0 = om * dts, dec = 1 / (1 + k0 + 0.48 * k0 * k0 + 0.235 * k0 * k0 * k0);
      const gap = this.ys - y, tmp = (this.vy + om * gap) * dts;
      this.vy = (this.vy - om * tmp) * dec;
      this.ys = y + (gap + tmp) * dec;
      if (Math.abs(this.ys - y) < 0.3 && Math.abs(this.vy) < 4) { this.ys = y; this.vy = 0; }
      const rel = this.ys - this.top;
      const e = ease(rel / this.introPx);                 // 0 → 1 through the opening

      // the playhead = scroll position (no autoplay). The eased scroll (this.ys)
      // makes the frames glide instead of jumping.
      const fp = clamp((rel - this.introPx) / this.filmLen());
      const f0 = this.f;
      this.f = this.F.from + fp * this.span;
      if (this.near && this.frames) this.frames.warm(this.f, this.f < f0 ? -1 : 1);
      if (this.fade) { this.fade.t += dts / 0.6; if (this.fade.t >= 1) this.fade = null; }

      // softness of the rim follows how fast you scroll
      const target = clamp(Math.abs(dy) / 22);
      this.soft += (target - this.soft) * Math.min(1, (target > this.soft ? 0.12 : 0.05) * dt);
      if (this.ring) this.ring.style.opacity = this.soft.toFixed(3);

      // the opening: small centre window → its frame; stills fly past
      if (e < 1) {
        const S = 1 + (this.cover - 1) * e;
        const w = Math.min(this.vw, this.w0 * S), h = Math.min(this.vh, this.h0 * S);
        const t0 = clamp((this.vh - h) / 2 - this.tb / 2 * (1 - e), 0, this.vh - h), sx = ((this.vw - w) / 2).toFixed(1);
        this.win.style.clipPath = `inset(${t0.toFixed(1)}px ${sx}px ${(this.vh - h - t0).toFixed(1)}px ${sx}px round ${(26 * (1 - e)).toFixed(1)}px)`;
      } else if (this.win.style.clipPath !== 'none') this.win.style.clipPath = 'none';
      this.zoom = 1.3 - 0.3 * e;
      this.floats.forEach((fl, k) => {
        const F = (this.portrait ? FLOATS_P : FLOATS)[k], m = 1 + F.m * e;
        fl.style.transform = `translate(-50%,-50%) translate3d(${(F.x * this.vw * m).toFixed(1)}px,${(F.y * (this.vh - this.tb) * m - this.tb / 2 * (1 - e)).toFixed(1)}px,0) scale(${m.toFixed(3)})`;
        fl.style.opacity = (1 - smooth(0.4, 0.8, e)).toFixed(3);
      });
      const io = 1 - smooth(0.04, 0.4, e);
      this.intro.style.opacity = io.toFixed(3);
      this.intro.style.transform = `translateY(${(-40 * e).toFixed(1)}px)`;
      this.intro.style.visibility = io < 0.01 ? 'hidden' : '';
      const co = smooth(0.75, 1, e);
      this.card.style.opacity = co.toFixed(3);
      this.card.style.visibility = co < 0.01 ? 'hidden' : '';
      if (this.open !== e) { this.open = e; this.sec.style.setProperty('--open', e.toFixed(3)); }

      this.paint();
      const c = this.F.cuts;
      let i = 0; while (i + 1 < c.length && this.f >= c[i + 1] - 1) i++;
      if (i !== this.idx) { this.idx = i; this.setStep(i); }
      if (this.bar) this.bar.style.transform = `scaleX(${((this.f - this.F.from) / this.span).toFixed(4)})`;
    }
  }

  window.HokkaiProcZoom = ProcFilm;
})();
