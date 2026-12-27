/* Pinned card headers (spec, Home > Pinned card headers, items 1-9).
   Everything that moves with the scroll runs natively, in the same frame as the scroll:
   - the strip is the card's own header, position:sticky, with its own white background and 28px corners (style.css);
   - one fixed top mask (#pinBand) in the page colour hides whatever has scrolled past the pin line, and its two
     inverse-corner pieces keep the strip's top corners round over the body sliding under it;
   - each card fades as one element with a CSS scroll-driven animation (animation-timeline: scroll(root)).
   This file only measures, once per layout change (never in a scroll handler), where each card's fade starts and ends,
   and writes those numbers into the card's animation-range. Where the browser has no scroll-driven animations,
   pinning is turned off entirely (html.nopin): cards scroll normally with their own rounded corners, nothing pins or fades. */
(() => {
  const CSS_SCROLL = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()'));
  if (!CSS_SCROLL){ document.documentElement.classList.add('nopin'); window.pinHeaders = () => {}; return; }
  let queued = false;
  const visible = box => box ? [...box.children].filter(s => s.classList.contains('dsec') && s.offsetParent) : [];
  function measure(){
    queued = false;
    const tab = document.body.dataset.tab;
    const box = tab === 'home' ? $('#homeCards') : tab === 'data' ? $('#dataSecs') : null;
    if (!box) return;
    const band = $('#pinBand'), pin = band ? band.offsetHeight : 12, y = scrollY;
    const cards = visible(box).map(s => {
      const card = tab === 'home' ? s.querySelector('.hcard') : s, head = s.querySelector(tab === 'home' ? '.chead' : '.dsec-bar');
      return { card, head, top: card.getBoundingClientRect().top + y };
    });
    if (band) band.style.setProperty('--mask1', tab === 'home' && cards[0] ? Math.max(1, Math.min(280, cards[0].top - pin)).toFixed(1) + 'px' : '280px');
    cards.forEach((c, i) => {
      const next = cards[i + 1];
      if (!next || !c.head){ c.card.style.removeProperty('--fade0'); c.card.style.removeProperty('--fade1'); c.card.classList.remove('pinfade'); return; }
      const strip = c.head.offsetHeight || 56, end = Math.max(0, next.top - pin);
      c.card.style.setProperty('--fade0', Math.max(0, end - strip).toFixed(1) + 'px');
      c.card.style.setProperty('--fade1', Math.max(1, end).toFixed(1) + 'px');
      c.card.classList.add('pinfade');
    });
  }
  const remeasure = () => { if (!queued){ queued = true; requestAnimationFrame(measure); } };
  addEventListener('resize', remeasure);
  addEventListener('orientationchange', remeasure);
  window.pinHeaders = remeasure;
  new MutationObserver(remeasure).observe(document.body, { attributes: true, attributeFilter: ['data-tab'] });
  if (window.ResizeObserver){
    const ro = new ResizeObserver(remeasure);
    ['#homeCards', '#dataSecs'].forEach(q => $(q) && ro.observe($(q)));
    new MutationObserver(remeasure).observe($('#homeCards'), { childList: true });
    new MutationObserver(remeasure).observe($('#dataSecs'), { childList: true });
    document.querySelectorAll('#homeCards .hcard, #dataSecs>.dsec').forEach(c => ro.observe(c));
  }
  remeasure();
})();
