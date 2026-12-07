/* ---------- Closing a bottom sheet by dragging it down (spec 2b) ----------
   One behaviour for every dialog.sheet: the top 56px (handle and title) always drags the sheet; below it a downward
   drag moves the sheet only when the content was already scrolled to the top when the finger went down, and a
   gesture that began as a scroll never turns into a sheet drag. Touches on a ruler, slider, time box or text field
   never start one. The sheet follows the finger, closes past about 90px or on a fast flick, otherwise springs back. */
(function(){
const HEAD = 56;
const scrollerIn = (el, dl) => {
  for (let n = el; n && n !== dl.parentNode; n = n.parentElement){
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n;
    if (n === dl) break;
  }
  return null;
};
let st = null;
document.addEventListener('touchstart', e => {
  st = null;
  const dl = e.target.closest && e.target.closest('dialog.sheet[open], dialog.lgx[open]');
  if (!dl || e.touches.length > 1 || e.target.closest(NO_SHEET_DRAG)) return;
  const t = e.touches[0], head = t.clientY - dl.getBoundingClientRect().top <= HEAD;
  const sc = head ? null : scrollerIn(e.target, dl);
  if (sc && sc.scrollTop > 0) return;   // a scroll, start to finish
  st = { dl, x0: t.clientX, y0: t.clientY, t0: Date.now(), dy: 0, on: false };
}, { passive: true, capture: true });
document.addEventListener('touchmove', e => {
  if (!st) return;
  const t = e.touches[0], dx = t.clientX - st.x0, dy = t.clientY - st.y0;
  if (!st.on){
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)){ st = null; return; }
    if (dy < -6){ st = null; return; }
    if (dy <= 6) return;
    st.on = true; st.dl.style.transition = 'none';
  }
  e.preventDefault();
  st.dy = Math.max(0, dy); st.dl.style.transform = `translateY(${st.dy}px)`;
}, { passive: false, capture: true });
const end = () => {
  if (!st) return;
  const s = st; st = null; if (!s.on) return;
  const v = s.dy / Math.max(1, Date.now() - s.t0);
  s.dl.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
  if (s.dy > 90 || (v > 0.6 && s.dy > 24)){
    s.dl.style.transform = 'translateY(100%)';
    setTimeout(() => { s.dl.close(); s.dl.style.transition = ''; s.dl.style.transform = ''; }, 200);
  } else {
    s.dl.style.transform = '';
    setTimeout(() => { s.dl.style.transition = ''; }, 230);
  }
};
document.addEventListener('touchend', end, { capture: true });
document.addEventListener('touchcancel', end, { capture: true });
/* Mouse and pen: the handle still drags (desktop testing). */
document.querySelectorAll('[data-grab]').forEach(h => {
  const dl = h.closest('dialog'); let y0 = null, dy = 0;
  h.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; y0 = e.clientY; dy = 0; h.setPointerCapture(e.pointerId); dl.style.transition = 'none'; });
  h.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); dl.style.transform = `translateY(${dy}px)`; });
  const up = () => { if (y0 == null) return; y0 = null; dl.style.transition = ''; dl.style.transform = ''; if (dy > 90) dl.close(); };
  h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
});
})();
