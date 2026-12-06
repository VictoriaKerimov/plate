/* Pinned card headers (spec, Home > Pinned card headers). CSS sticky does the pinning; this fades and clips.
   One layer per card: the whole card gets one opacity and one clip. The body tucks under the strip at full opacity,
   then the strip fades from 1 to 0 while the next card's top travels from just below the strip up to the pin line.
   Nothing shows above the pin line or below the next card's top. Scrolling back reverses it exactly.
   Smooth scrolling (spec 8): no layout reads while scrolling. Each card's document position and size are measured once
   (and again on resize, tab change or when a card's content changes); each frame uses only those numbers and scrollY. */
(() => {
  let queued = false, M = null;
  const sections = box => box ? [...box.children].filter(s => s.classList.contains('dsec') && s.offsetParent) : [];
  function measure(){
    const tab = document.body.dataset.tab, band = $('#pinBand');
    const box = tab === 'home' ? $('#homeCards') : tab === 'data' ? $('#dataSecs') : null;
    const y = scrollY;
    M = { tab, pin: band ? band.offsetHeight : 12, items: sections(box).map(s => {
      const head = s.querySelector(tab === 'home' ? '.chead' : '.dsec-bar'), card = tab === 'home' ? s.querySelector('.hcard') : s;
      const r = card.getBoundingClientRect();
      return { s, head, card, top: r.top + y, bottom: r.bottom + y, strip: head ? head.offsetHeight : 56,
        plus: tab === 'home' ? [...s.querySelectorAll('.hcard>.cplus, .hcard>.fs-ctl')] : [], last: {} };
    }) };
    M.items.forEach(it => { it.card.style.clipPath = ''; it.card.style.opacity = ''; });
  }
  const set = (it, el, k, v) => { const key = k + (el === it.card ? '' : el.className); if (it.last[key] !== v){ it.last[key] = v; el.style[k] = v; } };
  function run(){
    queued = false;
    if (!M || M.tab !== document.body.dataset.tab) measure();
    const { tab, pin, items } = M, y = scrollY, band = $('#pinBand');
    if (band && !CSS_FADE) band.style.opacity = tab === 'home' ? Math.max(0, Math.min(1, y / 280)).toFixed(3) : '1';
    items.forEach((it, i) => {
      if (!it.head) return;
      const top = it.top - y, next = items[i + 1], nTop = next ? next.top - y : Infinity, pinned = top < pin - 0.5;
      const below = next ? Math.max(0, it.bottom - next.top) : 0;
      set(it, it.card, 'clipPath', pinned ? `inset(${(pin - top).toFixed(1)}px 0 ${below.toFixed(1)}px 0 round 28px 28px 0 0)` : '');
      set(it, it.card, 'opacity', pinned ? Math.max(0, Math.min(1, (nTop - pin) / it.strip)).toFixed(3) : '');
      if (it.last.pinned !== pinned){ it.last.pinned = pinned; it.head.classList.toggle('pinned', pinned); }
      it.plus.forEach(p => set(it, p, 'opacity', pinned ? Math.max(0, 1 - (pin - top) / 28).toFixed(3) : ''));
    });
  }
  /* Where the browser supports scroll-driven animations, the pin band's fade on Home is pure CSS (style.css). */
  const CSS_FADE = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()'));
  const queue = () => { if (!queued){ queued = true; requestAnimationFrame(run); } };
  const remeasure = () => { M = null; queue(); };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', remeasure);
  addEventListener('orientationchange', remeasure);
  window.pinHeaders = remeasure;
  new MutationObserver(remeasure).observe(document.body, { attributes: true, attributeFilter: ['data-tab'] });
  if (window.ResizeObserver){ const ro = new ResizeObserver(remeasure); ['#homeCards', '#dataSecs'].forEach(q => $(q) && ro.observe($(q))); document.querySelectorAll('#homeCards .hcard, #dataSecs>.dsec').forEach(c => ro.observe(c)); }
})();
