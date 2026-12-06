/* ---------- Phase 2: Build-your-own stations ----------
   Each hall has stations (salad bar, yogurt bowl, ...). A station opens an ingredient checklist with
   editable amounts and live totals. Starting numbers are typical values per unit (estimates);
   the person can add, rename and edit stations and ingredients (saved on the device, plate.stations).
   Foods from the menu feed's matching station are offered under "More from today's menu". */
(function(){
/* name, unit, default amount, then kcal, protein, carbs, fat for ONE unit */
const I = (name, unit, qty, kcal, p, c, f) => ({ name, unit, qty, kcal, p, c, f });
const SALAD = [
  I('Romaine', 'oz', 2, 5, .3, 1, .1), I('Spinach', 'oz', 1, 7, .8, 1.1, .1), I('Cherry tomatoes', 'oz', 1, 5, .2, 1.1, .1),
  I('Cucumber', 'oz', 1, 4, .2, .9, 0), I('Carrots', 'oz', 1, 12, .3, 2.8, .1), I('Bell pepper', 'oz', 1, 6, .3, 1.3, .1),
  I('Red onion', 'oz', .5, 11, .3, 2.6, 0), I('Corn', 'oz', 1, 24, .9, 5.3, .4), I('Black beans', 'oz', 1, 37, 2.5, 6.7, .1),
  I('Chickpeas', 'oz', 1, 46, 2.5, 7.7, .7), I('Hard-boiled egg', 'each', 1, 78, 6.3, .6, 5.3), I('Grilled chicken', 'oz', 3, 47, 8.8, 0, 1),
  I('Tofu', 'oz', 2, 22, 2.4, .5, 1.3), I('Shredded cheese', 'oz', .5, 113, 7, .4, 9.3), I('Feta', 'oz', .5, 75, 4, 1.2, 6),
  I('Croutons', 'oz', .5, 120, 3.4, 20, 2.9), I('Sunflower seeds', 'tbsp', 1, 51, 1.8, 1.7, 4.5),
  I('Ranch dressing', 'tbsp', 2, 65, .1, .9, 6.7), I('Balsamic vinaigrette', 'tbsp', 2, 45, 0, 3, 3.5), I('Caesar dressing', 'tbsp', 2, 78, .3, .5, 8.5),
  I('Olive oil', 'tbsp', 1, 119, 0, 0, 13.5)];
const YOGURT = [
  I('Vanilla Greek yogurt', 'oz', 6, 25, 2.5, 3, .4), I('Plain yogurt', 'oz', 6, 17, 1, 2, .5), I('Granola', 'oz', 1, 130, 3, 18, 5.5),
  I('Strawberries', 'oz', 1, 9, .2, 2.2, .1), I('Blueberries', 'oz', 1, 16, .2, 4.1, .1), I('Banana', 'oz', 2, 25, .3, 6.5, .1),
  I('Honey', 'tbsp', 1, 64, .1, 17, 0), I('Peanut butter', 'tbsp', 1, 94, 4, 3, 8), I('Chocolate chips', 'tbsp', 1, 70, 1, 9, 4),
  I('Chia seeds', 'tbsp', 1, 58, 2, 5, 3.7), I('Coconut flakes', 'tbsp', 1, 35, .3, 1.5, 3.3)];
const STIR = [
  I('White rice', 'cup', 1, 205, 4.3, 45, .4), I('Brown rice', 'cup', 1, 218, 4.5, 46, 1.6), I('Lo mein noodles', 'cup', 1, 220, 8, 40, 3),
  I('Chicken', 'oz', 3, 47, 8.8, 0, 1), I('Beef', 'oz', 3, 60, 7.5, 0, 3.3), I('Shrimp', 'oz', 3, 28, 6.8, 0, .3), I('Tofu', 'oz', 3, 22, 2.4, .5, 1.3),
  I('Broccoli', 'oz', 2, 10, .8, 2, .1), I('Mixed vegetables', 'oz', 2, 12, .6, 2.5, .1), I('Mushrooms', 'oz', 1, 6, .9, .9, .1), I('Bean sprouts', 'oz', 1, 9, .9, 1.7, .1),
  I('Teriyaki sauce', 'tbsp', 2, 16, 1, 2.8, 0), I('Soy sauce', 'tbsp', 1, 9, 1.3, .8, 0), I('Sweet chili sauce', 'tbsp', 1, 40, 0, 10, 0), I('Cooking oil', 'tsp', 2, 40, 0, 0, 4.5)];
const MEX = [
  I('Flour tortilla', 'each', 1, 146, 3.9, 24.6, 3.6), I('Corn tortilla', 'each', 2, 52, 1.4, 10.7, .7), I('Cilantro lime rice', 'cup', .5, 210, 4, 44, 2.5),
  I('Black beans', 'cup', .5, 227, 15, 41, .9), I('Pinto beans', 'cup', .5, 245, 15, 45, 1.1), I('Chicken', 'oz', 3, 47, 8.8, 0, 1), I('Ground beef', 'oz', 3, 70, 6, .5, 5),
  I('Peppers and onions', 'oz', 2, 9, .3, 2, 0), I('Shredded cheese', 'oz', .5, 113, 7, .4, 9.3), I('Lettuce', 'oz', 1, 5, .3, 1, .1),
  I('Salsa', 'tbsp', 2, 4, .2, 1, 0), I('Sour cream', 'tbsp', 1, 24, .3, .6, 2.3), I('Guacamole', 'tbsp', 2, 25, .3, 1.3, 2.2), I('Hot sauce', 'tsp', 1, 1, 0, .1, 0)];
const S = (id, name, ing, feed) => ({ id, name, ing, feed: feed || [] });
const DEF = {
  'the-y': [S('salad', 'Salad bar', SALAD, ['Salad Bar']), S('yogurt', 'Yogurt bowl', YOGURT), S('stirfry', 'Stir fry', STIR, ['Woks']), S('mexican', 'Mexican', MEX)],
  'south-campus': [S('salad', 'Salad bar', SALAD, ['Salad Bar']), S('yogurt', 'Yogurt bowl', YOGURT)],
  '251-north': [S('salad', 'Salad bar', SALAD, ['Harvest Greens']), S('yogurt', 'Yogurt bowl', YOGURT)]
};
const clone = x => JSON.parse(JSON.stringify(x));
const saved = () => store.get('plate.stations', {});
const stationsOf = h => saved()[h] || clone(DEF[h] || []);
function saveStations(h, list){ const all = saved(); all[h] = list; store.set('plate.stations', all); }
const r1 = x => Math.round(x * 10) / 10;
/* "Chopped Romaine" and "romaine" are the same ingredient: drop prep words and plurals. */
const PREP = /\b(chopped|diced|sliced|shredded|fresh|grated|plain|crumbled|steamed|roasted|cooked|raw)\b/g;
const norm = n => String(n || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(PREP, ' ').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean).map(w => w.length > 3 ? w.replace(/(es|s)$/, '') : w).join(' ');
/* Station ingredients stay inside their station: true for a menu item that belongs to one of this hall's
   stations, by the feed's station name or by matching an ingredient name. Anything unclassified stays in the menu. */
window.inStation = h => {
  const st = stationsOf(h), feeds = new Set(st.flatMap(s => s.feed || [])), names = new Set(st.flatMap(s => s.ing.map(i => norm(i.name))));
  return i => feeds.has(i.station) || names.has(norm(i.name));
};

/* Station ingredients as foods (one usual unit each), for the recipe and Add ingredient pickers. */
window.stationFoods = h => stationsOf(h).flatMap(st => st.ing.map(i => ({ name: i.name, serving: `1 ${i.unit}`, cal: i.kcal, p: i.p, c: i.c, f: i.f, fiber: 0, sugar: 0, sodium: 0, station: st.name })));

/* ---- the "Build your own" section on a hall page ---- */
window.stationsSection = (h, q) => {
  const list = stationsOf(h).filter(s => !q || s.name.toLowerCase().includes(q));
  if (q && !list.length && !'my recipes'.includes(q)) return null;
  const { el } = dhApi;
  const wrap = el('section', 'st-sec');
  wrap.append(el('h3', 'st-h', 'Build your own'));
  const grid = el('div', 'st-grid');
  /* My recipes sits first in Build your own, in every hall. */
  if (!q || 'my recipes'.includes(q)){
    const n = window.recipeCount ? recipeCount(h) : 0, rb = el('button', 'st-chip st-rec'); rb.type = 'button';
    rb.append(el('strong', '', 'My recipes'), el('small', '', n ? `${n} recipe${n === 1 ? '' : 's'}` : 'Build your own'));
    rb.onclick = () => window.openRecipes && openRecipes();
    grid.append(rb);
  }
  list.forEach(s => {
    const b = el('button', 'st-chip'); b.type = 'button';
    b.append(el('strong', '', s.name), el('small', '', `${s.ing.length} ingredient${s.ing.length === 1 ? '' : 's'}`));
    b.onclick = () => openStation(h, s.id, false);
    grid.append(b);
  });
  if (!q){
    const add = el('button', 'st-chip st-add'); add.type = 'button'; add.append(el('strong', '', '+ Add station'));
    add.onclick = () => openStation(h, null, true, { id: 's' + Date.now(), name: 'New station', ing: [], feed: [] });   // saved on Done
    grid.append(add);
  }
  wrap.append(grid);
  return wrap;
};

/* ---- the station sheet: checklist (use) or editor (edit) ---- */
const dlg = $('#stDlg');
let cur = null;   // { h, id, st, rows: [{ ...ingredient, on, amt }], extras: [...], edit }
async function openStation(h, id, edit, fresh){
  const st = fresh || stationsOf(h).find(s => s.id === id); if (!st) return;
  id = st.id;
  cur = { h, id, st: clone(st), edit, rows: st.ing.map(i => ({ ...i, on: false, amt: i.qty })), extras: [] };
  const ml = mealFor(new Date());
  document.querySelectorAll('input[name=stMeal]').forEach(r => r.checked = r.value === ml);
  draw(); dlg.showModal();
  /* foods the menu feed lists under this station today */
  if ((st.feed || []).length){
    const m = await loadMenu(h); if (!m || !cur || cur.id !== id) return;
    const have = new Set(cur.rows.map(r => norm(r.name))), seen = new Set();
    Object.values(m.meals || {}).forEach(l => l.forEach(i => {
      const k = norm(i.name);
      if (!st.feed.includes(i.station) || have.has(k) || seen.has(k) || /\bBAR\b/i.test(i.serving || '')) return; seen.add(k);
      const b = parseServing(i.serving), q = b && !b.unit.startsWith('×') ? b.qty : 1, u = b && !b.unit.startsWith('×') ? b.unit : (i.serving || 'serving');
      cur.extras.push({ name: i.name, unit: u, qty: q, kcal: num(i.cal) / q, p: num(i.p) / q, c: num(i.c) / q, f: num(i.f) / q, on: false, amt: q, feed: true });
    }));
    cur.extras.sort((a, b) => a.name.localeCompare(b.name));
    if (!cur.edit) draw();
  }
}
const picked = () => cur.rows.concat(cur.extras).filter(r => r.on && num(r.amt) > 0);
function totals(){
  return picked().reduce((t, r) => { const a = num(r.amt); t.kcal += r.kcal * a; t.p += r.p * a; t.c += r.c * a; t.f += r.f * a; return t; }, { kcal: 0, p: 0, c: 0, f: 0 });
}
function drawTotals(){
  const t = totals();
  $('#stToRecipe').hidden = !picked().length;   // Save as recipe once the person has built something
  $('#stKcal').innerHTML = `${Math.round(t.kcal).toLocaleString()}<small> kcal</small>`;
  $('#stMac').textContent = `Protein ${Math.round(t.p)}g · Carbs ${Math.round(t.c)}g · Fat ${Math.round(t.f)}g`;
  $('#stLog').disabled = !picked().length;
}
function useRow(r){
  const { el } = dhApi;
  const row = el('div', 'st-row' + (r.on ? ' on' : ''));
  const lb = el('label', 'st-check'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = r.on;
  const kc = el('span', 'st-kc');
  const setKc = () => { kc.textContent = r.on ? `${Math.round(r.kcal * num(r.amt))}` : `${Math.round(r.kcal * r.qty)}`; };
  cb.onchange = () => { r.on = cb.checked; row.classList.toggle('on', r.on); setKc(); drawTotals(); };
  lb.append(cb, el('i'), el('span', 'st-nm', r.name));
  const amt = document.createElement('input'); amt.type = 'number'; amt.inputMode = 'decimal'; amt.min = '0'; amt.step = '0.5'; amt.value = r1(r.amt); amt.className = 'st-amt';
  amt.setAttribute('aria-label', `Amount of ${r.name} in ${r.unit}`);
  amt.oninput = () => { r.amt = num(amt.value); if (!r.on && r.amt > 0){ r.on = true; cb.checked = true; row.classList.add('on'); } setKc(); drawTotals(); };
  setKc();
  row.append(lb, amt, el('span', 'st-u', r.unit), kc);
  return row;
}
function editRow(r, i){
  const { el } = dhApi;
  const row = el('div', 'st-erow');
  const inp = (val, cls, label, type) => { const x = document.createElement('input'); x.type = type || 'number'; if (!type) { x.inputMode = 'decimal'; x.min = '0'; } x.value = val; x.className = cls; x.placeholder = label; x.setAttribute('aria-label', label); return x; };
  const nm = inp(r.name, 'st-en', 'Ingredient name', 'text'), un = inp(r.unit, 'st-eu', 'Unit, like oz or tbsp', 'text');
  const fields = [['kcal', 'kcal'], ['p', 'Protein g'], ['c', 'Carbs g'], ['f', 'Fat g'], ['qty', 'Usual amount']].map(([k, l]) => { const x = inp(r1(r[k]), 'st-ex', l); x.oninput = () => { r[k] = num(x.value); }; return wrapL(l, x); });
  nm.oninput = () => { r.name = nm.value; }; un.oninput = () => { r.unit = un.value; };
  const del = el('button', 'st-del', '×'); del.type = 'button'; del.setAttribute('aria-label', `Remove ${r.name || 'ingredient'}`);
  del.onclick = () => { cur.rows.splice(i, 1); draw(); };
  const top = el('div', 'st-etop'); top.append(nm, del);
  const per = el('p', 'st-per', 'Numbers are for 1 unit:');
  const grid = el('div', 'st-egrid'); grid.append(wrapL('Unit', un), ...fields);
  row.append(top, per, grid);
  return row;
}
function draw(){
  const box = $('#stList'); box.innerHTML = '';
  const { el } = dhApi;
  $('#stName').textContent = cur.edit ? 'Edit station' : cur.st.name;
  $('#stUse').hidden = cur.edit; $('#stEditBar').hidden = !cur.edit;
  dlg.querySelector('.st-total').hidden = cur.edit;
  if (cur.edit){
    $('#stRename').value = cur.st.name;
    $('#stReset').hidden = !(DEF[cur.h] || []).some(s => s.id === cur.id);
    cur.rows.forEach((r, i) => box.append(editRow(r, i)));
    if (!cur.rows.length) box.append(el('p', 'dh-empty', 'No ingredients yet. Add one below.'));
    return;
  }
  box.append(el('p', 'hint st-tip', 'Tick what you added and change the amounts. Numbers are estimates.'));
  const card = el('div', 'dh-card'); cur.rows.forEach(r => card.append(useRow(r))); box.append(card);
  if (cur.extras.length){
    const det = el('details', 'dh-meal st-more'), sum = el('summary');
    sum.append(el('span', '', 'More from today’s menu'), el('small', '', String(cur.extras.length)));
    const c2 = el('div', 'dh-card'); cur.extras.forEach(r => c2.append(useRow(r)));
    det.append(sum, c2); box.append(det);
  }
  drawTotals();
}
$('#stEdit').onclick = () => { cur.edit = true; cur.rows.forEach(r => { r.on = false; }); draw(); };
$('#stAddIng').onclick = () => { cur.rows.push({ name: '', unit: 'oz', qty: 1, kcal: 0, p: 0, c: 0, f: 0, on: false, amt: 1 }); draw(); const n = $('#stList').querySelectorAll('.st-en'); if (n.length) n[n.length - 1].focus(); };
$('#stSave').onclick = () => {
  const all = stationsOf(cur.h), i = all.findIndex(s => s.id === cur.id);
  const st = { ...cur.st, name: $('#stRename').value.trim().slice(0, 40) || cur.st.name,
    ing: cur.rows.filter(r => r.name.trim()).map(r => ({ name: r.name.trim().slice(0, 60), unit: (r.unit || '').trim().slice(0, 20) || 'serving', qty: num(r.qty) || 1, kcal: num(r.kcal), p: num(r.p), c: num(r.c), f: num(r.f) })) };
  if (i >= 0) all[i] = st; else all.push(st);
  saveStations(cur.h, all);
  cur.st = clone(st); cur.rows = st.ing.map(x => ({ ...x, on: false, amt: x.qty })); cur.edit = false; draw(); dhApi.redraw();
};
$('#stReset').onclick = () => {
  const d = (DEF[cur.h] || []).find(s => s.id === cur.id); if (!d) return;
  cur.st = clone(d); cur.rows = d.ing.map(x => ({ ...x, on: false, amt: x.qty })); $('#stRename').value = d.name; draw();
};
$('#stDelete').onclick = () => {
  saveStations(cur.h, stationsOf(cur.h).filter(s => s.id !== cur.id));
  dlg.close(); dhApi.toast('Station deleted'); dhApi.redraw();
};
/* Save as recipe: the ticked rows become a recipe's parts (amounts in the ingredient's own unit). */
$('#stToRecipe').onclick = () => {
  const parts = picked().map(r => ({ name: r.name, serving: `1 ${r.unit}`, key: 'st|' + r.name, amt: num(r.amt), on: true, per: { cal: r.kcal, p: r.p, c: r.c, f: r.f, fiber: 0, sugar: 0, sodium: 0 } }));
  dlg.close(); if (window.openRecipeBuilder) openRecipeBuilder(parts, cur.st.name);
};
$('#stLog').onclick = () => {
  const rows = picked(); if (!rows.length) return;
  const ing = rows.map(r => { const a = num(r.amt); return { name: r.name, qty: r1(a), unit: r.unit, kcal: r.kcal * a, p: r.p * a, c: r.c * a, f: r.f * a, fiber: 0, sugar: 0, sodium: 0 }; });
  const meal = (document.querySelector('input[name=stMeal]:checked') || {}).value || mealFor(new Date());
  const t = ingTotals(ing);
  const e = { id: Date.now(), name: cur.st.name, ...t, kcal: Math.round(t.kcal), meal, hall: cur.h, src: 'station' };
  if (ing.length > 1) e.ing = ing; else { e.simple = true; e.name = `${cur.st.name}: ${ing[0].name}`; }
  dlg.close(); dhApi.logOne(e);
};
})();
