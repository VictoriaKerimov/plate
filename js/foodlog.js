/* ---------- Food log: four meal dropdowns (Data tab and calendar days) ---------- */
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const OPEN_KEY = 'plate.mealOpen';
function mealOpenState(){
  const s = store.get(OPEN_KEY, null);
  if (s && typeof s === 'object') return s;
  return Object.fromEntries(MEALS.map(m => [m, m === mealForFoods([])]));   // default: only the meal for now
}
/* box: element to fill. entries: that day's foods. k: day key, used for editing and deleting. */
/* Which dropdown a food goes in, without changing the stored value (e.g. "dessert" shows under Snack). */
const mealOf = e => MEALS.find(m => m.toLowerCase() === String(e.meal || '').toLowerCase()) || 'Snack';
function renderMealLog(box, entries, k){
  const open = mealOpenState();
  box.innerHTML = '';
  MEALS.forEach(meal => {
    const items = entries.filter(e => mealOf(e) === meal), cal = items.reduce((a, e) => a + num(e.kcal), 0);
    const wrap = document.createElement('div'); wrap.className = 'meal' + (open[meal] ? ' open' : '');
    const head = document.createElement('button'); head.type = 'button'; head.className = 'meal-h'; head.setAttribute('aria-expanded', !!open[meal]);
    const id = 'ml-' + Math.random().toString(36).slice(2, 8); head.setAttribute('aria-controls', id);
    const nm = document.createElement('span'); nm.className = 'meal-n'; nm.textContent = meal;
    if (meal === 'Snack'){ const h = document.createElement('small'); h.textContent = ' & dessert'; nm.append(h); }
    const meta = document.createElement('span'); meta.className = 'meal-m'; meta.textContent = items.length ? `${items.length} ${items.length === 1 ? 'item' : 'items'} · ${Math.round(cal).toLocaleString()} kcal` : '';
    const chev = document.createElement('i'); chev.className = 'chev'; chev.setAttribute('aria-hidden', 'true');
    head.append(nm, meta, chev);
    const body = document.createElement('div'); body.className = 'meal-b'; body.id = id; body.hidden = !open[meal];
    if (!items.length){ const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'Nothing logged'; body.append(p); }
    items.forEach(e => body.append(entryRow(e, k)));
    head.onclick = () => {
      const s = mealOpenState(); s[meal] = !s[meal]; store.set(OPEN_KEY, s);
      document.querySelectorAll('.meal').forEach(w => {                    // keep Data and calendar in step
        if (w.dataset.meal !== meal) return;
        w.classList.toggle('open', s[meal]); w.querySelector('.meal-h').setAttribute('aria-expanded', s[meal]); w.querySelector('.meal-b').hidden = !s[meal];
      });
    };
    wrap.dataset.meal = meal; wrap.append(head, body); box.append(wrap);
  });
}
/* A logged food: the name (two lines at most), a grey amount line, "P 0 g · C 2 g · F 0 g", and "Location: ..." only
   when the food has a dining hall. Tapping it opens the Item sheet in its logged-food form (openEdit in js/meal.js). */
const amountText = e => {
  if (e.ing && e.ing.length > 1) return `${e.ing.length} ingredients`;
  const q = e.portion > 0 ? e.portion : 1, b = e.base;
  if (!b) return `${Portion.amountText(q)} ${q <= 1 ? 'serving' : 'servings'}`;
  const n = q * (num(b.qty) || 1), u = String(b.unit || 'serving');
  return `${Portion.amountText(n, u)} ${n <= 1 || /s$|^(oz|g|ml|tbsp|tsp|fl oz)$/i.test(u) ? u : u + 's'}`;
};
function entryRow(e, k){
  const row = document.createElement('div'); row.className = 'entry tap flog';
  const info = document.createElement('div'); info.className = 'flog-i';
  const s = document.createElement('strong'); s.className = 'flog-n'; s.textContent = e.name;
  const a = document.createElement('small'); a.textContent = amountText(e) + (e.est ? ' · estimated' : '');
  const m = document.createElement('small'); m.textContent = `P ${Math.round(num(e.p))} g · C ${Math.round(num(e.c))} g · F ${Math.round(num(e.f))} g`;
  info.append(s, a, m);
  if (e.hall && e.hall !== 'none' && hallName(e.hall)){ const l = document.createElement('small'); l.textContent = 'Location: ' + hallName(e.hall) + (e.check === 'not checked' ? ' · not checked' : ''); info.append(l); }
  const kc = document.createElement('span'); kc.className = 'kc'; kc.textContent = Math.round(num(e.kcal));
  const chev = document.createElement('span'); chev.className = 'flog-c'; chev.setAttribute('aria-hidden', 'true'); chev.innerHTML = ico('back');
  row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', `Edit ${e.name}, ${Math.round(num(e.kcal))} kcal`);
  row.onkeydown = ev => { if (ev.key === 'Enter') openEdit(e.id, null, null, k); };
  row.onclick = () => openEdit(e.id, null, null, k);
  row.append(FoodPics.node(e, 'mi-sm'), info, kc, chev); return row;
}

/* Home's "Today's food" card: the meals eaten so far, one short line per food. Tapping a food edits it. */
function renderHomeFood(box, entries, k){
  box.innerHTML = '';
  if (!entries.length){ box.append(h('p', { class: 'hf-none', text: 'Nothing logged yet. Tap + above to add your first food.' })); return; }
  MEALS.forEach(meal => {
    const items = entries.filter(e => mealOf(e) === meal); if (!items.length) return;
    const total = Math.round(items.reduce((a, e) => a + num(e.kcal), 0));
    box.append(h('div', { class: 'hf-meal' }, h('span', { text: meal }), h('b', { text: `${total.toLocaleString()} kcal` })));
    items.forEach(e => {
      const kcal = Math.round(num(e.kcal));
      const row = h('button', { type: 'button', class: 'hf-row', 'aria-label': `Edit ${e.name}, ${kcal} kcal` },
        FoodPics.node(e, 'mi-sm'), h('span', { class: 'hf-n', text: e.name }), h('span', { class: 'hf-k', text: String(kcal) }));
      row.onclick = () => openEdit(e.id, null, null, k);
      box.append(row);
    });
  });
}

/* One-tap meal picker in the log sheet. The hidden #meal input keeps the value the rest of the code reads. */
function setMeal(m){
  if (!MEALS.includes(m)) m = mealFor(new Date());
  $('#meal').value = m;
  document.querySelectorAll('#mealSeg input').forEach(r => r.checked = r.value === m);
}
document.querySelectorAll('#mealSeg input').forEach(r => r.onchange = () => { if (r.checked) $('#meal').value = r.value; });
