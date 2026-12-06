/* Pinned card headers (spec, Home > Pinned card headers). CSS sticky does the pinning; this only fades.
   For each section: once its card has pinned, its strip fades from 1 to 0 while the next card's top travels from
   the strip's bottom up to the pin line, so two strips never show at once. Scrolling back reverses it, because
   everything is worked out from the current positions. Opacity only, in rAF from a passive scroll listener. */
(() => {
  let queued = false;
  const pinY = () => { const b = $('#pinBand'); return b ? b.offsetHeight : 12; };
  function sections(box){ return box ? [...box.children].filter(s => s.classList.contains('dsec') && s.offsetParent) : []; }
  function run(){
    queued = false;
    const tab = document.body.dataset.tab, pin = pinY(), band = $('#pinBand');
    const box = tab === 'home' ? $('#homeCards') : tab === 'data' ? $('#dataSecs') : null;
    if (band) band.style.opacity = tab === 'home' ? Math.max(0, Math.min(1, scrollY / 280)).toFixed(3) : '1';
    const secs = sections(box);
    secs.forEach((s, i) => {
      const head = s.querySelector(tab === 'home' ? '.chead' : '.dsec-bar'); if (!head) return;
      const body = tab === 'home' ? s.querySelector('.hcard') : s, top = body.getBoundingClientRect().top;
      const strip = head.offsetHeight, next = secs[i + 1];
      const nTop = next ? (tab === 'home' ? next.querySelector('.hcard') : next).getBoundingClientRect().top : Infinity;
      const pinned = top < pin - 0.5;
      head.style.opacity = pinned ? Math.max(0, Math.min(1, (nTop - pin) / strip)).toFixed(3) : '';
      head.classList.toggle('pinned', pinned);   // page colour behind the strip's rounded top corners
      tab === 'home' && s.querySelectorAll('.hcard>.cplus, .hcard>.fs-ctl').forEach(plus => plus.style.opacity = pinned ? Math.max(0, 1 - (pin - top) / 28).toFixed(3) : '');
    });
  }
  const queue = () => { if (!queued){ queued = true; requestAnimationFrame(run); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  window.pinHeaders = queue;
  new MutationObserver(queue).observe(document.body, { attributes: true, attributeFilter: ['data-tab'] });
  if (window.ResizeObserver){ const ro = new ResizeObserver(queue); ['#homeCards', '#dataSecs'].forEach(q => $(q) && ro.observe($(q))); }
})();
