/* ---------- Ruler input (spec 2b): one component for every number the person sets ----------
   The item sheet's amount card: round minus and plus buttons, the value in big bold type with its unit (or, for a
   scale, its word) underneath, and a sideways ruler of ticks dragged with a finger (the centre tick is the value,
   one tick per step with a longer tick every 5 and a number every 10, native momentum then a snap to the nearest
   tick, a light haptic tick per step). Minus and plus repeat and speed up while held. Tapping the big number opens
   the keypad for typing.
   rulerInput({ min, max, step, value, unit, words, fmt, tickFmt, label, big, twelfths, onChange }) returns the element.
   twelfths: a food amount, stepping by 1/12 and shown as a fraction. */
/* The scrolling part of every ruler (this input and the item sheet's ruler share it). iPhone Safari does not count a
   scroller's right padding as scrollable space, so the centring space is two spacer elements inside the ticks row,
   sized in pixels from the ruler's width: then the first tick can sit under the centre mark at scroll 0 and the last
   one at the end. place(i) puts tick i under the mark; onIndex(cb) reports the tick a finger drag stops on. */
function rulerTrack(ruler, ticks, TICK){
  let want = 0, quiet = false, qt = 0, rq = false, cb = null, touching = false, st = 0;
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fit = () => {
    const w = ruler.clientWidth; if (!w) return false;
    const sp = Math.max(0, (w - TICK) / 2) + 'px';
    ticks.querySelectorAll('.rl-sp').forEach(e => { e.style.width = sp; });
    return true;
  };
  /* One tick per step, a longer tick every 5 steps and a number every 10 (from `phase`, the index of a round value).
     The ticks are one painted band (two repeating gradients), not thousands of elements, so a fine step (1 kcal over
     800 to 6,000) stays light; only the labels are elements. few: every tick long, no labels (word scales).
     twelfths (food amounts, from 0): the longest tick on whole numbers, longer ones on quarters and thirds, and a
     label on wholes, thirds and halves. */
  function build(n, phase, label, few, twelfths){
    const band = document.createElement('div'); band.className = 'rl-band' + (twelfths ? ' twelfths' : few ? ' few' : '');
    band.style.width = n * TICK + 'px';
    band.style.setProperty('--tk', TICK + 'px');
    band.style.setProperty('--ph', ((phase % 5) + 5) % 5 * TICK + 'px');
    if (twelfths){
      let h = '';
      for (let i = 0; i < n; i += 2){ if ([0, 4, 6, 8].includes(i % 12)) h += `<span${i % 12 ? '' : ' class="whole"'} style="left:${i * TICK + TICK / 2}px">${Portion.amountText(i % 12 ? i % 12 / 12 : i / 12)}</span>`; }
      band.innerHTML = h;
    } else if (label && !few){
      let h = '';
      for (let i = ((phase % 10) + 10) % 10; i < n; i += 10){ const t = label(i); if (t !== '' && t != null) h += `<span style="left:${i * TICK + TICK / 2}px">${t}</span>`; }
      band.innerHTML = h;
    }
    ticks.innerHTML = '<span class="rl-sp"></span>'; ticks.append(band); ticks.insertAdjacentHTML('beforeend', '<span class="rl-sp"></span>');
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
  /* Momentum is native; once the ruler comes to rest (and no finger is on it) it settles exactly on a tick. */
  const settle = () => { if (touching || quiet) return; const i = Math.round(ruler.scrollLeft / TICK); if (Math.abs(ruler.scrollLeft - i * TICK) > 0.5) place(i, true); };
  const later = () => { clearTimeout(st); st = setTimeout(settle, 140); };
  /* A finger on the ruler always wins over a smooth scroll still running. */
  const grab = () => { quiet = false; clearTimeout(qt); clearTimeout(st); };
  ruler.addEventListener('touchstart', () => { touching = true; grab(); }, { passive: true });
  ruler.addEventListener('touchend', () => { touching = false; later(); }, { passive: true });
  ruler.addEventListener('touchcancel', () => { touching = false; later(); }, { passive: true });
  ruler.addEventListener('pointerdown', grab);
  ruler.addEventListener('wheel', grab, { passive: true });
  ruler.addEventListener('scroll', () => {
    later();
    if (quiet || rq || !cb) return; rq = true;
    requestAnimationFrame(() => { rq = false; if (!quiet) cb(want = Math.round(ruler.scrollLeft / TICK)); });
  }, { passive: true });
  /* Hidden when built (a sheet not open yet): place again as soon as it has a width. */
  if (window.ResizeObserver) new ResizeObserver(() => { if (fit()) place(want); }).observe(ruler);
  return { build, place, onIndex: f => { cb = f; }, fit };
}
/* Holding minus or plus repeats: one step, then after about 0.6 s faster and faster, up to about 20 steps a second. */
function holdRepeat(btn, fn){
  let t = 0, n = 0, on = false;
  const stop = () => { on = false; clearTimeout(t); };
  const tick = () => { if (!on || btn.disabled) return stop(); fn(); n++; t = setTimeout(tick, Math.max(50, 180 - n * 12)); };
  btn.addEventListener('pointerdown', e => { if (e.button > 0) return; on = true; n = 0; fn(); btn._held = true; t = setTimeout(tick, 600); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => btn.addEventListener(k, stop));
  btn.addEventListener('contextmenu', e => e.preventDefault());
  /* keyboard and assistive taps arrive as a click with no pointerdown before it */
  btn.addEventListener('click', () => { if (btn._held){ btn._held = false; return; } fn(); });
}
/* Sheets close by dragging down, but never from a touch that starts on a ruler, slider, time box or text field. */
const NO_SHEET_DRAG = '.rl-ruler, .mi-ruler, input, textarea, select, .msl';

function rulerInput(o){
  const tw = !!o.twelfths, step = tw ? Portion.TWELFTH : o.step || 1, min = o.min, max = o.max;
  const n = Math.round((max - min) / step), TICK = n <= 24 ? 28 : 12, dec = tw ? 10 : (String(step).split('.')[1] || '').length;
  const clamp = v => Math.min(max, Math.max(min, +(Math.round((num(v) - min) / step) * step + min).toFixed(dec)));
  const fmtV = v => tw ? Portion.amountText(v) : o.fmt ? o.fmt(v) : (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : String(+v.toFixed(dec)));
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
  /* a number every 10 steps, on round values (multiples of 10 steps) */
  const phase = ((-Math.round(min / step)) % 10 + 10) % 10;
  const lbl = i => { const v = +(min + i * step).toFixed(dec); return o.tickFmt ? o.tickFmt(v) : (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : String(v)); };
  track.build(n + 1, phase, lbl, n <= 24, tw);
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
  holdRepeat(minus, () => { set(val - step, 'btn'); if (window.fx) fx.tick(); });
  holdRepeat(plus, () => { set(val + step, 'btn'); if (window.fx) fx.tick(); });
  /* Typing: the big number turns into a number field with the keypad. */
  numB.onclick = () => {
    const inp = document.createElement('input');
    inp.type = 'number'; inp.inputMode = dec ? 'decimal' : 'numeric'; inp.className = 'rl-type';
    inp.value = String(tw ? +val.toFixed(2) : val); inp.min = min; inp.max = max; inp.step = step; inp.setAttribute('aria-label', o.label || 'Value');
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
/* A weight ruler (stored in lb): step 0.1 lb, or 0.1 kg in metric. */
function massRuler(lb, set, o = {}){
  const m = isMetric(), lo = o.min || 60, hi = o.max || 700;
  return rulerInput(Object.assign({}, o, m
    ? { min: +(lo * LB_KG).toFixed(1), max: +(hi * LB_KG).toFixed(1), step: 0.1, value: +(num(lb || o.start || 150) * LB_KG).toFixed(1), unit: 'kg', onChange: v => set(Math.round(v / LB_KG * 10) / 10) }
    : { min: lo, max: hi, step: 0.1, value: num(lb) || o.start || 150, unit: 'lb', onChange: set }));
}
/* A volume ruler (stored in oz). */
function volRuler(oz, set, o){
  const m = isMetric();
  return rulerInput(Object.assign({}, o, m
    ? { min: Math.round(o.min * OZ_ML / 10) * 10, max: Math.round(o.max * OZ_ML / 10) * 10, step: o.mlStep, value: Math.round(num(oz) * OZ_ML / o.mlStep) * o.mlStep, unit: 'ml', onChange: v => set(Math.round(v / OZ_ML * 10) / 10) }
    : { min: o.min, max: o.max, step: o.ozStep, value: num(oz), unit: 'oz', onChange: set }));
}
/* Height (stored as feet + inches): step 0.25 in, or 0.5 cm in metric. */
function heightRuler(b, set, o = {}){
  const inches = b.ft ? b.ft * 12 + num(b.inch) : 66;
  const put = i => set(Math.floor(i / 12), +(i - Math.floor(i / 12) * 12).toFixed(1));
  return isMetric()
    ? rulerInput(Object.assign({ min: 91, max: 244, step: 0.5, value: Math.round(inches * 2.54 * 2) / 2, unit: 'cm', onChange: v => put(Math.round(v / 2.54 * 4) / 4) }, o))
    : rulerInput(Object.assign({ min: 36, max: 96, step: 0.25, value: Math.round(inches * 4) / 4, unit: 'ft and in', fmt: v => `${Math.floor(v / 12)}′ ${+(v % 12).toFixed(2)}″`, tickFmt: v => `${Math.floor(v / 12)}′${+(v % 12).toFixed(1)}″`, onChange: put }, o));
}
