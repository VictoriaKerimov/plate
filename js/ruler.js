/* ---------- Ruler input (spec 2b): one component for every number the person sets ----------
   The item sheet's amount card: round minus and plus buttons, the value in big bold type with its unit (or, for a
   scale, its word) underneath, and a sideways ruler of ticks dragged with a finger (the centre tick is the value,
   longer ticks at whole units, native momentum and snapping, a light haptic tick per step). Tapping the big number
   opens the keypad for typing.
   rulerInput({ min, max, step, value, unit, words, major, fmt, label, big, onChange }) returns the element. */
/* The scrolling part of every ruler (this input and the item sheet's ruler share it). iPhone Safari does not count a
   scroller's right padding as scrollable space, so the centring space is two spacer elements inside the ticks row,
   sized in pixels from the ruler's width: then the first tick can sit under the centre mark at scroll 0 and the last
   one at the end. place(i) puts tick i under the mark; onIndex(cb) reports the tick a finger drag stops on. */
function rulerTrack(ruler, ticks, TICK){
  let want = 0, quiet = false, qt = 0, rq = false, cb = null;
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fit = () => {
    const w = ruler.clientWidth; if (!w) return false;
    const sp = Math.max(0, (w - TICK) / 2) + 'px';
    ticks.querySelectorAll('.rl-sp').forEach(e => { e.style.width = sp; });
    return true;
  };
  function build(n, isMajor){
    let h = '<span class="rl-sp"></span>';
    for (let i = 0; i < n; i++) h += `<i class="${isMajor(i) ? 'lg' : ''}"></i>`;
    ticks.innerHTML = h + '<span class="rl-sp"></span>';
    ticks.style.setProperty('--tk', TICK + 'px');
    fit();
  }
  function place(i, smooth){
    want = i; if (!fit()) return;
    const x = i * TICK; if (Math.abs(ruler.scrollLeft - x) < 1) return;
    quiet = true; clearTimeout(qt);
    if (smooth && !reduce() && ruler.scrollTo) ruler.scrollTo({ left: x, behavior: 'smooth' }); else ruler.scrollLeft = x;
    qt = setTimeout(() => { quiet = false; if (!smooth && Math.abs(ruler.scrollLeft - want * TICK) > 1) place(want); }, smooth ? 450 : 60);
  }
  /* A finger on the ruler always wins over a smooth scroll still running. */
  const grab = () => { quiet = false; clearTimeout(qt); };
  ruler.addEventListener('touchstart', grab, { passive: true });
  ruler.addEventListener('pointerdown', grab);
  ruler.addEventListener('wheel', grab, { passive: true });
  ruler.addEventListener('scroll', () => {
    if (quiet || rq || !cb) return; rq = true;
    requestAnimationFrame(() => { rq = false; if (!quiet) cb(want = Math.round(ruler.scrollLeft / TICK)); });
  }, { passive: true });
  /* Hidden when built (a sheet not open yet): place again as soon as it has a width. */
  if (window.ResizeObserver) new ResizeObserver(() => { if (fit()) place(want); }).observe(ruler);
  return { build, place, onIndex: f => { cb = f; }, fit };
}
/* Sheets close by dragging down, but never from a touch that starts on a ruler, slider, time box or text field. */
const NO_SHEET_DRAG = '.rl-ruler, .mi-ruler, input, textarea, select, .msl';

function rulerInput(o){
  const step = o.step || 1, min = o.min, max = o.max;
  const n = Math.round((max - min) / step), TICK = n <= 24 ? 28 : 12, dec = (String(step).split('.')[1] || '').length;
  const major = o.major || (step < 1 ? 1 : step >= 50 ? step * 10 : step * 5);
  const clamp = v => Math.min(max, Math.max(min, +(Math.round((num(v) - min) / step) * step + min).toFixed(dec)));
  const fmtV = v => o.fmt ? o.fmt(v) : (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : String(+v.toFixed(dec)));
  let val = clamp(o.value == null || o.value === '' ? min : o.value);

  const el = document.createElement('div');
  el.className = 'rl' + (o.big ? ' rl-big' : '');
  el.innerHTML = `<div class="rl-row"><button type="button" class="rl-pm" aria-label="Less">−</button>`
    + `<div class="rl-mid"><button type="button" class="rl-num" aria-label="Type ${o.label || 'a value'}"></button><span class="rl-unit"></span></div>`
    + `<button type="button" class="rl-pm" aria-label="More">+</button></div>`
    + `<div class="rl-rw" aria-hidden="true"><div class="rl-ruler"><div class="rl-ticks"></div></div><i class="rl-mark"></i></div>`;
  const [minus, plus] = el.querySelectorAll('.rl-pm'), numB = el.querySelector('.rl-num'), unitE = el.querySelector('.rl-unit');
  const ruler = el.querySelector('.rl-ruler'), ticks = el.querySelector('.rl-ticks');
  const track = rulerTrack(ruler, ticks, TICK);
  track.build(n + 1, i => { const x = min + i * step; return Math.abs(x / major - Math.round(x / major)) < 1e-6; });
  if (n <= 24) el.classList.add('few');
  el.setAttribute('role', 'group'); if (o.label) el.setAttribute('aria-label', o.label);

  const show = () => {
    numB.textContent = fmtV(val);
    unitE.textContent = o.words ? (o.words[Math.round(val)] || '') : (typeof o.unit === 'function' ? o.unit(val) : (o.unit || ''));
    minus.disabled = val <= min; plus.disabled = val >= max;
  };
  const place = smooth => track.place(Math.round((val - min) / step), smooth);
  const set = (v, from) => {
    v = clamp(v);
    if (v === val){ if (from !== 'scroll') place(from !== 'api'); return; }
    val = v; show();
    if (from === 'scroll'){ if (window.fx && fx.step) fx.step(); }
    else place(from === 'btn' || from === 'type');
    if (o.onChange) o.onChange(val);
    el.dispatchEvent(new Event('input', { bubbles: true }));   // so sheets that save on input also save ruler changes
  };
  track.onIndex(i => set(min + i * step, 'scroll'));
  minus.onclick = () => { set(val - step, 'btn'); if (window.fx) fx.tick(); };
  plus.onclick = () => { set(val + step, 'btn'); if (window.fx) fx.tick(); };
  /* Typing: the big number turns into a number field with the keypad. */
  numB.onclick = () => {
    const inp = document.createElement('input');
    inp.type = 'number'; inp.inputMode = dec ? 'decimal' : 'numeric'; inp.className = 'rl-type';
    inp.value = String(val); inp.min = min; inp.max = max; inp.step = step; inp.setAttribute('aria-label', o.label || 'Value');
    numB.replaceWith(inp); inp.focus(); inp.select();
    const done = () => { if (!inp.isConnected) return; const v = inp.value === '' ? val : +inp.value; inp.replaceWith(numB); set(v, 'type'); show(); };
    inp.onblur = done; inp.onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); done(); } };
  };
  show();
  place(false); requestAnimationFrame(() => place(false));
  el.value = () => val;
  el.setValue = v => set(v, 'api');
  return el;
}

/* Unit helpers: values are stored in US units (oz, lb, inches) and the ruler works in the chosen system. */
const LB_KG = 0.45359237, OZ_ML = 29.5735;
/* A weight ruler (stored in lb): step 0.5 lb, or 0.2 kg in metric. */
function massRuler(lb, set, o = {}){
  const m = isMetric(), lo = o.min || 60, hi = o.max || 700;
  return rulerInput(Object.assign({}, o, m
    ? { min: +(lo * LB_KG).toFixed(1), max: +(hi * LB_KG).toFixed(1), step: 0.2, major: 1, value: +(num(lb || o.start || 150) * LB_KG).toFixed(1), unit: 'kg', onChange: v => set(Math.round(v / LB_KG * 10) / 10) }
    : { min: lo, max: hi, step: 0.5, major: 5, value: num(lb) || o.start || 150, unit: 'lb', onChange: set }));
}
/* A volume ruler (stored in oz). */
function volRuler(oz, set, o){
  const m = isMetric();
  return rulerInput(Object.assign({}, o, m
    ? { min: Math.round(o.min * OZ_ML / 10) * 10, max: Math.round(o.max * OZ_ML / 10) * 10, step: o.mlStep, major: o.mlStep * 10, value: Math.round(num(oz) * OZ_ML / o.mlStep) * o.mlStep, unit: 'ml', onChange: v => set(Math.round(v / OZ_ML * 10) / 10) }
    : { min: o.min, max: o.max, step: o.ozStep, major: o.ozStep * (o.ozStep >= 5 ? 4 : 8), value: num(oz), unit: 'oz', onChange: set }));
}
/* Height (stored as feet + inches): step 0.5 in, or 1 cm in metric. */
function heightRuler(b, set, o = {}){
  const inches = b.ft ? b.ft * 12 + num(b.inch) : 66;
  const put = i => set(Math.floor(i / 12), +(i - Math.floor(i / 12) * 12).toFixed(1));
  return isMetric()
    ? rulerInput(Object.assign({ min: 91, max: 244, step: 1, major: 10, value: Math.round(inches * 2.54), unit: 'cm', onChange: v => put(Math.round(v / 2.54 * 2) / 2) }, o))
    : rulerInput(Object.assign({ min: 36, max: 96, step: 0.5, major: 12, value: inches, unit: 'ft and in', fmt: v => `${Math.floor(v / 12)}′ ${+(v % 12).toFixed(1)}″`, onChange: put }, o));
}
