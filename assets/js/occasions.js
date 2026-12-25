/* =============================================================
   HOKKAI — Occasions: "stir the cup"
   A real porcelain cup seen from above. Each occasion floats on the
   hot chocolate inside it. Scroll, and the cup turns while the drink is
   stirred: the picture swirls away into molten chocolate and cream,
   and the next occasion settles out of the swirl.
   • drag (or move the mouse) over the drink to stir it yourself
   • tap the cup, or one of the small round pictures, for the next one
   • "Pour it with" jumps to that cup in Take home
   Everything follows the scroll, so it plays forwards and backwards.
   Pictures and words: index.html → Occasions (THE OCCASIONS)
============================================================= */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const VERT = 'attribute vec2 a; varying vec2 p; void main(){ p = a; gl_Position = vec4(a, 0., 1.); }';
  const FRAG = `
precision highp float;
varying vec2 p;
uniform sampler2D A, B, C;
uniform float t, time, stir, act;
const float TURN = 7.5;
vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec3 photo(sampler2D s, vec2 q){ return texture2D(s, q * .5 + .5).rgb; }
void main(){
  float r = length(p);
  float edge = 1. - smoothstep(.985, 1., r);
  if (edge <= 0.) discard;
  // the drink turns faster in the middle than at the wall, like a real stir
  float tw = .12 + pow(1. - r, 1.35);
  float an = atan(p.y, p.x);
  // small rings travel outwards while it is being stirred
  float wv = sin(r * 26. - time * 5.) * act * .010 * (1. - r) + sin(r * 11. - time * 1.1) * .0012;
  vec2 q = p * (1. + wv);
  float sA = pow(t, 1.5) * TURN * tw + stir * tw;
  float sB = -pow(1. - t, 1.5) * TURN * tw + stir * tw;
  vec3 a = photo(A, rot(q, sA));
  vec3 b = photo(B, rot(q, sB));
  // molten chocolate (a photographed surface), pulled into the same swirl
  float m = (t - .5) * TURN * .8;
  vec2 cq = rot(q, m * tw + stir * tw + time * .06);
  vec3 ch = texture2D(C, cq * vec2(.42, .30) + .5, 2.6).rgb;
  ch = mix(ch, vec3(.33, .165, .085), .35) * 1.12;
  // ribbons of cream follow the spiral
  float sp = an + (t * TURN + stir) * tw + 5.5 * log(r + .16);
  float cream = pow(.5 + .5 * sin(sp * 2. + .7 * sin(r * 9. + time * .4)), 7.) * smoothstep(.97, .55, r) * smoothstep(.02, .22, r);
  ch = mix(ch, vec3(.93, .80, .64), cream * .62);
  // picture -> chocolate -> picture, eaten away along the spiral arms
  float arm = .16 * sin(sp * 3.) + .10 * (1. - r);
  float inC = smoothstep(.10, .46, t + arm * smoothstep(0., .2, t));
  float outC = smoothstep(.54, .92, t + arm * smoothstep(1., .8, t));
  vec3 col = mix(mix(a, ch, inC), b, outC);
  // wet surface: soft window light + moving glints while it turns
  float gl = pow(max(0., 1. - length(p - vec2(-.42, .52)) * 1.35), 2.2);
  col += vec3(1., .95, .88) * gl * (.10 + .16 * act);
  float gn = pow(max(0., sin(sp * 2. - 1.2)), 24.) * smoothstep(.9, .5, r) * act;
  col += vec3(1., .92, .82) * gn * .22;
  // the drink meets the porcelain: a dark chocolate rim, a thin bright line, shade from the wall
  float rim = smoothstep(.90, .965, r);
  col = mix(col, vec3(.27, .13, .065), rim * .92);
  col += vec3(1., .86, .7) * smoothstep(.955, .97, r) * (1. - smoothstep(.97, .985, r)) * .35;
  float sh = smoothstep(.62, 1., r) * (.30 + .30 * dot(p, vec2(-.55, .83)));
  col *= 1. - max(0., sh) * .75;
  gl_FragColor = vec4(col * edge, edge);
}`;

  class Occasions {
    constructor(sec) {
      const O = window.HOKKAI[window.HOKKAI.site].occasions;
      this.sec = sec; this.items = O.items; this.choc = O.chocolate; this.n = O.items.length;
      this.pin = sec.querySelector('.occ3__pin');
      this.cup = sec.querySelector('.occ3__cup');
      this.china = sec.querySelector('.occ3__china');
      this.cv = sec.querySelector('.occ3__cv');
      this.infos = [...sec.querySelectorAll('.oinfo3')];
      this.words = [...sec.querySelectorAll('.occ3__words span')];
      this.list = [...sec.querySelectorAll('[data-occ-go]')];
      this.ring = sec.querySelector('.occ3__ring');
      this.cur = -1; this.ps = 0; this.time = 0; this.lastT = performance.now();
      this.stir = 0; this.vel = 0; this.act = 0; this.active = false;
      new IntersectionObserver((es) => es.forEach((e) => { this.active = e.isIntersecting; if (e.isIntersecting) this.measure(); }), { rootMargin: '10% 0px' }).observe(sec);
      this.list.forEach((b) => b.addEventListener('click', () => this.go(+b.dataset.occGo)));
      sec.addEventListener('click', (e) => { const b = e.target.closest('[data-occ-prod]'); if (b && window.HokkaiGoProduct) window.HokkaiGoProduct(+b.dataset.occProd); });
      this.bindStir();
      // load the pictures only when the section is getting close
      const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { near.disconnect(); this.load(); } }, { rootMargin: '150% 0px' });
      near.observe(sec);
      this.measure();
    }

    /* drag / move over the drink = a spoon in the cup */
    bindStir() {
      let last = null, moved = 0;
      const ang = (e) => { const r = this.cv.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
      this.cv.addEventListener('pointerdown', (e) => { last = ang(e); moved = 0; this.down = true; });
      this.cv.addEventListener('pointermove', (e) => {
        if (reduce || (e.pointerType !== 'mouse' && !this.down)) return;
        const a = ang(e);
        if (last !== null) {
          let d = a - last; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832;
          moved += Math.abs(d); this.vel = clamp(this.vel + d * (this.down ? 0.10 : 0.035), -0.35, 0.35);
          if (moved > 1.2) this.cup.classList.add('is-stirred');
        }
        last = a;
      });
      const up = () => { this.down = false; last = null; };
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      this.cv.addEventListener('pointerleave', () => { last = null; });
      this.cv.addEventListener('click', () => { if (moved < 0.25) this.go((this.cur + 1) % this.n); });
    }

    pic(src) {
      return new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im); im.onerror = () => res(null);
        im.src = src;
      });
    }
    async load() {
      const all = await Promise.all([...this.items.map((it) => this.pic(it.img)), this.pic(this.choc)]);
      this.pics = all;
      try { this.initGL(all); } catch (e) { this.gl = null; }
      if (!this.gl) {
        // opened by double-click (WebGL may not read files there) or no WebGL: the same stir, drawn with rings
        const c = this.cv.cloneNode(false); this.cv.replaceWith(c); this.cv = c; this.bindStir(); this.c2 = c.getContext('2d');
      }
      this.measure();
    }
    initGL(all) {
      const gl = this.cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
      if (!gl) return;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
      const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.tex = all.map((im) => {
        // square power-of-two copies, so they can be mip-mapped (crisp, no shimmer) and tiled
        const c = document.createElement('canvas'); c.width = c.height = 1024;
        const x = c.getContext('2d'); x.fillStyle = '#4a2312'; x.fillRect(0, 0, 1024, 1024);
        if (im) { const s = Math.max(1024 / im.naturalWidth, 1024 / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; x.drawImage(im, (1024 - w) / 2, (1024 - h) / 2, w, h); }
        const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        return tx;
      });
      this.u = {}; ['A', 'B', 'C', 't', 'time', 'stir', 'act'].forEach((k) => { this.u[k] = gl.getUniformLocation(pr, k); });
      gl.uniform1i(this.u.A, 0); gl.uniform1i(this.u.B, 1); gl.uniform1i(this.u.C, 2);
      this.cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
      this.cv.addEventListener('webglcontextrestored', () => { this.lost = false; this.initGL(this.pics); this.measure(); });
      this.gl = gl;
    }

    measure() {
      this.top = this.sec.getBoundingClientRect().top + window.scrollY;
      this.len = Math.max(1, this.sec.offsetHeight - this.pin.offsetHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2), s = Math.round(this.cv.clientWidth * dpr);
      if (!s) return;
      const px = this.gl ? s : Math.min(s, 800);
      if (this.cv.width !== px) { this.cv.width = this.cv.height = px; this.last = ''; }
      if (this.gl) this.gl.viewport(0, 0, s, s);
    }

    go(i) {
      const y = this.top + (i / (this.n - 1)) * this.len;
      window.HokkaiScroll ? window.HokkaiScroll.to(y) : window.scrollTo({ top: y, behavior: 'smooth' });   // one scroll only: two at once pull against each other
    }

    // counts up to the price written in index.html, keeping its ₹ sign and any words around it
    count(el) {
      const full = el.dataset.full || (el.dataset.full = el.textContent.trim());
      const m = full.match(/^(\D*)([\d,]+)(.*)$/);
      if (!m) return;
      const to = +m[2].replace(/,/g, ''), start = performance.now(), D = reduce ? 1 : 1100;
      const step = (now) => {
        const t = clamp((now - start) / D), e = 1 - Math.pow(1 - t, 3);
        el.textContent = t < 1 ? m[1] + Math.round(to * e).toLocaleString('en-IN') + m[3] : full;
        if (t < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    // the stir without WebGL: many thin rings, each turned a little more than the one outside it
    rings(i, j, t) {
      const c = this.c2, s = this.cv.width, R = s / 2;
      const key = [i, t.toFixed(3), this.stir.toFixed(2), s].join('|');
      if (key === this.last) return;
      this.last = key;
      const inC = smooth(0.08, 0.44, t), outC = smooth(0.56, 0.92, t), TURN = 7.5;
      const calm = (t < 0.002 || t > 0.998) && Math.abs(this.stir) < 0.01, N = calm ? 1 : 64;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s, s);
      const put = (im, a, al, z) => {
        if (!im || al <= 0.004) return;
        const k = Math.max(s / im.naturalWidth, s / im.naturalHeight) * z, w = im.naturalWidth * k, h = im.naturalHeight * k;
        c.globalAlpha = al; c.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), R, R); c.drawImage(im, -w / 2, -h / 2, w, h);
      };
      for (let k = 0; k < N; k++) {
        const r = 1 - k / N, tw = 0.12 + Math.pow(1 - r, 1.35);
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.arc(R, R, R * 0.985 * r + 0.6, 0, 6.2832); c.clip();
        if (inC < 1) put(this.pics[i], Math.pow(t, 1.5) * TURN * tw + this.stir * tw, 1, 1.02);
        if (inC > 0 && outC < 1) put(this.pics[this.n], (t * TURN + this.stir) * tw, inC, 1.9);
        if (outC > 0) put(this.pics[j], (-Math.pow(1 - t, 1.5) * TURN + this.stir) * tw, outC, 1.02);
        c.restore();
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      const cream = inC * (1 - outC);
      if (cream > 0.02) {
        c.lineCap = 'round'; c.strokeStyle = '#ecd0a8';
        [0, Math.PI].forEach((o0) => [[0.075, 0.10], [0.045, 0.16], [0.02, 0.26]].forEach(([w, al]) => {
          c.globalAlpha = al * cream; c.lineWidth = s * w; c.beginPath();
          for (let r = 0.07; r < 0.8; r += 0.02) { const a = o0 + 5.5 * Math.log(r + 0.16) + (t * TURN + this.stir) * (0.12 + Math.pow(1 - r, 1.35)); c.lineTo(R + Math.cos(a) * r * R, R + Math.sin(a) * r * R); }
          c.stroke();
        }));
      }
      // where the drink meets the porcelain
      c.globalAlpha = 1;
      const g = c.createRadialGradient(R, R, R * 0.6, R, R, R * 0.985);
      g.addColorStop(0, 'rgba(40,16,6,0)'); g.addColorStop(0.72, 'rgba(40,16,6,.22)'); g.addColorStop(0.9, 'rgba(58,27,13,.95)'); g.addColorStop(0.95, 'rgba(150,92,56,.95)'); g.addColorStop(1, 'rgba(58,27,13,1)');
      c.fillStyle = g; c.beginPath(); c.arc(R, R, R * 0.985, 0, 6.2832); c.fill();
    }

    draw(i, t) {
      const j = Math.min(this.n - 1, i + 1);
      if (this.gl) {
        if (this.lost) return;
        const gl = this.gl;
        [this.tex[i], this.tex[j], this.tex[this.n]].forEach((tx, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, tx); });
        gl.uniform1f(this.u.t, t); gl.uniform1f(this.u.time, this.time); gl.uniform1f(this.u.stir, this.stir); gl.uniform1f(this.u.act, this.act);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else if (this.c2) this.rings(i, j, t);
    }

    tick(now) {
      const dts = Math.min(0.1, (now - this.lastT) / 1000), dt = dts * 60;
      this.lastT = now;
      if (!this.active) return;
      if (!reduce) this.time += dts;
      const p = clamp((window.scrollY - this.top) / this.len);
      this.ps += (p - this.ps) * (reduce ? 1 : 1 - Math.pow(1 - 0.09, dt));
      // your own stirring slows down, then the picture settles back
      this.stir += this.vel * dt; this.vel *= Math.pow(0.95, dt); if (!this.down) this.stir *= Math.pow(0.972, dt);
      const raw = this.ps * (this.n - 1);
      const i = Math.min(this.n - 2, Math.floor(raw));
      const t = smooth(0.2, 0.84, raw - i);          // each occasion rests for a moment
      const act = clamp(Math.sin(t * Math.PI) + Math.abs(this.vel) * 4 + Math.abs(this.stir) * 0.25);
      this.act += (act - this.act) * (1 - Math.pow(0.9, dt));
      this.draw(i, t);

      this.china.style.transform = `rotate(${(-26 + this.ps * 64).toFixed(2)}deg)`;
      this.ring.style.transform = `rotate(${(this.ps * -160).toFixed(2)}deg)`;
      this.list.forEach((b, k) => b.style.setProperty('--fill', clamp(1 - Math.abs(raw - k)).toFixed(3)));

      const a = t > 0.5 ? i + 1 : i;
      if (a !== this.cur) {
        this.cur = a;
        [this.infos, this.words, this.list].forEach((g) => g.forEach((el, k) => el.classList.toggle('is-on', k === a)));
        this.infos.forEach((el, k) => { el.inert = k !== a; });
        this.sec.style.setProperty('--tint', this.items[a].tint);
        const pr = this.infos[a].querySelector('.oinfo3__price strong');
        if (pr) this.count(pr);
      }
    }
  }

  window.HokkaiOccasions = Occasions;
})();
