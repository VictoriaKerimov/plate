/* Nutrition editor (spec 8, item sheet): one shared bottom sheet with a Calories ruler and a colour-coded slider card
   per nutrient (Protein, Carbs, Fat, Fiber, Sugar, Sodium), opened from the item sheet's numbers. Never plain number boxes. */
(function(){
const dlg = document.createElement('dialog');
dlg.id = 'nuDlg'; dlg.className = 'sheet sx-sheet nu-sheet'; dlg.setAttribute('aria-label', 'Nutrition');
dlg.innerHTML = '<div class="ms-grab" data-grab aria-hidden="true"></div><div class="edhead"><h2>Nutrition</h2></div>'
  + '<div id="nuBody"></div><button type="button" class="btn primary wide" id="nuDone">Done</button>';
document.body.append(dlg);

const ROWS = [
  ['p', 'Protein', 'var(--rp)', 'g'], ['c', 'Carbs', 'var(--rc)', 'g'], ['f', 'Fat', 'var(--rf)', 'g'],
  ['fiber', 'Fiber', 'var(--neutral)', 'g'], ['sugar', 'Sugar', 'var(--neutral)', 'g'], ['sodium', 'Sodium', 'var(--neutral)', 'mg']
];
let vals = null, onDone = null, onLive = null;

/* grams: 0.1 g steps under 10 g, otherwise 1 g; sodium: 5 mg steps */
const stepFor = (k, v) => k === 'sodium' ? 5 : v < 10 ? 0.1 : 1;
const snap = (k, v) => { const s = stepFor(k, v); return Math.max(0, +(Math.round(v / s) * s).toFixed(1)); };
const maxFor = (k, v) => k === 'sodium' ? Math.min(10000, Math.max(2000, Math.ceil(v * 3 / 5) * 5)) : Math.max(100, Math.ceil(v * 3));

function sliderCard(k, name, color, unit){
  let max = maxFor(k, vals[k]);
  const r = document.createElement('input');
  r.type = 'range'; r.className = 'msl'; r.min = 0; r.setAttribute('aria-label', `${name} in ${unit === 'mg' ? 'milligrams' : 'grams'}`);
  const val = document.createElement('button'); val.type = 'button'; val.className = 'msl-val'; val.setAttribute('aria-label', 'Type ' + name);
  const card = document.createElement('div'); card.className = 'msl-card'; card.style.setProperty('--mc', color);
  card.innerHTML = `<div class="msl-top"><i class="msl-dot"></i><span class="msl-n">${name}</span></div>`;
  card.firstChild.append(val); card.append(r);
  const show = () => {
    const v = vals[k];
    r.max = max; r.step = k === 'sodium' ? 5 : v < 10 ? 0.1 : 1; r.value = v;
    card.style.setProperty('--pct', Math.min(100, v / max * 100).toFixed(1) + '%');
    val.textContent = `${k === 'sodium' ? Math.round(v).toLocaleString() : +v.toFixed(1)} ${unit}`;
  };
  const put = (x, typed) => {
    x = snap(k, Math.min(typed ? 99999 : max, x));
    if (typed && x > max) max = maxFor(k, x);
    if (x === vals[k]) return show();
    vals[k] = x; show(); if (onLive) onLive({ ...vals });
  };
  r.oninput = () => { put(+r.value); if (window.fx && fx.step) fx.step(); };
  r.onchange = () => { const m = maxFor(k, vals[k]); if (m > max){ max = m; show(); } };   // room to keep going after reaching the end
  val.onclick = () => {
    const inp = document.createElement('input');
    inp.type = 'number'; inp.inputMode = k === 'sodium' ? 'numeric' : 'decimal'; inp.className = 'msl-type'; inp.min = 0; inp.value = +vals[k].toFixed(1);
    inp.setAttribute('aria-label', name);
    val.replaceWith(inp); inp.focus(); inp.select();
    const done = () => { if (!inp.isConnected) return; inp.replaceWith(val); if (inp.value !== '') put(+inp.value, true); };
    inp.onblur = done; inp.onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); done(); } };
  };
  show();
  return card;
}

/* v: { kcal, p, c, f, fiber, sugar, sodium } for the whole portion. done(v) gets the edited numbers; live(v) on each change. */
function openNutrition(v, done, live){
  vals = {}; ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'].forEach(k => { vals[k] = Math.max(0, num(v[k])); });
  vals.kcal = Math.round(vals.kcal); ROWS.forEach(([k]) => { vals[k] = snap(k, vals[k]); });
  onDone = done || null; onLive = live || null;
  const body = $('#nuBody'); body.innerHTML = '';
  const kc = rulerInput({ min: 0, max: 3000, step: 1, value: Math.min(3000, vals.kcal), unit: 'kcal', label: 'Calories',
    onChange: x => { vals.kcal = x; if (onLive) onLive({ ...vals }); } });
  const cap = document.createElement('p'); cap.className = 'rl-cap'; cap.textContent = 'Calories';
  body.append(cap, kc);
  ROWS.forEach(r => body.append(sliderCard(...r)));
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
$('#nuDone').onclick = () => { const d = onDone, v = { ...vals }; onDone = null; dlg.close(); if (d) d(v); };
dlg.addEventListener('close', () => { onLive = null; });
window.openNutrition = openNutrition;
})();
