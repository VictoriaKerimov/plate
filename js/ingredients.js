/* Foods made of several ingredients (spec 8, "Foods made of several ingredients"): the joined name, the ingredient
   amount sheet (ruler + unit control + Nutrition editor) and the full-height Add ingredient picker. Shared by stations,
   composed dishes, My recipes and the item sheet for logged foods. */
(function(){
const NUTR = ['cal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'];
const G_OZ = 28.3495;

/* ---- the joined name ----
   "Greek yogurt", "Greek yogurt and strawberries", "Greek yogurt, strawberries, and granola", ...
   more than four: the first three then "and N more". Lower case after the first, except proper names. */
const PROPER = /^(greek|mexican|italian|caesar|thousand|island|old|bay|texas|cajun|buffalo|hunan|asian|thai|indian|french|american|swiss|cheddar|parmesan|mozzarella|provolone|monterey|jack|dijon|sriracha|ranch|teriyaki|maryland|cuban|korean|chinese|japanese|spanish|guatemalan|puerto|rican|udi's|mediterranean|cotija|feta|gouda|romano|alfredo|marinara|pesto|tex|mex|bbq)$/i;
function lowerName(n){
  return String(n || '').trim().split(/\s+/).map(w => /^[A-Z0-9&+-]{2,}$/.test(w) || PROPER.test(w.replace(/[^a-z']/gi, '')) ? w : w.toLowerCase()).join(' ');
}
function ingName(names){
  const l = (names || []).map(n => String(n || '').trim()).filter(Boolean);
  if (!l.length) return '';
  const first = l[0].charAt(0).toUpperCase() + l[0].slice(1);
  const rest = l.slice(1).map(lowerName), all = [first, ...rest];
  if (all.length === 1) return first;
  if (all.length === 2) return `${all[0]} and ${all[1]}`;
  if (all.length <= 4) return `${all.slice(0, -1).join(', ')}, and ${all[all.length - 1]}`;
  return `${all.slice(0, 3).join(', ')}, and ${all.length - 3} more`;
}
window.ingName = ingName;

/* ---- the ingredient amount sheet ----
   part: { name, serving ("4 oz", "1 each") or base ({ qty, unit }), per: nutrition for ONE serving (cal or kcal keys), amt: servings }.
   onChange(part) runs on every change (amt and per are updated in place). */
const dlg = $('#iaDlg');
let cur = null;
const kcalKey = per => 'cal' in per ? 'cal' : 'kcal';
function unitsOf({ serving, base }){
  const b = base || parseServing(serving);
  if (b) b.qty = Portion.snap(b.qty);
  if (!b || b.unit.startsWith('×')) return { b: { qty: 1, unit: b ? b.unit.replace(/^×\s*/, '') : (serving || 'serving') }, list: [{ u: 'serving', label: 'Servings', f: 1 }] };
  const u = b.unit, w = u === 'oz' ? G_OZ : u === 'g' ? 1 : u === 'lb' ? 453.592 : 0;
  const list = [{ u, label: u === 'oz' ? 'Ounces' : u === 'g' ? 'Grams' : (typeof plural === 'function' ? plural(u, 2) : u).replace(/^./, c => c.toUpperCase()), f: 1 }];
  /* a weight serving also offers the other weight unit (ounces or grams) */
  if (w){ const other = u === 'g' ? 'oz' : 'g'; list.push({ u: other, label: other === 'oz' ? 'Ounces' : 'Grams', f: w / (other === 'oz' ? G_OZ : 1) }); }
  return { b, list };
}
function draw(){
  const { part, ux, ui } = cur, U = ux.list[ui], b = ux.b;
  $('#iaName').textContent = part.name;
  /* the ruler works in the chosen unit: amount = servings x serving size, converted */
  const inUnit = num(part.amt) * b.qty * U.f;
  const max = Math.max(U.u === 'g' ? 500 : 20, Math.ceil(inUnit * 3));
  const seg = $('#iaUnits'); seg.innerHTML = ''; seg.hidden = ux.list.length < 2;
  ux.list.forEach((x, i) => {
    const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span');
    r.type = 'radio'; r.name = 'iaUnit'; r.checked = i === ui; s.textContent = x.label;
    r.onchange = () => { cur.ui = i; draw(); };
    l.append(r, s); seg.append(l);
  });
  const box = $('#iaRuler'); box.innerHTML = '';
  const unitWord = U.u === 'serving' ? (b.unit === 'serving' ? 'serving' : b.unit) : U.u;
  box.append(rulerInput({ min: 0, max, step: 1, twelfths: U.u !== 'g', value: inUnit, label: `Amount of ${part.name}`,
    unit: v => typeof plural === 'function' ? plural(unitWord, v) : unitWord,
    onChange: v => { part.amt = v / (b.qty * U.f); live(); } }));
  live();
}
function live(){
  const { part } = cur, a = num(part.amt), per = part.per, k = kcalKey(per);
  const t = x => Math.round(num(per[x]) * a * 10) / 10;
  $('#iaKcal').textContent = `${Math.round(num(per[k]) * a)} kcal`;
  $('#iaMac').textContent = `P ${t('p')} g · C ${t('c')} g · F ${t('f')} g`;
  $('#iaDone').disabled = !(a > 0);   // the ruler starts at 0, but nothing is saved as 0
  if (cur.onChange) cur.onChange(part);
}
window.openIngAmount = (part, onChange) => {
  const ux = unitsOf(part);
  cur = { part, onChange, ux, ui: 0, was: num(part.amt) || 1 };
  draw();
  if (!dlg.open) dlg.showModal();
};
$('#iaPencil').onclick = () => {
  if (!cur || !window.openNutrition) return;
  const { part } = cur, a = num(part.amt) || 1, k = kcalKey(part.per), now = {};
  ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'].forEach(x => { now[x] = num(part.per[x === 'kcal' ? k : x]) * a; });
  const put = v => { Object.keys(v).forEach(x => { part.per[x === 'kcal' ? k : x] = num(v[x]) / a; }); live(); };
  openNutrition(now, put, put);
};
$('#iaDone').onclick = () => dlg.close();
/* swiped away while on 0: the amount it had before comes back */
dlg.addEventListener('close', () => { if (cur && !(num(cur.part.amt) > 0)){ cur.part.amt = cur.was; live(); } });

/* ---- one ingredient row: tick box, name and amount (tap to set it with the ruler), calories, optional remove ----
   part: { name, serving, per: { cal, ... } for one serving, amt: servings, on }. */
function amountText(part){
  const b = parseServing(part.serving), a = num(part.amt);
  if (b && !b.unit.startsWith('×')){ const q = a * Portion.snap(b.qty); return `${Portion.amountText(q, b.unit)} ${typeof plural === 'function' ? plural(b.unit, q) : b.unit}`; }
  return `${Portion.amountText(a)} × ${part.serving || 'serving'}`;
}
window.ingRow = (part, o = {}) => {
  const row = document.createElement('div'); row.className = 'ig-row' + (part.on ? '' : ' off');
  const lb = document.createElement('label'); lb.className = 'st-check';
  const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!part.on; cb.setAttribute('aria-label', `Include ${part.name}`);
  lb.append(cb, document.createElement('i'));
  const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ig-amt';
  const nm = document.createElement('b'), sm = document.createElement('small');
  bt.append(nm, sm); bt.setAttribute('aria-label', `${part.name}: change the amount`);
  const kc = document.createElement('span'); kc.className = 'st-kc';
  const show = () => {
    nm.textContent = part.name; sm.textContent = amountText(part);
    kc.textContent = String(Math.round(num(part.per.cal != null ? part.per.cal : part.per.kcal) * num(part.amt)));
    row.classList.toggle('off', !part.on); row.classList.toggle('on', !!part.on);
  };
  cb.onchange = () => { part.on = cb.checked; show(); if (o.onChange) o.onChange(part); };
  bt.onclick = () => openIngAmount(part, () => { if (!part.on){ part.on = true; cb.checked = true; } show(); if (o.onChange) o.onChange(part); });
  show();
  row.append(lb, bt, kc);
  if (o.onRemove){
    const del = document.createElement('button'); del.type = 'button'; del.className = 'st-del'; del.textContent = '×';
    del.setAttribute('aria-label', `Remove ${part.name}`); del.onclick = () => o.onRemove(part);
    row.append(del);
  }
  return row;
};
window.ingAmountText = amountText;

/* ---- the Add ingredient picker: a full-height sheet, search pinned at the top, results right under it ----
   opts: { hall, meal, onPick(item) } where item is menu-shaped { name, serving, cal, p, c, f, fiber, sugar, sodium }. */
const pk = $('#pkDlg');
let pick = null;
const vv = window.visualViewport;
function fitPicker(){
  if (!pk.open) return;
  const h = vv ? vv.height : window.innerHeight, top = vv ? vv.offsetTop : 0;
  pk.style.setProperty('--pkh', `${Math.round(h)}px`);
  pk.style.setProperty('--pktop', `${Math.round(top)}px`);
}
if (vv){ vv.addEventListener('resize', fitPicker); vv.addEventListener('scroll', fitPicker); }
const menuItem = i => ({ name: i.name, serving: i.serving || '1 serving', station: i.station || '', ...Object.fromEntries(NUTR.map(k => [k, num(i[k])])), ...(i.mine ? { mine: true } : {}) });
function dbItem(fd){
  const u = (window.FoodDB ? FoodDB.units(fd) : [])[0] || { u: 'serving', g: 100 }, s = u.g / 100;
  return { name: fd.name, serving: `1 ${u.u}`, station: 'USDA', cal: fd.k * s, p: fd.p * s, c: fd.c * s, f: fd.f * s, fiber: num(fd.fib) * s, sugar: 0, sodium: 0, fid: fd.id };
}
async function pickerItems(){
  const seen = new Set(), out = [];
  const add = i => { if (!i || !i.name) return; const k = `${String(i.name).toLowerCase()}|${i.serving || ''}`; if (seen.has(k) || /\bBAR\b/i.test(i.serving || '')) return; seen.add(k); out.push(i); };
  const m = pick.hall && typeof loadMenu === 'function' ? await loadMenu(pick.hall) : null;
  const meals = ['Breakfast', 'Lunch', 'Dinner'], first = meals.includes(pick.meal) ? pick.meal : null;
  /* everything at the hall for this meal first (station items and sides included), then its other meals */
  [first, ...meals.filter(x => x !== first)].filter(Boolean).forEach(ml => (((m && m.meals) || {})[ml] || []).forEach(i => add(menuItem(i))));
  (window.yumApi ? yumApi.pantry() : []).map(Pantry.helping).forEach(x => add({ name: x.name, serving: `${x.qty} ${x.unit}`, station: 'Your pantry', cal: x.kcal, p: x.p, c: x.c, f: x.f, fiber: x.fiber, sugar: 0, sodium: x.sodium }));
  (window.myFoods ? myFoods() : []).forEach(i => add({ ...menuItem(i), station: 'Added by you' }));
  (window.recipeFoods ? recipeFoods(pick.hall) : []).forEach(add);
  (typeof favs !== 'undefined' ? favs : []).forEach(f => add({ name: f.name, serving: f.base ? `${+(num(f.base.qty) * (num(f.portion) || 1)).toFixed(2)} ${f.base.unit}` : '1 serving', station: 'Favorite', cal: num(f.kcal), p: num(f.p), c: num(f.c), f: num(f.f), fiber: num(f.fiber), sugar: num(f.sugar), sodium: num(f.sodium) }));
  return out;
}
let pkAll = [];
function drawPick(){
  const raw = $('#pkSearch').value.trim(), q = raw.toLowerCase(), box = $('#pkList'); box.innerHTML = '';
  const words = q.split(/\s+/).filter(Boolean);
  const hit = i => words.every(w => i.name.toLowerCase().includes(w) || String(i.station || '').toLowerCase().includes(w));
  let items = pkAll.filter(hit).slice(0, 80);
  /* then the bundled food database, once it is loaded */
  if (q.length >= 2 && window.FoodDB && FoodDB.ready()){
    const have = new Set(items.map(i => i.name.toLowerCase()));
    items = items.concat(FoodDB.search(raw, 20).map(dbItem).filter(i => !have.has(i.name.toLowerCase())));
  }
  if (!items.length){
    const p = document.createElement('p'); p.className = 'dh-empty'; p.textContent = q ? `Nothing matches “${raw}”.` : 'Nothing on this menu.'; box.append(p); return;
  }
  items.forEach(i => {
    const row = document.createElement('button'); row.type = 'button'; row.className = 'dh-row pk-row';
    const info = document.createElement('div'); info.className = 'dh-info';
    const s = document.createElement('strong'); s.textContent = i.name;
    const sm = document.createElement('small'); sm.textContent = [i.serving || '1 serving', i.station].filter(Boolean).join(' · ');
    info.append(s, sm);
    const kc = document.createElement('span'); kc.className = 'dh-kc'; kc.textContent = String(Math.round(num(i.cal)));
    const ks = document.createElement('small'); ks.textContent = ' kcal'; kc.append(ks);
    row.append(info, kc);
    row.onclick = () => { const fn = pick && pick.onPick; pk.close(); if (fn) fn(i); };
    box.append(row);
  });
}
window.openIngPicker = async opts => {
  pick = opts; pkAll = [];
  $('#pkSearch').value = ''; $('#pkList').innerHTML = '';
  document.documentElement.classList.add('pk-lock');
  pk.showModal(); fitPicker();
  $('#pkSearch').focus({ preventScroll: true });
  pkAll = await pickerItems(); drawPick();
  if (window.FoodDB && !FoodDB.ready()) FoodDB.load().then(() => { if (pk.open) drawPick(); }).catch(() => {});
};
$('#pkSearch').addEventListener('input', drawPick);
pk.addEventListener('close', () => { document.documentElement.classList.remove('pk-lock'); });
$('#pkNew').onclick = () => { pk.close(); if (window.openAddFood) openAddFood(); };
})();
