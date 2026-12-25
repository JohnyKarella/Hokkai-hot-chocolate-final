/* =============================================================
   v2.5: the hero now plays assets/video/hero-cup.mp4 (files are named in index.html).
   The film's own warm backdrop is continued by the hero background, so it flows.
   (The transparent WebM / frame code below is kept for older set-ups.)
   -------------------------------------------------------------
   HOKKAI — Hero film: milk + chocolate shavings pouring into a cup.
   A transparent (alpha) video with a solid, opaque cup. It always plays
   forwards and loops seamlessly: over the last half second the handle
   turns back round to where the film starts, so there is no jump.
   • Chrome / Edge / Firefox / Android: plays assets/video/hero-pour.webm
     (VP9 with a transparent background).
   • Safari / iPhone / iPad (no transparent WebM): plays the same film
     from transparent WebP frames on a canvas, at 24 fps.
   It pauses when the hero is off screen, to save battery.
============================================================= */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ua = navigator.userAgent;
  const isApple = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document) ||
    (/Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android/.test(ua));
  const pad3 = (n) => String(n).padStart(3, '0');

  function HeroVideo(root) {
    const box = root.querySelector('[data-hvid]');
    if (!box) return { tick() {} };
    const video = box.querySelector('.hvid__v');
    const cv = box.querySelector('.hvid__c');
    const poster = box.querySelector('.hvid__poster');
    let visible = true, mode = '';
    const ready = () => box.classList.add('is-ready');

    new IntersectionObserver((es) => es.forEach((e) => {
      visible = e.isIntersecting;
      if (mode === 'video') { if (visible && !reduce) video.play().catch(() => {}); else video.pause(); }
    })).observe(box);

    /* ---------- 1. transparent WebM ---------- */
    function useVideo() {
      mode = 'video';
      box.classList.add('use-video');
      video.muted = true; video.loop = true; video.playsInline = true;
      video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
      video.src = video.dataset.webm;
      video.addEventListener('playing', ready, { once: true });
      video.addEventListener('loadeddata', () => { if (reduce) ready(); }, { once: true });
      video.addEventListener('error', useFrames, { once: true });
      if (!reduce) video.play().catch(() => {
        // autoplay blocked: start on the first touch / click
        const go = () => { video.play().catch(() => {}); window.removeEventListener('pointerdown', go); };
        window.addEventListener('pointerdown', go);
      });
    }

    /* ---------- 2. frame film on a canvas (Safari) ---------- */
    let frames = [], ok = [], count = 0, fps = 24, ctx, t0 = 0, last = -1;
    function useFrames() {
      if (mode === 'frames') return;
      mode = 'frames';
      video.removeAttribute('src'); video.load();
      box.classList.remove('use-video'); box.classList.add('use-frames');
      count = +cv.dataset.count; fps = +cv.dataset.fps || 24;
      ctx = cv.getContext('2d');
      let loaded = 0;
      for (let i = 0; i < count; i++) {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => {
          ok[i] = 1; loaded++;
          if (i === 0) { cv.width = im.naturalWidth; cv.height = im.naturalHeight; draw(0); }
          if (loaded === count) { ready(); t0 = performance.now(); }
        };
        im.src = `${cv.dataset.frames}/f${pad3(i + 1)}.webp`;
        frames[i] = im;
      }
    }
    function draw(i) {
      if (!ok[i] || i === last) return;
      last = i;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(frames[i], 0, 0);
    }

    // v2.5: an ordinary MP4 film (H.264) plays everywhere, Safari / iPhone included
    if (video.dataset.mp4) {
      mode = 'video';
      box.classList.add('use-video');
      video.muted = true; video.loop = true; video.playsInline = true;
      video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
      video.src = video.dataset.mp4;
      video.addEventListener('playing', ready, { once: true });
      video.addEventListener('loadeddata', () => { if (reduce) ready(); }, { once: true });
      if (!reduce) video.play().catch(() => {
        const go = () => { video.play().catch(() => {}); window.removeEventListener('pointerdown', go); };
        window.addEventListener('pointerdown', go);
      });
      return { tick() {} };
    }

    // a quick check: can this browser decode VP9 WebM at all?
    const canWebm = !!video.canPlayType && video.canPlayType('video/webm; codecs="vp9"') !== '';
    if (!isApple && canWebm) useVideo(); else useFrames();

    return {
      tick(now) {
        if (mode !== 'frames' || !visible || reduce || !t0) return;
        const k = Math.floor(((now - t0) / 1000) * fps);
        let i;
        if (cv.dataset.pingpong === '1') { const P = count * 2 - 2; const m = k % P; i = m < count ? m : P - m; }
        else i = k % count;
        draw(i);
      },
    };
  }

  window.HokkaiHeroVideo = HeroVideo;
})();
