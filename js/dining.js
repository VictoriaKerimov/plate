/* ---------- Phase 2: Dining hall pages ----------
   Hall picker (The Y, South Campus, 251 North) -> hall page (search + that day's menu by meal)
   -> serving and meal type sheet. The star in the header opens Favorites. Numbers come straight
   from the menu feed (menu/<hall>.json); the AI is not involved. */
(function(){
const DH = [['the-y', 'The Y'], ['south-campus', 'South Campus'], ['251-north', '251 North']];
const MEAL3 = ['Breakfast', 'Lunch', 'Dinner'];
const short = id => (DH.find(x => x[0] === id) || [])[1] || hallName(id) || '';
const dlg = $('#dhDlg');
let view = 'halls', hall = null, back = 'halls';

const keyDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const dayText = k => keyDate(k).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
const mkey = m => `${m.name}|${m.serving || ''}`;
const fmtQty = x => +(+x).toFixed(2);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const STAR = on => ico('star', on ? 'on' : 'off');

/* ---- favourites: shares the app's existing list (plate.favs); dining hall foods carry menuKey + hall ---- */
const favOf = (h, m) => favs.find(f => f.hall === h && f.menuKey === mkey(m));
function toggleFav(h, m){
  const f = favOf(h, m);
  if (f) favs = favs.filter(x => x !== f);
  else {
    const b = parseServing(m.serving);
    favs.push({ id: 'f' + Date.now(), name: m.name, menuKey: mkey(m), hall: h, kcal: num(m.cal), p: num(m.p), c: num(m.c), f: num(m.f), fiber: num(m.fiber), sugar: num(m.sugar), sodium: num(m.sodium), health: 0, portion: 1, simple: true, ...(b ? { base: b } : {}), ...(m.mine ? { mine: true, myId: m.id } : {}) });
  }
  saveFavs(); if (typeof renderFavs === 'function') renderFavs();
  return !f;
}

/* ---- menu helpers ---- */
function mealLists(data, h){
  const out = {}, own = window.inStation ? inStation(h) : () => false;   // station ingredients live only in their station
  MEAL3.forEach(ml => {
    const seen = new Set();
    out[ml] = ((data && data.meals && data.meals[ml]) || []).filter(i => {
      const k = mkey(i);
      if (seen.has(k) || /\bBAR\b/i.test(i.serving || '') || own(i)) return false;   // BAR: same skip as AI menu matching
      seen.add(k); return true;
    });
  });
  return out;
}
const openMeal = () => { const m = mealFor(new Date()); return m === 'Snack' ? 'Dinner' : m; };

/* ---- header + views ---- */
function show(v){
  view = v;
  dlg.dataset.view = v;
  const closes = v === 'halls' || (v === 'favs' && back === 'close');   // Favorites opened on its own closes back to its opener
  $('#dhBack').setAttribute('aria-label', closes ? 'Close' : 'Back');
  $('#dhBack').innerHTML = closes ? ico('close') : ico('back');
  $('#dhTitle').textContent = v === 'halls' ? 'Dining hall' : v === 'favs' ? 'Favorites' : short(hall);
  $('#dhStar').hidden = v === 'favs'; $('#dhAdd').hidden = v !== 'hall';   // Add food lives on each hall page only
  $('#dhHalls').hidden = v !== 'halls'; $('#dhHall').hidden = v !== 'hall'; $('#dhFavs').hidden = v !== 'favs';
  dlg.scrollTop = 0;
}
$('#dhBack').onclick = () => { if (view === 'halls' || (view === 'favs' && back === 'close')) dlg.close(); else if (view === 'favs') { show(back); if (back === 'hall') drawHall(); } else show('halls'); };
$('#dhStar').onclick = () => {
  back = view; const ml = mealFor(new Date());
  document.querySelectorAll('input[name=dfMeal]').forEach(r => r.checked = r.value === ml);
  drawFavs(); show('favs');
};

async function drawHalls(){
  const box = $('#dhHallBoxes'); box.innerHTML = '';
  drawPet();
  for (const [id, name] of DH){
    const b = el('button', 'dh-box'); b.type = 'button';
    const t = el('strong', '', name), s = el('small', '', ' ');
    b.append(t, s, el('span', 'dh-chev')); b.querySelector('.dh-chev').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    b.onclick = () => { hall = id; $('#dhSearch').value = ''; show('hall'); drawHall(); };
    box.append(b);
    loadMenu(id).then(d => {
      s.textContent = !d ? 'Menu not available' : d.date === dayKey() ? 'Today’s menu' : `Menu from ${dayText(d.date)}`;
    });
  }
}

/* A small decorative copy of the person's pet saying "Hi!" (no petting). Fixed size so the page never jumps. */
function drawPet(){
  const p = (profile && profile.pet) || {};
  $('#dhPetArt').innerHTML = typeof petSVG === 'function' ? petSVG(p.species, 'happy', p.name ? `${p.name} says hi` : 'Your pet says hi') : '';
}
let menuData = null;
async function drawHall(){
  const h = hall, list = $('#dhList'), note = $('#dhNote');
  list.innerHTML = '<p class="dh-empty">Loading the menu…</p>'; note.hidden = true;
  menuData = await loadMenu(h);
  if (h !== hall) return;
  if (!menuData){ note.hidden = false; note.textContent = 'This hall’s menu isn’t available right now. Check your connection and try again.'; menuData = { meals: {} }; }
  else if (menuData.date !== dayKey()){ note.hidden = false; note.textContent = `Today’s menu isn’t posted yet. This is the menu from ${dayText(menuData.date)}.`; }
  drawList();
}
function drawList(){
  const list = $('#dhList'), q = $('#dhSearch').value.trim().toLowerCase(), lists = mealLists(menuData, hall);
  list.innerHTML = '';
  let any = false;
  /* Build your own stations (js/stations.js) */
  if (window.stationsSection){ const sec = stationsSection(hall, q); if (sec){ list.append(sec); any = true; } }
  /* Foods the person added themselves show in every hall, under their meal and station.
     Older ones saved before meals and stations existed keep their own "Added by you" section. */
  const mineAll = (window.myFoods ? myFoods() : []).filter(i => !q || i.name.toLowerCase().includes(q) || String(i.station || '').toLowerCase().includes(q));
  const mine = mineAll.filter(i => !i.meal);
  if (mine.length){
    any = true;
    const det = el('details', 'dh-meal'); det.open = true;
    const sum = el('summary'); sum.append(el('span', '', 'Added by you'), el('small', '', `${mine.length} item${mine.length === 1 ? '' : 's'}`));
    const card = el('div', 'dh-card'); mine.forEach(i => card.append(foodRow(i)));
    det.append(sum, card); list.append(det);
  }
  MEAL3.forEach(ml => {
    const items = (q ? lists[ml].filter(i => i.name.toLowerCase().includes(q) || String(i.station || '').toLowerCase().includes(q)) : lists[ml]).slice();
    mineAll.filter(i => i.meal === ml).forEach(f => {
      let at = -1; items.forEach((x, j) => { if ((x.station || '') === f.station) at = j; });
      at < 0 ? items.push(f) : items.splice(at + 1, 0, f);
    });
    if (!items.length) return;
    any = true;
    const det = el('details', 'dh-meal'); det.open = !!q || ml === openMeal();
    const sum = el('summary'); sum.append(el('span', '', ml), el('small', '', `${items.length} item${items.length === 1 ? '' : 's'}`));
    det.append(sum);
    const card = el('div', 'dh-card');
    let st = null;
    items.forEach(i => {
      if ((i.station || '') !== st){ st = i.station || ''; if (st) card.append(el('p', 'dh-st', st)); }
      card.append(foodRow(i, ml));
    });
    det.append(card); list.append(det);
  });
  if (!any) list.append(el('p', 'dh-empty', q ? `Nothing matches “${$('#dhSearch').value.trim()}”.` : 'No foods on this menu.'));
}
$('#dhSearch').addEventListener('input', () => { if (menuData) drawList(); });

function starBtn(on, label, onTap){
  const s = el('button', 'dh-star' + (on ? ' on' : '')); s.type = 'button';
  s.innerHTML = STAR(on); s.setAttribute('aria-pressed', String(on)); s.setAttribute('aria-label', label);
  s.onclick = ev => { ev.stopPropagation(); onTap(s); };
  return s;
}
function foodRow(i){
  const row = el('div', 'dh-row'); row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', `Log ${i.name}, ${Math.round(num(i.cal))} calories`);
  const info = el('div', 'dh-info'); info.append(el('strong', '', i.name), el('small', '', [i.serving || '1 serving', i.mine ? (i.est ? 'Added by you, estimated' : 'Added by you') : ''].filter(Boolean).join(' · ')));
  const kc = el('span', 'dh-kc', `${Math.round(num(i.cal))}`); kc.append(el('small', '', ' kcal'));
  const on = !!favOf(hall, i);
  const star = starBtn(on, on ? `Remove ${i.name} from favorites` : `Add ${i.name} to favorites`, s => {
    const now = toggleFav(hall, i);
    s.classList.toggle('on', now); s.innerHTML = STAR(now); s.setAttribute('aria-pressed', String(now));
    s.setAttribute('aria-label', now ? `Remove ${i.name} from favorites` : `Add ${i.name} to favorites`);
  });
  row.append(star, info, kc);
  row.onclick = () => openServing(i, hall);
  row.onkeydown = ev => { if (ev.key === 'Enter') openServing(i, hall); };
  return row;
}

/* ---- serving sheet: every menu dish can be a composed dish (spec section 8) ----
   The sheet lists the dish's parts, each with a checkbox, an amount (in servings of that item) and its calories,
   with the total updating live. The menu feed gives no recipe parts, so a dish starts as one part (itself) and the
   person can untick it, change amounts and add more parts from this hall's other items ("Add ingredient").
   It logs as one food; with more than the plain dish it carries an ingredient list, so the edit sheet opens on it.
   "Save my version" keeps the edits for next time (plate.dishMine, per hall and dish). */
const NUTR = ['cal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'];
const partOf = (m, amt, base) => ({ name: m.name, serving: m.serving || '1 serving', key: mkey(m), amt, on: true, ...(base ? { base: true } : {}), per: Object.fromEntries(NUTR.map(k => [k, num(m[k])])) });
const mineKey = (h, m) => `${h}|${mkey(m)}`;
const dishMine = () => store.get('plate.dishMine', {});
let sv = null;
function openServing(m, h){
  const saved = dishMine()[mineKey(h, m)];
  sv = { mode: 'dish', m, h, b: parseServing(m.serving), parts: saved ? JSON.parse(JSON.stringify(saved)) : [partOf(m, 1, true)], fromSaved: !!saved };
  showMode();
  $('#svName').textContent = m.name;
  $('#svPer').textContent = `1 serving is ${m.serving || '1 serving'} · ${Math.round(num(m.cal))} kcal · ${short(h)}`;
  $('#svMine').hidden = !m.mine;
  $('#svSave').checked = !!saved;
  const ml = mealFor(new Date());
  document.querySelectorAll('input[name=svMeal]').forEach(r => r.checked = r.value === ml);
  drawServing(); $('#svDlg').showModal();
}
const basePart = () => sv.parts.find(x => x.base);
const onParts = () => sv.parts.filter(x => x.on && num(x.amt) > 0);
const plain = () => sv.parts.length === 1 && basePart() && basePart().on;
function svTotals(){ const t = Object.fromEntries(NUTR.map(k => [k, 0])); onParts().forEach(x => NUTR.forEach(k => { t[k] += x.per[k] * num(x.amt); })); return t; }
function drawServing(){
  const bp = basePart(), s = bp ? num(bp.amt) : 0, t = svTotals(), b = sv.b;
  $('#svQty').textContent = `${fmtQty(s)} serving${s === 1 ? '' : 's'}`;
  $('#svAmt').textContent = b ? `${fmtQty(s * b.qty)} ${b.unit}` : '';
  $('#svKcal').innerHTML = `${Math.round(t.cal).toLocaleString()}<small> kcal</small>`;
  $('#svMac').textContent = `Protein ${Math.round(t.p)}g · Carbs ${Math.round(t.c)}g · Fat ${Math.round(t.f)}g`;
  $('#svMinus').disabled = !bp || s <= .25; $('#svPlus').disabled = !bp;
  drawParts();
  const changed = !plain() || s !== 1, dish = sv.mode === 'dish';
  $('#svSaveRow').hidden = !dish || (!changed && !sv.fromSaved);
  $('#svToRecipe').hidden = !dish || !changed;
  $('#svLog').disabled = !onParts().length;
  $('#svRSave').disabled = !onParts().length;
  dlgSv.querySelector('.sv-step').hidden = !bp;
}
const dlgSv = $('#svDlg');
/* Sheet modes: 'dish' (a menu dish), 'recipe' (logging a saved recipe), 'build' (new or editing a recipe). */
function showMode(){
  const md = sv.mode;
  $('#svBuild').hidden = md !== 'build';
  $('#svUse').hidden = md === 'build';
  $('#svRSave').hidden = md !== 'build';
  $('#svRLinks').hidden = md === 'dish' || (md === 'build' && !sv.rid);
  $('#svREdit').hidden = md !== 'recipe'; $('#svRDel').hidden = md !== 'build';
  if (md !== 'dish') $('#svMine').hidden = true;
}
function drawParts(){
  const box = $('#svParts'); box.innerHTML = '';
  sv.parts.forEach((x, i) => {
    const row = el('div', 'st-row' + (x.on ? ' on' : ''));
    const lb = el('label', 'st-check'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = x.on;
    cb.setAttribute('aria-label', `Include ${x.name}`);
    const kc = el('span', 'st-kc');
    const setKc = () => { kc.textContent = String(Math.round(x.per.cal * num(x.amt))); };
    cb.onchange = () => { x.on = cb.checked; drawServing(); };
    lb.append(cb, el('i'), el('span', 'st-nm', x.name));
    const amt = document.createElement('input'); amt.type = 'number'; amt.inputMode = 'decimal'; amt.min = '0'; amt.step = '0.25'; amt.className = 'st-amt';
    amt.value = +num(x.amt).toFixed(2); amt.setAttribute('aria-label', `Servings of ${x.name}`);
    amt.onchange = () => { x.amt = Math.max(0, Math.min(20, num(amt.value))); if (x.amt > 0) x.on = true; drawServing(); };
    amt.oninput = () => { x.amt = Math.max(0, num(amt.value)); setKc(); const t = svTotals(); $('#svKcal').innerHTML = `${Math.round(t.cal).toLocaleString()}<small> kcal</small>`; };
    setKc();
    row.append(lb, amt, el('span', 'st-u', `× ${x.serving}`), kc);
    if (!x.base){ const del = el('button', 'st-del', '×'); del.type = 'button'; del.setAttribute('aria-label', `Remove ${x.name}`); del.onclick = () => { sv.parts.splice(i, 1); drawServing(); }; row.append(del); } else row.append(el('span'));
    box.append(row);
  });
}
const STEPS = [.25, .5, .75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
$('#svMinus').onclick = () => { const bp = basePart(); if (!bp) return; const i = STEPS.findIndex(x => x >= bp.amt); bp.amt = STEPS[Math.max(0, i - 1)]; bp.on = true; drawServing(); };
$('#svPlus').onclick = () => { const bp = basePart(); if (!bp) return; const i = STEPS.findIndex(x => x > bp.amt); bp.amt = i < 0 ? bp.amt : STEPS[i]; bp.on = true; drawServing(); };
function entryFrom(m, h, s, meal){
  const b = parseServing(m.serving);
  return { id: Date.now(), name: String(m.name).slice(0, 80), kcal: Math.round(num(m.cal) * s), p: num(m.p) * s, c: num(m.c) * s, f: num(m.f) * s,
    fiber: num(m.fiber) * s, sugar: num(m.sugar) * s, sodium: num(m.sodium) * s, portion: s, simple: true, ...(b ? { base: b } : {}), meal, hall: h, src: m.mine ? 'mine' : 'menu' };
}
function composedEntry(meal){
  const ing = onParts().map(x => {
    const a = num(x.amt), b = parseServing(x.serving);
    return { name: x.name, qty: b ? +(a * b.qty).toFixed(2) : +a.toFixed(2), unit: b ? b.unit : 'serving', kcal: x.per.cal * a, p: x.per.p * a, c: x.per.c * a, f: x.per.f * a, fiber: x.per.fiber * a, sugar: x.per.sugar * a, sodium: x.per.sodium * a };
  });
  const t = ingTotals(ing);
  return { id: Date.now(), name: String(sv.m.name).slice(0, 80), ...t, kcal: Math.round(t.kcal), ing, meal, hall: sv.h, src: sv.m.mine ? 'mine' : 'menu', composed: true };
}
$('#svLog').onclick = () => {
  const meal = (document.querySelector('input[name=svMeal]:checked') || {}).value || mealFor(new Date());
  if (sv.mode === 'dish'){
    const all = dishMine(), k = mineKey(sv.h, sv.m);
    if (!$('#svSaveRow').hidden && $('#svSave').checked){ all[k] = sv.parts; store.set('plate.dishMine', all); }
    else if (all[k] && !$('#svSave').checked){ delete all[k]; store.set('plate.dishMine', all); }
  }
  const e = sv.mode === 'dish' && plain() ? entryFrom(sv.m, sv.h, num(basePart().amt), meal) : composedEntry(meal);
  if (sv.mode === 'recipe'){ e.src = 'recipe'; e.recipeId = sv.rid; }   // recipes skip the AI sanity check
  $('#svDlg').close(); logOne(e);
};

/* ---- Add ingredient: this hall's other items (station parts included), foods added by you, or Add food ---- */
function pickItems(){
  const seen = new Set(), out = [];
  const add = i => { const k = mkey(i); if (seen.has(k) || /\bBAR\b/i.test(i.serving || '')) return; seen.add(k); out.push(i); };
  (window.myFoods ? myFoods() : []).forEach(add);
  MEAL3.forEach(ml => (((menuData && menuData.meals) || {})[ml] || []).forEach(add));
  if (window.stationFoods) stationFoods(sv ? sv.h : hall).forEach(add);   // station ingredients, per their usual unit
  return out;
}
function drawPick(){
  const q = $('#pkSearch').value.trim().toLowerCase(), box = $('#pkList'); box.innerHTML = '';
  const items = pickItems().filter(i => !q || i.name.toLowerCase().includes(q) || String(i.station || '').toLowerCase().includes(q)).slice(0, 120);
  if (!items.length){ box.append(el('p', 'dh-empty', q ? `Nothing matches “${$('#pkSearch').value.trim()}”.` : 'No items on this menu.')); return; }
  items.forEach(i => {
    const row = el('button', 'dh-row pk-row'); row.type = 'button';
    const info = el('div', 'dh-info'); info.append(el('strong', '', i.name), el('small', '', [i.serving || '1 serving', i.station || (i.mine ? 'Added by you' : '')].filter(Boolean).join(' · ')));
    const kc = el('span', 'dh-kc', `${Math.round(num(i.cal))}`); kc.append(el('small', '', ' kcal'));
    row.append(info, kc);
    row.onclick = () => { sv.parts.push(partOf(i, 1)); $('#pkDlg').close(); drawServing(); };
    box.append(row);
  });
}
$('#svAddIng').onclick = () => { $('#pkSearch').value = ''; drawPick(); $('#pkDlg').showModal(); };
$('#pkSearch').addEventListener('input', drawPick);
$('#pkNew').onclick = () => { $('#pkDlg').close(); if (window.openAddFood) openAddFood(); };

/* ---- My recipes: built from any of a hall's foods, saved on the device (plate.recipes) ----
   { id, name, hall, all (show in all halls), parts } — parts are the same as a composed dish's. */
const recipes = () => store.get('plate.recipes', []);
const saveRecipes = l => store.set('plate.recipes', l);
const recipesFor = h => recipes().filter(r => r.all || r.hall === h);
const recTotal = r => r.parts.filter(x => x.on && num(x.amt) > 0).reduce((t, x) => t + x.per.cal * num(x.amt), 0);
function openRecipe(r){
  sv = { mode: 'recipe', rid: r.id, m: { name: r.name }, h: hall || r.hall, parts: JSON.parse(JSON.stringify(r.parts)) };
  $('#svName').textContent = r.name;
  $('#svPer').textContent = `Your recipe · ${r.all ? 'All halls' : short(r.hall)}`;
  const ml = mealFor(new Date()); document.querySelectorAll('input[name=svMeal]').forEach(x => x.checked = x.value === ml);
  showMode(); drawServing(); if (!dlgSv.open) dlgSv.showModal();
}
/* The builder: a name, foods from this hall with amounts and live totals, "Show in all halls", Save. */
function openBuilder(parts, name, rid){
  const old = rid && recipes().find(r => r.id === rid);
  sv = { mode: 'build', rid: old ? old.id : null, m: { name: name || '' }, h: old ? old.hall : hall, parts: JSON.parse(JSON.stringify(parts || [])).map(x => { delete x.base; return x; }) };
  $('#svName').textContent = old ? 'Edit recipe' : 'New recipe';
  $('#svPer').textContent = `Pick foods from ${short(sv.h)} and set the amounts.`;
  $('#svRName').value = old ? old.name : (name || ''); $('#svRAll').checked = !!(old && old.all);
  showMode(); drawServing(); if (!dlgSv.open) dlgSv.showModal();
}
window.openRecipeBuilder = (parts, name) => openBuilder(parts, name);
$('#svToRecipe').onclick = () => openBuilder(sv.parts, sv.m.name);
$('#svREdit').onclick = () => { const r = recipes().find(x => x.id === sv.rid); if (r) openBuilder(r.parts, r.name, r.id); };
$('#svRDel').onclick = () => {
  const b = $('#svRDel');
  if (!b.classList.contains('confirm')){ b.classList.add('confirm'); b.textContent = 'Tap again to delete'; setTimeout(() => { b.classList.remove('confirm'); b.textContent = 'Delete recipe'; }, 4000); return; }
  b.classList.remove('confirm'); b.textContent = 'Delete recipe';
  saveRecipes(recipes().filter(r => r.id !== sv.rid)); favs = favs.filter(f => f.recipeId !== sv.rid); saveFavs();
  dlgSv.close(); toast('Recipe deleted'); drawRecipes(); if (view === 'hall' && menuData) drawList();
};
$('#svRSave').onclick = () => {
  const name = $('#svRName').value.trim().slice(0, 50);
  if (!name){ $('#svRName').focus(); return toast('Give the recipe a name'); }
  const parts = sv.parts.filter(x => num(x.amt) > 0).map(x => { const y = { ...x }; delete y.base; return y; });
  if (!parts.length) return;
  const l = recipes(), i = l.findIndex(r => r.id === sv.rid), r = { id: sv.rid || 'r' + Date.now(), name, hall: sv.h, all: $('#svRAll').checked, parts };
  if (i >= 0) l[i] = r; else l.push(r);
  saveRecipes(l);
  favs.forEach(f => { if (f.recipeId === r.id) Object.assign(f, recipeFav(r, f.id)); }); saveFavs();
  toast(`Saved ${name}`); drawRecipes(); if (view === 'hall' && menuData) drawList();
  openRecipe(r);
};
function recipeFav(r, id){
  const ing = r.parts.filter(x => x.on && num(x.amt) > 0).map(x => { const a = num(x.amt), b = parseServing(x.serving); return { name: x.name, qty: b ? +(a * b.qty).toFixed(2) : +a.toFixed(2), unit: b ? b.unit : 'serving', kcal: x.per.cal * a, p: x.per.p * a, c: x.per.c * a, f: x.per.f * a, fiber: x.per.fiber * a, sugar: x.per.sugar * a, sodium: x.per.sodium * a }; });
  const t = ingTotals(ing);
  return { id: id || 'f' + Date.now(), name: r.name, hall: r.hall, ...t, kcal: Math.round(t.kcal), ing, recipeId: r.id, src: 'recipe' };
}
function drawRecipes(){
  const box = $('#rcList'); if (!box) return; box.innerHTML = '';
  const l = recipesFor(hall);
  if (!l.length){ box.append(el('p', 'dh-empty', 'No recipes yet. Build one from this hall’s food.')); return; }
  l.forEach(r => {
    const row = el('div', 'dh-row'); row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', `Log ${r.name}`);
    const info = el('div', 'dh-info'); info.append(el('strong', '', r.name), el('small', '', r.all ? 'All halls' : short(r.hall)));
    const kc = el('span', 'dh-kc', `${Math.round(recTotal(r))}`); kc.append(el('small', '', ' kcal'));
    const on = favs.some(f => f.recipeId === r.id);
    const star = starBtn(on, on ? `Remove ${r.name} from favorites` : `Add ${r.name} to favorites`, b => {
      const was = favs.some(f => f.recipeId === r.id);
      if (was) favs = favs.filter(f => f.recipeId !== r.id); else favs.push(recipeFav(r));
      saveFavs(); if (typeof renderFavs === 'function') renderFavs();
      b.classList.toggle('on', !was); b.innerHTML = STAR(!was); b.setAttribute('aria-pressed', String(!was));
    });
    row.append(star, info, kc);
    row.onclick = () => openRecipe(r); row.onkeydown = ev => { if (ev.key === 'Enter') openRecipe(r); };
    box.append(row);
  });
}
function openRecipes(){ drawRecipes(); $('#rcDlg').showModal(); }
window.openRecipes = openRecipes;
window.recipeCount = h => recipesFor(h).length;
$('#rcNew').onclick = () => openBuilder([], '');

/* Log and stay on the page, so several foods from one meal are quick to add. */
let visit = [];   // foods logged during this visit: the Logged summary shows them when the page closes (spec 8d)
function logOne(e, label){
  if (activeDay && activeDay > dayKey()) selectDay(dayKey());   // future days are view only
  commitLog([e], 0, `Logged ${e.name}.`);
  visit.push(e);
  /* Favorites opened on its own: a tap logs that favourite and goes straight to the summary. */
  if (view === 'favs' && back === 'close'){ if (window.dhCheck && e.src === 'menu') dhCheck.add(e); dlg.close(); return; }
  /* Menu foods get one AI sanity check per meal when the page closes (js/dhcheck.js). */
  const checked = e.src === 'menu' && window.dhCheck ? dhCheck.add(e) : null;
  toast(`Added ${label || e.name} to ${e.meal}${checked === false ? ' · not checked' : ''}`);
}
function toast(t){
  const n = $('#dhToast'); n.textContent = t; n.hidden = false; n.classList.remove('in'); void n.offsetWidth; n.classList.add('in');
  clearTimeout(toast.t); toast.t = setTimeout(() => { n.hidden = true; }, 2600);
}

/* ---- Favorites: dining hall stars plus the app's existing favourites ---- */
function drawFavs(){
  const box = $('#dhFavList'); box.innerHTML = '';
  const ml = mealFor(new Date());
  if (!favs.length){ box.append(el('p', 'dh-empty', 'No favorites yet. Tap the star next to a food to save it here.')); return; }
  const card = el('div', 'dh-card');
  favs.slice().reverse().forEach(f => {
    const row = el('div', 'dh-row'); row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', `Log ${f.name}`);
    const info = el('div', 'dh-info');
    info.append(el('strong', '', f.name), el('small', '', [f.hall && f.hall !== 'none' ? short(f.hall) : 'Your food', amtText(f)].filter(Boolean).join(' · ')));
    const kc = el('span', 'dh-kc', `${Math.round(num(f.kcal))}`); kc.append(el('small', '', ' kcal'));
    const star = starBtn(true, `Remove ${f.name} from favorites`, () => { favs = favs.filter(x => x.id !== f.id); saveFavs(); if (typeof renderFavs === 'function') renderFavs(); drawFavs(); });
    const go = () => {
      const meal = (document.querySelector('input[name=dfMeal]:checked') || {}).value || ml;
      const copy = JSON.parse(JSON.stringify(f)); delete copy.menuKey; delete copy.mine;
      Object.assign(copy, { id: Date.now(), meal, hall: f.hall || '', favId: f.id });
      if (f.menuKey && f.hall && !f.mine) copy.src = 'menu';
      logOne(copy);
    };
    row.onclick = go; row.onkeydown = ev => { if (ev.key === 'Enter') go(); };
    row.append(star, info, kc); card.append(row);
  });
  box.append(card);
}

function openDining(){
  if (activeDay && activeDay > dayKey()) selectDay(dayKey());
  $('#dhToast').hidden = true; back = 'halls';
  show('halls'); drawHalls(); dlg.showModal();
}
window.openDining = openDining;
/* Favorites button (quick menu, Log food page): the same Favorites list as the Dining hall star. Close returns to the opener. */
function openFavorites(){
  if (activeDay && activeDay > dayKey()) selectDay(dayKey());
  $('#dhToast').hidden = true; back = 'close';
  const ml = mealFor(new Date());
  document.querySelectorAll('input[name=dfMeal]').forEach(r => r.checked = r.value === ml);
  drawFavs(); show('favs'); dlg.showModal();
}
window.openFavorites = openFavorites;
$('#svEdit').onclick = () => { const id = sv.m.id; $('#svDlg').close(); openAddFood(id); };
$('#svDel').onclick = () => { const id = sv.m.id; $('#svDlg').close(); deleteMyFood(id); toast('Deleted'); drawList(); };
$('#dhAdd').onclick = () => { if (window.openAddFood) openAddFood(); };
dlg.addEventListener('close', () => {
  if (window.dhCheck) dhCheck.run();
  const v = visit; visit = [];
  if (v.length && window.showLogged) showLogged(v);
});
window.dhApi = { stations: () => [...new Set(Object.values((menuData && menuData.meals) || {}).flat().map(i => i.station).filter(Boolean))], hall: () => hall, logOne, toast, redraw: () => { if (view === 'hall' && menuData) drawList(); }, short, el };
})();
