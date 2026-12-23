/* ---------- Phase 2: Build-your-own stations ----------
   Each hall has stations (Salad bar, Yogurt and fruit, Stir fry, Mexican). A station's checklist is filled only from
   that hall's menu feed for the chosen meal, with a Sides group of every side; nothing is made up. Tap an ingredient
   to set its amount with the ruler. People can add, rename and edit stations and add their own items (plate.stations). */
(function(){
/* Built-in stations carry no ingredient list: they are filled from the hall's menu feed for the chosen meal
   (spec 8, "Stations are built from today's real menu"). st.ing holds only items the person added themselves. */
const S = (id, name, kind) => ({ id, name, kind, ing: [] });
const SALAD_FEED = { 'the-y': 'Salad Bar', 'south-campus': 'Salad Bar', '251-north': 'Harvest Greens' };
const DEF = {
  'the-y': [S('salad', 'Salad bar', 'salad'), S('yogurt', 'Yogurt and fruit', 'yogurt'), S('stirfry', 'Stir fry', 'woks'), S('mexican', 'Mexican', 'mexican')],
  'south-campus': [S('salad', 'Salad bar', 'salad'), S('yogurt', 'Yogurt and fruit', 'yogurt')],
  '251-north': [S('salad', 'Salad bar', 'salad'), S('yogurt', 'Yogurt and fruit', 'yogurt')]
};
const clone = x => JSON.parse(JSON.stringify(x));
/* One-time move from the old made-up lists: the built-in stations drop their invented ingredients. */
(function migrate(){
  if (store.get('plate.stationsV', 0) >= 2) return;
  const all = store.get('plate.stations', null);
  if (all) Object.keys(all).forEach(h => {
    all[h] = (all[h] || []).map(st => { const d = (DEF[h] || []).find(x => x.id === st.id); return d ? { ...clone(d), name: st.name === 'Yogurt bowl' ? d.name : st.name } : st; });
  });
  if (all) store.set('plate.stations', all);
  store.set('plate.stationsV', 2);
})();
const saved = () => store.get('plate.stations', {});
const stationsOf = h => saved()[h] || clone(DEF[h] || []);
function saveStations(h, list){ const all = saved(); all[h] = list; store.set('plate.stations', all); }
const r1 = x => Math.round(x * 10) / 10;
/* "Chopped Romaine" and "romaine" are the same ingredient: drop prep words and plurals. */
const PREP = /\b(chopped|diced|sliced|shredded|fresh|grated|plain|crumbled|steamed|roasted|cooked|raw)\b/g;
const norm = n => String(n || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(PREP, ' ').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean).map(w => w.length > 3 ? w.replace(/(es|s)$/, '') : w).join(' ');

/* ---- sorting the menu feed into stations, by station name and item name ---- */
const SIDE = /(sides|extras)\s*$/i;
const BREAKFASTY = /breakfast|sides|extras/i;
const YOGURT_RX = /\b(yogh?urts?|granola|cereals?|muesli|honey|almonds?|walnuts?|pecans?|peanuts?|cashews?|nuts|seeds?|chia|flax|raisins?|craisins?|cran ?raisins?|coconut|berr(y|ies)|blueberr(y|ies)|strawberr(y|ies)|raspberr(y|ies)|blackberr(y|ies)|bananas?|apples?|oranges?|grapes?|pineapples?|melons?|cantaloupe|honeydew|watermelon|peach(es)?|pears?|mangos?|mangoes|kiwis?|fruits?|mandarins?|cherr(y|ies)|apricots?|dates|prunes|clementines?)\b/i;
const NOT_YOGURT = /\b(filling|pie|crisp|cake|cobbler|juice|smoothie|lassi|bread|muffins?|pancakes?|waffles?|toast|bagels?|chips?|cookies?|roasted|fried|glazed|sriracha|chicken|pork|beef|turkey|salad|slaw|potato(es)?|sprouts|rice|beans?|soup|sauce|dressing|vinaigrette|vinegar|salsa|chutney|bbq|wings?|tofu|crusted|tomato(es)?|cucumbers?|marinated|pickled|onions?|peppers?)\b/i;
const MEX_RX = /\b(guacamole|pico de gallo|salsas?|queso|sour cream|shredded (cheddar|cheese|jack|monterey|mexican)|jack che+d+ar|cheddar jack|shredded lettuce|diced tomato(es)?|tomatoes,? diced|jalape[nñ]os?|cilantro|tortillas?|tortilla chips?|black beans|pinto beans|refried beans|mexican rice|cilantro rice|cilantro lime rice|spanish rice)\b|^(diced |chopped |sliced |pickled )?(red |white )?onions?$/i;
const isYogurt = i => YOGURT_RX.test(i.name) && !NOT_YOGURT.test(i.name);
/* which built-in kind an item belongs to at this hall (or ''), and whether it is a side */
function kindOf(h, i){
  const st = String(i.station || '');
  if (st === SALAD_FEED[h]) return isYogurt(i) ? 'yogurt' : 'salad';
  if (BREAKFASTY.test(st) && isYogurt(i)) return 'yogurt';
  if (h === 'the-y' && st === 'Woks') return 'woks';
  return '';
}
const isSide = i => SIDE.test(String(i.station || ''));
const isMex = (h, i) => h === 'the-y' && isSide(i) && MEX_RX.test(i.name.trim());
const menuMeal = ml => ml === 'Breakfast' || ml === 'Lunch' || ml === 'Dinner' ? ml : (m => m === 'Snack' ? 'Dinner' : m)(mealFor(new Date()));
const NUTR = ['cal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'];
const partOf = i => ({ name: i.name, serving: i.serving || '1 serving', key: `${i.name}|${i.serving || ''}`, amt: 1, on: false, per: Object.fromEntries(NUTR.map(k => [k, num(i[k])])) });
/* The menu items of one station for one meal: { main: [...], sides: [...] }, each item once. */
function fill(h, st, items){
  const seen = new Set(), uniq = items.filter(i => { const k = `${i.name}|${i.serving}`; if (seen.has(k) || /\bBAR\b/i.test(i.serving || '')) return false; seen.add(k); return true; });
  let main = [];
  if (st.kind === 'mexican') main = uniq.filter(i => isMex(h, i));
  else if (st.kind) main = uniq.filter(i => kindOf(h, i) === st.kind);
  else if ((st.feed || []).length) main = uniq.filter(i => st.feed.includes(i.station));
  const inMain = new Set(main);
  const sides = uniq.filter(i => isSide(i) && !inMain.has(i));
  const byName = (a, b) => a.name.localeCompare(b.name);
  return { main: main.sort(byName), sides: sides.sort(byName) };
}
/* Station items and sides stay inside the stations: hidden from the hall's general list and main search. */
window.inStation = h => {
  const st = stationsOf(h), feeds = new Set(st.flatMap(s => s.feed || [])), names = new Set(st.filter(s => !s.kind).flatMap(s => (s.ing || []).map(i => norm(i.name))));
  return i => isSide(i) || !!kindOf(h, i) || feeds.has(i.station) || names.has(norm(i.name));
};
/* How many menu items a station has for a meal (for its row on the hall page). */
const countFor = (h, st, menu, ml) => menu ? fill(h, st, ((menu.meals || {})[menuMeal(ml)] || [])).main.length + (st.kind ? 0 : (st.ing || []).length) : (st.ing || []).length;

/* ---- the "Build your own" section on a hall page ---- */
window.stationsSection = (h, q) => {
  const list = stationsOf(h).filter(s => !q || s.name.toLowerCase().includes(q));
  if (q && !list.length && !'my recipes'.includes(q)) return null;
  const { el } = dhApi, menu = dhApi.menu ? dhApi.menu() : null;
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
    const n = countFor(h, s, menu, null);
    b.append(el('strong', '', s.name), el('small', '', n ? `${n} item${n === 1 ? '' : 's'}` : 'Not on today’s menu'));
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
let cur = null;   // { h, id, st, edit, rows (own items, per unit, for the editor), main, own, added, sides, name, typed }
const ownPart = i => ({ name: i.name, serving: `1 ${i.unit || 'serving'}`, key: 'own|' + i.name, amt: num(i.qty) || 1, on: false, per: { cal: num(i.kcal), p: num(i.p), c: num(i.c), f: num(i.f), fiber: 0, sugar: 0, sodium: 0 } });
/* the menu to fill from: a tapped meal chip, otherwise the one being served now */
const chosenMeal = () => chipPicked.stMeal || mealFor(new Date());
async function refill(){
  const id = cur.id, m = await loadMenu(cur.h);
  if (!cur || cur.id !== id) return;
  const items = ((m && m.meals) || {})[menuMeal(chosenMeal())] || [];
  const was = new Map([...cur.main, ...cur.sides].map(p => [p.key, p]));
  const keep = i => { const p = partOf(i), o = was.get(p.key); return o ? o : p; };   // ticks and amounts survive a meal switch
  const f = fill(cur.h, cur.st, items);
  cur.main = f.main.map(keep); cur.sides = f.sides.map(keep); cur.loaded = true;
  if (!cur.edit) draw();
}
async function openStation(h, id, edit, fresh){
  const st = fresh || stationsOf(h).find(s => s.id === id); if (!st) return;
  id = st.id;
  cur = { h, id, st: clone(st), edit, rows: (st.ing || []).map(i => ({ ...i })), main: [], sides: [], added: [], own: (st.ing || []).map(ownPart), name: '', typed: false, loaded: false };
  resetChips('stMeal');
  draw(); dlg.showModal();
  refill();
}
document.querySelectorAll('input[name=stMeal]').forEach(r => r.addEventListener('change', () => { if (cur && !cur.edit) refill(); }));
const allParts = () => cur.main.concat(cur.own, cur.added, cur.sides);
const picked = () => allParts().filter(r => r.on && num(r.amt) > 0);
const autoName = () => ingName(picked().map(r => r.name)) || cur.st.name;
function totals(){
  return picked().reduce((t, r) => { const a = num(r.amt); NUTR.forEach(k => { t[k] += num(r.per[k]) * a; }); return t; }, Object.fromEntries(NUTR.map(k => [k, 0])));
}
/* what the ticked items would be logged as, for the meal suggestion */
const suggested = () => mealForFoods(picked().map(r => ({ name: r.name, kcal: num(r.per.cal) * num(r.amt), hall: cur.h })));
function drawTotals(){
  const t = totals();
  $('#stToRecipe').hidden = !picked().length;   // Save as recipe once the person has built something
  $('#stKcal').innerHTML = `${Math.round(t.cal).toLocaleString()}<small> kcal</small>`;
  $('#stMac').textContent = `Protein ${Math.round(t.p)}g · Carbs ${Math.round(t.c)}g · Fat ${Math.round(t.f)}g`;
  $('#stLog').disabled = !picked().length;
  suggestChip('stMeal', suggested());
  const ni = $('#stNameIn'); if (ni && !cur.typed){ ni.value = picked().length ? autoName() : ''; }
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
    if (cur.st.kind) box.append(el('p', 'hint st-tip', 'Today’s menu fills this station. Items you add here show up too.'));
    cur.rows.forEach((r, i) => box.append(editRow(r, i)));
    if (!cur.rows.length && !cur.st.kind) box.append(el('p', 'dh-empty', 'No ingredients yet. Add one below.'));
    return;
  }
  /* the food's name: made from the ticked ingredients until the person types their own */
  const ni = document.createElement('input'); ni.type = 'text'; ni.id = 'stNameIn'; ni.className = 'st-namein'; ni.maxLength = 80;
  ni.placeholder = 'Tick what you took'; ni.setAttribute('aria-label', 'Name'); ni.value = cur.typed ? cur.name : (picked().length ? autoName() : '');
  ni.oninput = () => { cur.typed = !!ni.value.trim(); cur.name = ni.value; };
  box.append(ni);
  const group = (title, parts, removable) => {
    if (!parts.length) return;
    if (title) box.append(el('p', 'st-group', title));
    const card = el('div', 'dh-card');
    parts.forEach(p => card.append(ingRow(p, { onChange: drawTotals, onRemove: removable ? x => { cur.added = cur.added.filter(y => y !== x); draw(); } : null })));
    box.append(card);
  };
  if (cur.st.kind || (cur.st.feed || []).length){
    if (!cur.loaded) box.append(el('p', 'st-none', 'Loading today’s menu…'));
    else if (!cur.main.length) box.append(el('p', 'st-none', 'Not on today’s menu'));
  }
  group('', cur.main);
  group(cur.st.kind ? 'Your items' : '', cur.own);
  group('Added', cur.added, true);
  const add = el('button', 'btn wide st-adding', 'Add ingredient'); add.type = 'button';
  add.onclick = () => openIngPicker({ hall: cur.h, meal: menuMeal(chosenMeal()), onPick: i => { const p = partOf(i); p.on = true; cur.added.push(p); draw(); } });
  box.append(add);
  group('Sides', cur.sides);
  drawTotals();
}
$('#stEdit').onclick = () => { cur.edit = true; draw(); };
$('#stAddIng').onclick = () => { cur.rows.push({ name: '', unit: 'oz', qty: 1, kcal: 0, p: 0, c: 0, f: 0, on: false, amt: 1 }); draw(); const n = $('#stList').querySelectorAll('.st-en'); if (n.length) n[n.length - 1].focus(); };
$('#stSave').onclick = () => {
  const all = stationsOf(cur.h), i = all.findIndex(s => s.id === cur.id);
  const st = { ...cur.st, name: $('#stRename').value.trim().slice(0, 40) || cur.st.name,
    ing: cur.rows.filter(r => r.name.trim()).map(r => ({ name: r.name.trim().slice(0, 60), unit: (r.unit || '').trim().slice(0, 20) || 'serving', qty: num(r.qty) || 1, kcal: num(r.kcal), p: num(r.p), c: num(r.c), f: num(r.f) })) };
  if (i >= 0) all[i] = st; else all.push(st);
  saveStations(cur.h, all);
  cur.st = clone(st); cur.rows = st.ing.map(x => ({ ...x })); cur.own = st.ing.map(ownPart); cur.edit = false; draw(); refill(); dhApi.redraw();
};
$('#stReset').onclick = () => {
  const d = (DEF[cur.h] || []).find(s => s.id === cur.id); if (!d) return;
  cur.st = clone(d); cur.rows = []; $('#stRename').value = d.name; draw();
};
$('#stDelete').onclick = () => {
  saveStations(cur.h, stationsOf(cur.h).filter(s => s.id !== cur.id));
  dlg.close(); dhApi.toast('Station deleted'); dhApi.redraw();
};
/* Save as recipe: the ticked rows become a recipe's parts (amounts in the ingredient's own unit). */
$('#stToRecipe').onclick = () => {
  const parts = picked().map(r => ({ ...clone(r), on: true }));
  dlg.close(); if (window.openRecipeBuilder) openRecipeBuilder(parts, cur.typed && cur.name.trim() ? cur.name.trim() : autoName());
};
$('#stLog').onclick = () => {
  const rows = picked(); if (!rows.length) return;
  const ing = rows.map(r => { const a = num(r.amt), b = parseServing(r.serving), w = b && !b.unit.startsWith('×');
    return { name: r.name, qty: w ? r1(a * b.qty) : r1(a), unit: w ? b.unit : 'serving', kcal: r.per.cal * a, p: r.per.p * a, c: r.per.c * a, f: r.per.f * a, fiber: num(r.per.fiber) * a, sugar: num(r.per.sugar) * a, sodium: num(r.per.sodium) * a }; });
  const meal = suggestChip('stMeal', suggested());
  const t = ingTotals(ing), own = cur.typed && cur.name.trim();
  const e = { id: Date.now(), name: (own || autoName()).slice(0, 80), ...t, kcal: Math.round(t.kcal), meal, hall: cur.h, src: 'station' };
  if (own) e.ownName = true; else e.autoName = true;
  if (ing.length > 1) e.ing = ing; else { e.simple = true; const b = parseServing(rows[0].serving); if (b && !b.unit.startsWith('×')){ e.base = b; e.portion = +num(rows[0].amt).toFixed(2); } }
  dlg.close(); dhApi.logOne(e);
};
})();
