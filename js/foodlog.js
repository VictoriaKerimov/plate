/* ---------- Food log: four meal dropdowns (Data tab and calendar days) ---------- */
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const OPEN_KEY = 'plate.mealOpen';
function mealOpenState(){
  const s = store.get(OPEN_KEY, null);
  if (s && typeof s === 'object') return s;
  return Object.fromEntries(MEALS.map(m => [m, m === mealFor(new Date())]));   // default: only the meal for now
}
/* box: element to fill. entries: that day's foods. k: day key, used for editing and deleting. */
/* Which dropdown a food goes in, without changing the stored value (e.g. "dessert" shows under Snack). */
const mealOf = e => MEALS.find(m => m.toLowerCase() === String(e.meal || '').toLowerCase()) || 'Snack';
function renderMealLog(box, entries, k){
  const open = mealOpenState(), isToday = k === dayKey();
  box.innerHTML = '';
  MEALS.forEach(meal => {
    const items = entries.filter(e => mealOf(e) === meal), cal = items.reduce((a, e) => a + num(e.kcal), 0);
    const wrap = document.createElement('div'); wrap.className = 'meal' + (open[meal] ? ' open' : '');
    const head = document.createElement('button'); head.type = 'button'; head.className = 'meal-h'; head.setAttribute('aria-expanded', !!open[meal]);
    const id = 'ml-' + Math.random().toString(36).slice(2, 8); head.setAttribute('aria-controls', id);
    const nm = document.createElement('span'); nm.className = 'meal-n'; nm.textContent = meal;
    if (meal === 'Snack'){ const h = document.createElement('small'); h.textContent = ' & dessert'; nm.append(h); }
    const meta = document.createElement('span'); meta.className = 'meal-m'; meta.textContent = `${items.length} ${items.length === 1 ? 'item' : 'items'} · ${Math.round(cal).toLocaleString()} cal`;
    const chev = document.createElement('i'); chev.className = 'chev'; chev.setAttribute('aria-hidden', 'true');
    head.append(nm, meta, chev);
    const body = document.createElement('div'); body.className = 'meal-b'; body.id = id; body.hidden = !open[meal];
    if (!items.length){ const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'Nothing logged'; body.append(p); }
    items.forEach(e => body.append(entryRow(e, k, isToday)));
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
function entryRow(e, k, isToday){
  const row = document.createElement('div'); row.className = 'entry tap';
  const info = document.createElement('div');
  const s = document.createElement('strong'); s.textContent = e.name;
  const m = document.createElement('small'); m.textContent = `${e.ing && e.ing.length > 1 ? e.ing.length + ' ingredients · ' : ''}P ${Math.round(e.p)}g · C ${Math.round(e.c)}g · F ${Math.round(e.f)}g${e.est ? ' · estimated' : ''}`;
  info.append(s, m);
  if (asks() || e.hall){ const l = document.createElement('small'); l.textContent = 'Location: ' + locText(e.hall) + (e.check === 'not checked' ? ' · not checked' : ''); info.append(l); }
  const kc = document.createElement('span'); kc.className = 'kc'; kc.textContent = Math.round(e.kcal);
  const del = document.createElement('button'); del.type = 'button'; del.textContent = '×'; del.setAttribute('aria-label', 'Delete ' + e.name);
  del.onclick = ev => { ev.stopPropagation(); const d = days[k]; if (!d) return; d.entries = d.entries.filter(x => x.id !== e.id); saveDays(); render(); if (!isToday && typeof renderCal === 'function') renderCal(); };
  info.tabIndex = 0; info.setAttribute('role', 'button'); info.setAttribute('aria-label', 'Edit ' + e.name);
  info.onkeydown = ev => { if (ev.key === 'Enter') openEdit(e.id, null, null, k); };
  row.onclick = () => openEdit(e.id, null, null, k);
  row.append(info, kc, del); return row;
}

/* One-tap meal picker in the log sheet. The hidden #meal input keeps the value the rest of the code reads. */
function setMeal(m){
  if (!MEALS.includes(m)) m = mealFor(new Date());
  $('#meal').value = m;
  document.querySelectorAll('#mealSeg input').forEach(r => r.checked = r.value === m);
}
document.querySelectorAll('#mealSeg input').forEach(r => r.onchange = () => { if (r.checked) $('#meal').value = r.value; });
