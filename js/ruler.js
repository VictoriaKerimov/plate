/* ---------- Ruler input (spec 2b): one component for every number the person sets ----------
   The item sheet's amount card: round minus and plus buttons, the value in big bold type with its unit (or, for a
   scale, its word) underneath, and a sideways ruler of ticks dragged with a finger (the centre tick is the value,
   longer ticks at whole units, native momentum and snapping, a light haptic tick per step). Tapping the big number
   opens the keypad for typing.
   rulerInput({ min, max, step, value, unit, words, major, fmt, label, big, onChange }) returns the element. */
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
  let h = '';
  for (let i = 0; i <= n; i++){ const x = min + i * step; h += `<i class="${Math.abs(x / major - Math.round(x / major)) < 1e-6 ? 'lg' : ''}"></i>`; }
  ticks.innerHTML = h;
  ruler.style.padding = `0 calc(50% - ${TICK / 2}px)`; ticks.style.setProperty('--tk', TICK + 'px');
  if (n <= 24) el.classList.add('few');
  el.setAttribute('role', 'group'); if (o.label) el.setAttribute('aria-label', o.label);

  const show = () => {
    numB.textContent = fmtV(val);
    unitE.textContent = o.words ? (o.words[Math.round(val)] || '') : (typeof o.unit === 'function' ? o.unit(val) : (o.unit || ''));
    minus.disabled = val <= min; plus.disabled = val >= max;
  };
  let quiet = false, rq = false;
  const place = () => {
    if (!ruler.clientWidth) return;
    quiet = true; ruler.scrollLeft = Math.round((val - min) / step) * TICK;
    requestAnimationFrame(() => requestAnimationFrame(() => { quiet = false; }));
  };
  const set = (v, from) => {
    v = clamp(v);
    if (v === val){ if (from !== 'scroll') place(); return; }
    val = v; show();
    if (from === 'scroll'){ if (window.fx && fx.step) fx.step(); }
    else place();
    if (o.onChange) o.onChange(val);
    el.dispatchEvent(new Event('input', { bubbles: true }));   // so sheets that save on input also save ruler changes
  };
  minus.onclick = () => { set(val - step, 'btn'); if (window.fx) fx.tick(); };
  plus.onclick = () => { set(val + step, 'btn'); if (window.fx) fx.tick(); };
  ruler.addEventListener('scroll', () => {
    if (quiet || rq) return; rq = true;
    requestAnimationFrame(() => { rq = false; set(min + Math.round(ruler.scrollLeft / TICK) * step, 'scroll'); });
  }, { passive: true });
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
  /* The ruler can only be placed once it has a width (it may be built before its sheet opens). */
  if (window.ResizeObserver) new ResizeObserver(() => place()).observe(ruler);
  requestAnimationFrame(place);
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
