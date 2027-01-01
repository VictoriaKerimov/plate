/* ---------- Meal summary: the AI result screens shared by Describe and Scan food (spec, Log food > Meal summary) ----------
   1. My meal sheet (#msDlg): x multiplier, time sheet (#msTimeDlg), one row per food, add more, Log.
   2. Item sheet (#miDlg): star, trash, calories and macros (editable), unit switch, amount with +/- and a ruler.
   3. Adjust item page (#maDlg): other foods this could be (from the same AI answer), search with AI after a pause.
   The Describe page (or the camera) stays open, dimmed, behind the sheets. */
(function(){
const OZ_G = 28.35, KS = ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'];
const msD = $('#msDlg'), tD = $('#msTimeDlg'), miD = $('#miDlg'), maD = $('#maDlg');
let ms = null, reqSeq = 0;      // { items, mult, when, meal, w, msg, src, text, loading, err, adding, dismissed, done }
let cur = null;     // the item sheet's draft { it, d, mode, edit }
const wtU = () => (profile && profile.units === 'metric') ? 'g' : 'oz';
const fmt = v => String(+(+v).toFixed(2));
const plural = (u, n) => ((n > 0 && n <= 1) || /s$|^(oz|fl oz|g|tbsp|tsp|ml)$/i.test(u)) ? u : /(ch|sh|x)$/.test(u) ? u + 'es' : u + 's';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* picture slot (spec 8c): the food's photo by name, or the placeholder (js/foodpics.js) */
const pic = (big, it) => FoodPics.html(it, big ? 'mi-big' : '');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const weightOf = (g, q) => g > 0 ? (wtU() === 'g' ? `${Math.round(q * g)} g` : `${fmt(Math.round(q * g / OZ_G * 10) / 10)} oz`) : '';
/* "1 breast (4.9 oz) · 211 kcal"; the bracket only when it says something new ("4 oz · 146 kcal", never "4 oz (4 oz)") */
const amtLine = (unit, g, q, kcal) => {
  const a = `${Portion.amountText(q, unit)} ${plural(unit, q)}`, w = g > 0 && !/^(oz|ounces?|g|grams?|lb|lbs)$/i.test(unit) ? weightOf(g, q) : '';
  return `${a}${w && w !== a ? ` (${w})` : ''} · ${Math.round(kcal)} kcal`;
};
const srcTag = it => it.src === 'off' ? '' : it.src === 'hall' && it.e && it.e.hall ? ' · ' + shortHall(it.e.hall) : it.src === 'pantry' ? ' · Pantry' : it.src === 'ai' ? ' · est.' : '';
const shortHall = h => { const n = hallName(h) || ''; const m = n.match(/\(([^)]+)\)/); return m ? m[1] : n; };

function itemOf(e){
  const a = e.ai || { unit: 'serving', qty: 1, g: 0, alts: [] }, q = a.qty > 0 ? a.qty : 1, per = {};
  KS.forEach(k => { per[k] = num(e[k]) / q; });
  const units = a.units && a.units.length ? a.units.map(x => ({ ...x })) : (a.g > 0 ? [{ u: a.unit || 'serving', g: a.g }] : []);
  return { e, name: e.name, unit: a.unit || 'serving', g: a.g || 0, qty: q, q0: q, per, units, alts: a.alts || [], own: false, swapped: false,
    src: a.src ? a.src : ['usda', 'off', 'pantry'].includes(e.src) ? e.src : (e.hall && e.hall !== 'none' && !e.est) ? 'hall' : 'ai', fid: e.fid, cat: e.cat };
}
/* a food made of ingredients ("coffee: milk, sugar"), unless it was swapped or given its own numbers */
const isMade = it => !!(it.e && Array.isArray(it.e.ing) && it.e.ing.length > 1 && !it.swapped && !it.own);
const val = (it, k) => it.per[k] * it.qty;
const total = k => ms.items.reduce((a, it) => a + val(it, k), 0) * ms.mult;

/* ===== 1. My meal ===== */
function whenText(d){
  const k = dayKey(d), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const y = new Date(); y.setDate(y.getDate() - 1);
  const day = k === dayKey() ? 'Today' : k === dayKey(y) ? 'Yesterday' : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${day} at ${t}`;
}
function draw(){
  if (!ms) return;
  $('#msMult').textContent = 'x' + fmt(ms.mult);
  $('#msWhenTxt').textContent = whenText(ms.when);
  const list = $('#msList'); list.innerHTML = '';
  ms.items.forEach((it, i) => {
    const row = document.createElement('div'); row.className = 'ms-row'; row.tabIndex = 0; row.setAttribute('role', 'button');
    row.innerHTML = `${pic(false, it)}<div class="ms-info"><b>${esc(it.name)}</b><small>${esc(amtLine(it.unit, it.g, it.qty * ms.mult, val(it, 'kcal') * ms.mult).replace(isMade(it) ? /^1 serving · / : /^$/, '') + (isMade(it) ? ` · ${it.e.ing.length} ingredients` : '') + srcTag(it))}</small>${it.src === 'off' ? '<small class="ms-credit">Nutrition data: Open Food Facts</small>' : ''}</div>`;
    const pen = document.createElement('button'); pen.type = 'button'; pen.className = 'ms-pen'; pen.setAttribute('aria-label', 'Adjust ' + it.name); pen.innerHTML = ico('pencil');
    pen.onclick = ev => { ev.stopPropagation(); openAdjust(draftOf(it), 'row'); };
    row.onclick = () => openItem(it);
    row.onkeydown = ev => { if (ev.key === 'Enter') openItem(it); };
    row.append(pen);
    /* with several foods, each can be taken out right here; the trash at the top deletes the whole meal */
    if (ms.items.length > 1){
      const x = document.createElement('button'); x.type = 'button'; x.className = 'ms-x'; x.setAttribute('aria-label', 'Remove ' + it.name); x.innerHTML = ico('close');
      x.onclick = ev => { ev.stopPropagation(); removeRow(it); };
      row.append(x);
    }
    list.append(row);
  });
  /* One placeholder row while loading, never more: the number of foods isn't known yet. */
  if (ms.loading) for (let n = 0; n < 1; n++){ const s = document.createElement('div'); s.className = 'ms-row shim'; s.innerHTML = `${pic()}<div class="ms-info"><i></i><i></i></div>`; list.append(s); }
  const un = $('#msUndo'); un.hidden = !ms.gone;
  if (ms.gone) $('#msUndoTxt').textContent = `Removed ${ms.gone.it.name}`;
  const box = $('#msMsg'); box.innerHTML = '';
  if (ms.err){
    const p = document.createElement('p'); p.textContent = ms.err.message; box.append(p);
    if (ms.err.needsKey){ const b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn'; b.textContent = 'How to get a free key'; b.onclick = () => { closeAll(true); openSetup('key'); }; box.append(b); }
    if (!ms.err.needsKey && ms.retry){ const t = document.createElement('button'); t.type = 'button'; t.className = 'btn primary wide'; t.textContent = 'Try again'; t.onclick = ms.retry; box.append(t); }
    /* When the food database knows the words, offer its search (the Adjust item page) instead of the AI. */
    if (!ms.err.needsKey && ms.text && window.FoodDB && FoodDB.ready() && FoodDB.search(ms.text, 3).length){
      const f = document.createElement('button'); f.type = 'button'; f.className = 'btn wide'; f.textContent = 'Search foods instead'; f.onclick = searchInstead; box.append(f);
    }
    if (!ms.items.length){ const c = document.createElement('button'); c.type = 'button'; c.className = 'btn wide'; c.textContent = 'Close'; c.onclick = () => msD.close(); box.append(c); }
  }
  box.hidden = !ms.err;
  $('#msFoot').hidden = !ms.items.length && !ms.loading;
  $('#msLog').textContent = `Log ${Math.round(total('kcal')).toLocaleString()} kcal`;
  $('#msLog').disabled = ms.loading || !ms.items.length;
  const tr = $('#msTrash'); tr.classList.remove('confirm');
}

/* Takes one food out of the meal; the last one removed can be put back until the meal changes in another way. */
function removeRow(it){
  const at = ms.items.indexOf(it); if (at < 0) return;
  ms.items.splice(at, 1); ms.gone = { it, at };
  if (window.fx) fx.tick();
  draw();
}
$('#msUndoBtn').onclick = () => {
  if (!ms || !ms.gone) return;
  ms.items.splice(ms.gone.at, 0, ms.gone.it); ms.gone = null; draw();
};

/* Opens the sheet at once with shimmering rows, then fills it in. */
async function openMeal(args){
  const { src, text = '', img = null, hall = '', done } = args;
  if (ms && ms.dismissed && !ms.adding && src === ms.src && text && text === ms.text && ms.items.length){   // same text again: show the same meal
    ms.dismissed = false; ms.done = done; msD.showModal(); draw(); return;
  }
  if (ms && ms.loading && !ms.adding && text && text === ms.text) return;   // the same text is already being estimated: add nothing
  if (!(ms && ms.adding)) ms = { items: [], mult: 1, when: new Date(), meal: null, w: 0, msg: '', src };
  const req = ms.req = ++reqSeq, mine = () => ms && ms.req === req;   // only the latest call may add rows
  Object.assign(ms, { adding: false, dismissed: false, gone: null, loading: true, err: null, done, text, src: ms.src || src });
  ms.retry = () => { if (!ms) return; ms.adding = ms.items.length > 0; openMeal(args); };
  if (!msD.open) msD.showModal();
  draw();
  if (window.FoodDB) FoodDB.load().catch(() => {});
  try {
    if (!aiKey()){ const er = new Error('Add an API key to use this'); er.needsKey = true; throw er; }
    /* Retries, backup models and the time limits (20 s a try, about 60 s in all) live in callAI (js/ai.js). */
    const r = await estimateFood({ text, photo: img, meal: ms.meal || mealFor(ms.when), hall });
    if (!mine()) return;
    if (!r.cancelled){ r.made.forEach(e => ms.items.push(itemOf(e))); ms.w += r.w; ms.msg = r.msg; }
  } catch (err) { if (mine()) ms.err = err; }
  if (!mine()) return;
  ms.loading = false; draw();
}

/* "Search foods instead": an empty row named after the text, opened in the food search; it goes away unless a food is picked. */
function searchInstead(){
  if (!ms) return;
  const it = itemOf({ name: ms.text.slice(0, 60), kcal: 0, p: 0, c: 0, f: 0, fiber: 0, sugar: 0, sodium: 0, meal: ms.meal || mealFor(ms.when) });
  it.blank = true; ms.items.push(it); ms.err = null; draw();
  openAdjust(draftOf(it), 'row');
}
function dropBlank(){ setTimeout(() => { if (!ms || maD.open || miD.open) return; const n = ms.items.length; ms.items = ms.items.filter(x => !x.blank || x.swapped); if (ms.items.length !== n) draw(); }); }
/* A scanned product (js/barcode.js): the same My meal sheet with that one food, no AI. Later scans join the meal. */
function openMealItems({ src, entries, done }){
  if (!(ms && ms.adding)) ms = { items: [], mult: 1, when: new Date(), meal: null, w: 0, msg: '', src };
  Object.assign(ms, { adding: false, dismissed: false, gone: null, loading: false, err: null, done, text: '', retry: null, req: ++reqSeq });
  entries.forEach(e => ms.items.push(itemOf(e)));
  if (!msD.open) msD.showModal();
  draw();
}
window.openMealItems = openMealItems;
$('#msMult').onclick = () => { if (!ms) return; ms.mult = ms.mult >= 10 ? .5 : ms.mult + .5; draw(); };
$('#msTrash').onclick = () => {
  const b = $('#msTrash');
  if (!b.classList.contains('confirm')){ b.classList.add('confirm'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('confirm'), 3000); return; }
  ms = null; msD.close();
};
$('#msAdd').onclick = () => {   // back to the Describe text area, empty, keyboard up; what is sent next joins this meal
  if (!ms || ms.loading) return;
  ms.adding = true; msD.close();
  if (ms.src === 'barcode' && window.barcodeMore) barcodeMore();   // scan the next item into the same meal
  else if (window.describeMore) describeMore();
};
$('#msLog').onclick = () => { if (ms && !ms.loading && ms.items.length) logMeal(); };
msD.addEventListener('close', () => { $('#msTrash').classList.remove('confirm'); if (ms) ms.dismissed = true; });

function logMeal(){
  const meal = mealNow(), k = dayKey(ms.when), t = Date.now();
  const made = ms.items.map((it, i) => {
    const e = { ...it.e }; delete e.ai;
    const amt = it.qty * ms.mult, f = amt / (it.q0 || 1);
    e.id = t + i; e.meal = meal; e.at = ms.when.getTime(); e.name = it.name;
    KS.forEach(x => { e[x] = x === 'kcal' ? Math.round(it.per[x] * amt) : Math.round(it.per[x] * amt * 10) / 10; });
    if (it.swapped || it.own){ delete e.ing; delete e.portion; delete e.base; e.simple = true; }
    if (it.src === 'usda'){ e.src = 'usda'; e.fid = it.fid; e.cat = it.cat; delete e.est; } else { delete e.src; delete e.fid; if (it.src === 'pantry'){ e.src = 'pantry'; delete e.est; } else if (it.src === 'ai') e.est = true; }
    if (it.own) delete e.est;
    else if (e.ing && Math.abs(f - 1) > 1e-6) e.ing = e.ing.map(g => { const n = { ...g }; ['qty', 'kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'].forEach(x => { if (x in n) n[x] = Math.round(num(n[x]) * f * 100) / 100; }); return n; });
    if (!e.ing){ e.base = { qty: 1, unit: it.unit }; e.portion = +amt.toFixed(2); e.simple = true; if (it.g > 0) e.ug = it.g; if (it.units && it.units.length) e.units = it.units.slice(0, 4); }
    if (it.own) e.own = true;
    if (it.favId) e.favId = it.favId;
    return e;
  });
  const done = ms.done, w = ms.w, msg = ms.msg || 'Logged.';
  if (k !== dayKey()){ (days[k] ||= { entries: [], water: 0, adds: [] }).entries.push(...made); saveDays(); commitLog([], 0, msg); }
  else commitLog(made, w, msg);
  ms = null;
  [maD, miD, tD, msD].forEach(d => { if (d.open) d.close(); });
  if (done) done();
  if (window.showLogged) showLogged(made);   // spec 8d: the Logged summary screen
}
function closeAll(){ ms = null; [maD, miD, tD, msD].forEach(d => { if (d.open) d.close(); }); if (window.closeCapture) closeCapture(); }

/* time sheet: Date and Time boxes, meal chips following the time until one is picked */
/* the meal the person picked, or the one these foods and this time suggest */
const mealNow = () => ms.meal || mealForFoods(ms.items.map(it => ({ name: it.name, cat: it.src === 'usda' ? it.cat : '', kind: it.swapped ? '' : it.e.kind, ing: it.swapped ? null : it.e.ing, autoName: it.e.autoName, hall: it.e.hall, kcal: val(it, 'kcal') * ms.mult })), ms.when);
function setMealChips(){ const m = mealNow(); document.querySelectorAll('input[name=msMeal]').forEach(r => r.checked = r.value === m); }
$('#msWhen').onclick = () => {
  if (!ms) return;
  const d = ms.when, loc = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString();
  $('#msDate').value = loc.slice(0, 10); $('#msTime').value = loc.slice(11, 16); setMealChips(); tD.showModal();
};
const readWhen = () => {
  const dv = /^(\d{4})-(\d{2})-(\d{2})$/.exec($('#msDate').value), tv = /^(\d{1,2}):(\d{2})/.exec($('#msTime').value);
  if (!dv || !tv || !ms) return;
  const n = new Date(+dv[1], +dv[2] - 1, +dv[3], +tv[1], +tv[2]); if (isNaN(n)) return;
  ms.when = n > new Date() ? new Date() : n; setMealChips(); draw();
};
$('#msDate').addEventListener('change', readWhen); $('#msTime').addEventListener('change', readWhen);
$('#msDate').addEventListener('input', readWhen); $('#msTime').addEventListener('input', readWhen);
document.querySelectorAll('input[name=msMeal]').forEach(r => r.onchange = () => { if (r.checked && ms){ ms.meal = r.value; } });

/* ===== 2. Item sheet ===== */
const draftOf = it => ({ ...it, per: { ...it.per }, units: (it.units || []).map(u => ({ ...u })), alts: it.alts.map(a => ({ ...a })), item: it });
/* an amount given as a weight ("4 oz") opens on the weight unit */
const byWeight = d => Portion.isWeight(d.unit) && d.g > 0;
const modeOf = d => byWeight(d) ? 'wt' : 'nat';
function openItem(it, d){
  const draft = d || draftOf(it);
  /* its ingredients can be changed before logging too; the list is for one serving */
  const parts = isMade(draft) && draft.q0 === 1 ? { ing: draft.e.ing.map(g => ({ ...g })) } : null;
  cur = { d: draft, mode: modeOf(draft), edit: false, parts };
  drawItem(); if (!miD.open) miD.showModal();
  requestAnimationFrame(() => setRuler(true));
}
const stepOf = () => cur.mode === 'nat' || wtU() !== 'g' ? Portion.TWELFTH : 1;
const shown = () => cur.mode === 'nat' ? cur.d.qty : cur.d.qty * cur.d.g / (wtU() === 'g' ? 1 : OZ_G);
const fromShown = v => cur.mode === 'nat' ? v : v * (wtU() === 'g' ? 1 : OZ_G) / cur.d.g;
const isFavD = () => !!(cur.d.favId && typeof favs !== 'undefined' && favs.some(f => f.id === cur.d.favId));
/* Calories and macro chips; tapping any of them opens the shared Nutrition editor (js/nutrition.js). */
function drawNums(){
  const d = cur.d, box = $('#miNums'); box.innerHTML = '';
  const fld = (k, label, cls) => {
    const v = val(d, k), w = document.createElement('button');
    w.type = 'button'; w.className = 'mi-n ' + cls;
    w.innerHTML = cls === 'kc' ? `${ico('pencil')}<b>${Math.round(v)}</b> kcal` : `<i></i>${label.charAt(0)} ${fmt(Math.round(v * 10) / 10)} g`;
    w.setAttribute('aria-label', `Edit nutrition: ${label} ${Math.round(v * 10) / 10}`);
    w.onclick = editNutrition;
    return w;
  };
  const row = document.createElement('div'); row.className = 'mi-mac';
  row.append(fld('p', 'Protein', 'mp'), fld('c', 'Carbs', 'mc'), fld('f', 'Fat', 'mf'));
  box.append(fld('kcal', 'Calories', 'kc'), row);
}
function editNutrition(){
  if (!cur || !window.openNutrition) return;
  const d = cur.d, now = {}; KS.forEach(k => { now[k] = d.per[k] * (d.qty || 1); });
  const put = v => { if (!cur || cur.d !== d) return; const q = d.qty || 1; KS.forEach(k => { d.per[k] = num(v[k]) / q; }); d.own = true; drawNums(); drawIng(); };
  openNutrition(now, put, put);
}
function drawItem(){
  const d = cur.d;
  $('#miName').textContent = d.name;
  $('#miName').classList.toggle('edit', !!cur.logged);
  $('#miLogged').hidden = !cur.logged;
  $('#miDel').setAttribute('aria-label', cur.logged ? 'Remove this food' : 'Remove from meal');
  $('#miStar').classList.toggle('on', isFavD());
  const seg = $('#miUnits'); seg.innerHTML = '';
  const nats = (d.units && d.units.length ? d.units : [{ u: d.unit, g: d.g }]).filter(x => !(x.g > 0 && Portion.isWeight(x.u))).sort((a, b) => (b.u === d.unit) - (a.u === d.unit)).slice(0, 3);
  const opts = nats.map(x => ['nat:' + x.u, cap(plural(x.u, 2)), x]); if (d.g > 0) opts.push(['wt', wtU() === 'g' ? 'Grams' : 'Ounces']);
  const curV = cur.mode === 'nat' ? 'nat:' + d.unit : cur.mode;
  opts.forEach(([v, t, x]) => {
    const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span');
    r.type = 'radio'; r.name = 'miUnit'; r.value = v; r.checked = v === curV; s.textContent = t;
    r.onchange = () => { if (!r.checked) return;
      if (x){ if (x.u !== d.unit && x.g > 0 && d.g > 0){ const f = x.g / d.g; d.qty = d.qty / f; d.q0 = d.q0 / f; KS.forEach(k => { d.per[k] *= f; }); d.unit = x.u; d.g = x.g; } cur.mode = 'nat'; }   // same weight, new unit
      else cur.mode = 'wt';
      drawAmt(); setRuler(true); };
    l.append(r, s); seg.append(l);
  });
  seg.hidden = opts.length < 2;
  const tag = $('#miTag'); tag.textContent = d.src === 'usda' ? 'USDA' : d.src === 'pantry' ? 'Your pantry' : d.src === 'hall' ? hallName(d.e.hall) : d.src === 'mine' ? 'Added by you' : d.src === 'off' ? 'Open Food Facts' : d.src === 'typed' ? 'Your calories' : d.src === 'photo' ? 'From your photo' : d.src === 'ai' ? 'Estimated' : '';
  $('#miPic').outerHTML = pic(true, d).replace('class="mi-pic', 'id="miPic" class="mi-pic');
  drawNums(); drawAmt();
}
function drawAmt(){
  const d = cur.d, v = shown();
  /* an amount on the ruler's twelfths is a fraction (2/3); a weight worked out from another unit is rounded (4.9 oz) */
  const wt = cur.mode === 'wt', r = wtU() === 'g' ? 1 : 10, exact = !wt || (r === 10 && Math.abs(v * 12 - Math.round(v * 12)) < 1e-6);
  $('#miVal').textContent = Portion.amountText(exact ? v : Math.round(v * r) / r, wt ? wtU() : d.unit);
  $('#miUnit').textContent = cur.mode === 'nat' ? plural(d.unit, +fmt(v)) : wtU();
  $('#miMinus').disabled = !(v > 0); $('#miDone').disabled = !(v > 0);   // the ruler starts at 0, but nothing is saved as 0
  /* the same amount in the other unit; never the unit already shown above it */
  const other = cur.mode === 'wt' && d.unit === wtU() ? (d.units || []).find(x => x.g > 0 && !Portion.isWeight(x.u)) : { u: d.unit, g: d.g };
  const otherQty = other && d.g > 0 ? Math.round(d.qty * d.g / other.g * 100) / 100 : 0;
  $('#miEq').textContent = !otherQty ? '' : '= ' + (cur.mode === 'nat' ? weightOf(d.g, d.qty) : `${Portion.amountText(otherQty, other.u)} ${plural(other.u, otherQty)}`);
  drawNums(); drawIng();
}
function setAmt(v){
  const st = stepOf(); v = Math.max(0, st === 1 ? Math.round(v) : Math.round(v * 12) / 12);
  cur.d.qty = fromShown(v); drawAmt();
}
holdRepeat($('#miMinus'), () => { if (!cur) return; setAmt(shown() - stepOf()); setRuler(false, true); if (window.fx) fx.tick(); });
holdRepeat($('#miPlus'), () => { if (!cur) return; setAmt(shown() + stepOf()); setRuler(false, true); if (window.fx) fx.tick(); });

/* the ruler: a native sideways scroller (momentum and easing come for free), one tick per step, the centre tick is
   the value. The spacers and placement are the shared rulerTrack (js/ruler.js). */
const TICK = 12, track = rulerTrack($('#miRuler'), $('#miTicks'), TICK);
let rMax = 0;
function setRuler(rebuild, smooth){
  if (!cur) return;
  const st = stepOf(), v = shown(), need = Math.max(cur.mode === 'nat' ? 10 : wtU() === 'g' ? 500 : 32, Math.ceil(v * 2.5));
  if (rebuild || v > rMax - st * 4){
    rMax = need; const n = Math.round(rMax / st);
    /* tick i is the amount i x step, from 0 */
    track.build(n + 1, 0, i => fmt(i * st), false, st !== 1);
  }
  track.place(Math.round(v / st), smooth);
}
track.onIndex(i => { if (!cur) return; const st = stepOf(); setAmt(i * st); if (window.fx && fx.step) fx.step(); });

$('#miStar').onclick = () => {
  if (typeof favs === 'undefined') return;
  const d = cur.d;
  if (isFavD()){ favs = favs.filter(f => f.id !== d.favId); delete d.favId; }
  else { const q = d.qty || 1, e = { name: d.name, hall: d.e.hall || '', health: d.e.health, base: { qty: 1, unit: d.unit }, portion: +q.toFixed(2), simple: true }; KS.forEach(k => { e[k] = d.per[k] * q; }); const f = favFrom(e); d.favId = f.id; favs.push(f); }
  saveFavs(); if (typeof renderFavs === 'function') renderFavs();
  $('#miStar').classList.toggle('on', isFavD());
};
$('#miDel').onclick = () => {
  if (cur && cur.logged){ $('#miRmDlg').showModal(); return; }
  if (!ms) return;
  ms.items = ms.items.filter(x => x !== cur.d.item); ms.gone = null;
  if (!ms.items.length){ closeAll(); return; }
  miD.close(); draw();
};
$('#miAdjust').onclick = () => openAdjust(cur.d, 'item');
$('#miDone').onclick = () => {
  if (cur && cur.logged) return saveLogged();
  const d = cur.d, it = d.item; if (!ms || !it) return miD.close();
  ['name', 'unit', 'g', 'qty', 'q0', 'per', 'units', 'alts', 'own', 'swapped', 'e', 'favId', 'src', 'fid', 'cat'].forEach(k => { it[k] = d[k]; });
  if (cur.parts && isMade(it)){
    it.e = { ...it.e, ing: cur.parts.ing };
    /* no longer an estimate once the estimated ingredients are gone */
    if (it.src === 'ai' && !it.e.ing.some(g => g.src === 'ai')){ it.src = 'mix'; delete it.e.est; }
  }
  if (!d.favId) delete it.favId;
  miD.close(); draw();
};
miD.addEventListener('close', () => { cur = null; dropBlank(); });

/* ===== 2b. Item sheet for a logged food (Food log, history, Favorites, Logged summary) =====
   The same sheet with an editable name, Meal chips and a Date & time row; Done saves back to the food log.
   Foods made of ingredients show their ingredient rows first; the amount card scales them all. */
const entryOf = (id, k) => { const d = k ? days[k] : today(); return d && d.entries ? d.entries.find(x => x.id === id) : null; };
const ingSum = list => { const t = {}; KS.forEach(k => { t[k] = list.reduce((a, g) => a + num(g[k]), 0); }); return t; };
function openEdit(id, pending, after, k){
  const e = pending || entryOf(id, k); if (!e) return;
  const comp = !e.simple && Array.isArray(e.ing) && e.ing.length > 1;
  const portion = e.portion > 0 ? e.portion : 1, b = e.base;
  let unit = 'serving', qty = 1, g = 0, units = [];
  if (!comp){
    unit = b ? String(b.unit || 'serving') : 'serving'; qty = b ? portion * (num(b.qty) || 1) : portion;
    g = num(e.ug); units = Array.isArray(e.units) ? e.units.map(x => ({ ...x })) : [];
    const fd = e.fid && window.FoodDB && FoodDB.ready() ? FoodDB.byId(e.fid) : null;   // database foods: their own units
    if (fd && !units.length){ units = FoodDB.units(fd); const m = units.find(x => x.u === unit); if (m && !g) g = m.g; }
  }
  qty = Portion.snap(+qty.toFixed(2)) || 1;
  const per = {}; KS.forEach(x => { per[x] = num(e[x]) / qty; });
  const src = ['usda', 'off', 'pantry'].includes(e.src) ? e.src : (e.hall && e.hall !== 'none' && !e.est) ? 'hall' : e.est ? 'ai' : 'other';
  const it = { e, name: e.name, unit, g, qty, q0: qty, per, units, alts: [], own: false, swapped: false, src, fid: e.fid, cat: e.cat, favId: e.favId };
  const at = new Date(e.at || (e.id > 1e12 ? e.id : Date.now()));
  cur = { d: { ...draftOf(it), item: null }, mode: modeOf(it), logged: { e, k: k || dayKey(), pending: pending || null, after: after || null, ing: comp ? e.ing.map(x => ({ ...x })) : null,
    auto: comp && !e.ownName && !e.composed && e.src !== 'recipe' && (!!e.autoName || e.name === ingName(e.ing.map(g => g.name))) } };
  const loc = new Date(at.getTime() - at.getTimezoneOffset() * 60000).toISOString();
  $('#miDate').value = loc.slice(0, 10); $('#miTime').value = loc.slice(11, 16);
  const meal = typeof mealOf === 'function' ? mealOf(e) : (e.meal || mealFor(at));
  document.querySelectorAll('input[name=miMeal]').forEach(r => { r.checked = r.value === meal; });
  drawItem(); if (!miD.open) miD.showModal();
  miD.scrollTop = 0;
  requestAnimationFrame(() => setRuler(true));
}
window.openEdit = openEdit;
/* ingredient rows (composed foods): amounts follow the amount card; tap one to edit its numbers, x removes it */
const ING_SRC = { pantry: ' · Pantry', usda: ' · USDA', ai: ' · est.' };   // where each ingredient's numbers came from
function drawIng(){
  const box = $('#miIng'), L = cur && (cur.logged || cur.parts), list = L && L.ing;
  box.hidden = !list || cur.d.own || cur.d.swapped; box.innerHTML = '';
  if (box.hidden) return;
  const now = cur.d.qty, f = now || 1;
  list.forEach((g, i) => {
    const row = document.createElement('div'); row.className = 'mi-ingr';
    const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'mi-ingb';
    const q = Portion.snap(num(g.qty)) * now;
    bt.innerHTML = `<b>${esc(g.name || 'Ingredient')}</b><small>${q > 0 ? esc(`${Portion.amountText(q, g.unit)} ${g.unit ? plural(g.unit, q) : ''}`.trim()) + ' · ' : ''}${Math.round(num(g.kcal) * now)} kcal${ING_SRC[g.src] || ''}</small>`;
    /* tap: the ingredient's amount on the ruler (its pencil opens the Nutrition editor) */
    bt.onclick = () => {
      const q0 = Portion.snap(num(g.qty)), base = {}; KS.forEach(k => { base[k] = num(g[k]) * f; });
      const was = JSON.stringify(base);
      const part = { name: g.name || 'Ingredient', base: { qty: q0 * f || 1, unit: g.unit || 'serving' }, per: base, amt: 1 };
      openIngAmount(part, p => { if (JSON.stringify(p.per) !== was) delete g.src; KS.forEach(k => { g[k] = num(p.per[k]) * num(p.amt) / f; }); if (q0 > 0) g.qty = +(q0 * num(p.amt)).toFixed(2); reIng(); });
    };
    const x = document.createElement('button'); x.type = 'button'; x.className = 'mi-ingx'; x.innerHTML = ico('close'); x.setAttribute('aria-label', 'Remove ' + (g.name || 'ingredient'));
    x.onclick = () => { if (list.length < 2) return; list.splice(i, 1); reIng(); };
    x.disabled = list.length < 2;
    row.append(bt, x); box.append(row);
  });
}
function reIng(){
  const L = cur.logged || cur.parts, t = ingSum(L.ing); KS.forEach(k => { cur.d.per[k] = t[k]; });
  /* a food named from its ingredients keeps following them until the person types a name */
  if (L.auto){ cur.d.name = ingName(L.ing.map(g => g.name)) || cur.d.name; $('#miName').textContent = cur.d.name; }
  drawNums(); drawIng();
}
$('#miName').onclick = () => {
  if (!cur || !cur.logged) return;
  const h = $('#miName'), inp = document.createElement('input');
  inp.type = 'text'; inp.maxLength = 80; inp.className = 'mi-namein'; inp.value = cur.d.name; inp.setAttribute('aria-label', 'Food name');
  h.hidden = true; h.after(inp); inp.focus(); inp.select();
  let fin = false;
  const done = () => { if (fin) return; fin = true; const v = inp.value.trim(); if (v && cur && v !== cur.d.name){ cur.d.name = v.slice(0, 80); cur.logged.auto = false; cur.logged.named = true; } inp.remove(); h.hidden = false; if (cur) h.textContent = cur.d.name; };
  inp.onblur = done; inp.onkeydown = ev => { if (ev.key === 'Enter'){ ev.preventDefault(); done(); } };
};
function readWhenLogged(){
  const dv = /^(\d{4})-(\d{2})-(\d{2})$/.exec($('#miDate').value), tv = /^(\d{1,2}):(\d{2})/.exec($('#miTime').value);
  if (!dv || !tv) return null;
  const n = new Date(+dv[1], +dv[2] - 1, +dv[3], +tv[1], +tv[2]);
  return isNaN(n) ? null : n > new Date() ? new Date() : n;
}
function saveLogged(){
  const inp = miD.querySelector('.mi-namein'); if (inp) inp.blur();
  const L = cur.logged, d = cur.d, e = L.e;
  e.name = d.name;
  if (L.named){ e.ownName = true; delete e.autoName; }
  KS.forEach(x => { e[x] = x === 'kcal' || x === 'sodium' ? Math.round(val(d, x)) : Math.round(val(d, x) * 10) / 10; });
  if (L.ing && !d.own && !d.swapped){
    const f = d.qty || 1;
    e.ing = L.ing.map(g => { const n = { ...g }; ['qty', ...KS].forEach(x => { if (x in n) n[x] = Math.round(num(n[x]) * f * 100) / 100; }); return n; });
    delete e.portion; delete e.base; delete e.simple;
  } else {
    delete e.ing; e.simple = true; e.base = { qty: 1, unit: d.unit }; e.portion = +d.qty.toFixed(2);
    if (d.g > 0) e.ug = d.g; else delete e.ug;
    if (d.units && d.units.length) e.units = d.units.slice(0, 4); else delete e.units;
  }
  if (d.swapped){
    e.hall = d.e.hall || '';
    if (d.src === 'usda'){ e.src = 'usda'; e.fid = d.fid; e.cat = d.cat; delete e.est; } else { delete e.src; delete e.fid; delete e.cat; if (d.src === 'pantry') e.src = 'pantry'; if (d.src === 'ai') e.est = true; else delete e.est; }
  }
  if (d.own){ e.own = true; delete e.est; }
  if (d.favId) e.favId = d.favId; else delete e.favId;
  const mr = document.querySelector('input[name=miMeal]:checked'); if (mr) e.meal = mr.value;
  const when = readWhenLogged();
  if (when) e.at = when.getTime();
  if (!L.pending){
    const nk = when ? dayKey(when) : L.k;
    if (nk !== L.k && days[L.k]){
      days[L.k].entries = days[L.k].entries.filter(x => x !== e);
      (days[nk] ||= { entries: [], water: 0, adds: [] }).entries.push(e);
    }
    saveDays();
  }
  const after = L.after;
  miD.close();
  if (L.pending){ if (after) after(); return; }
  if (typeof render === 'function') render();
  if (typeof renderCal === 'function') renderCal();
}
$('#miRmNo').onclick = () => $('#miRmDlg').close();
$('#miRmYes').onclick = () => {
  $('#miRmDlg').close();
  if (!cur || !cur.logged) return;
  const L = cur.logged;
  if (!L.pending && days[L.k]){ days[L.k].entries = days[L.k].entries.filter(x => x !== L.e); saveDays(); }
  miD.close();
  if (typeof render === 'function') render();
  if (typeof renderCal === 'function') renderCal();
};

/* ===== 3. Adjust item ===== */
/* Rows come from the bundled database first (instant, offline), with the dining hall foods, the user's own foods and
   favourites ahead of the generic foods, and the AI's own other guesses after them, marked "estimated".
   "Search with AI" appears only when the database has nothing close. */
let ad = null, aSeq = 0;
const SSYS = `You find foods for a calorie tracking app. The user types a food name. Reply with ONLY a JSON object, no prose and no code fences: {"items":[{"name":"","unit":"piece","qty":1,"unit_g":0,"calories":0,"protein_g":0,"carbs_g":0,"fat_g":0}]}. Give up to 8 plausible matches, best first. unit is the food's natural unit in the singular (breast, cup, slice, piece, tbsp), unit_g what one unit weighs in grams, and the numbers are for one default serving of qty units. Round calories to whole numbers and macros to one decimal.`;
const dbAlt = fd => {   // a database food as a row: one of its natural units
  const u = FoodDB.units(fd)[0], k = u.g / 100;
  return { name: fd.name, unit: u.u, qty: 1, g: u.g, kcal: Math.round(fd.k * k), p: +(fd.p * k).toFixed(1), c: +(fd.c * k).toFixed(1), f: +(fd.f * k).toFixed(1), fib: fd.fib * k, src: 'usda', fid: fd.id, cat: fd.cat, units: FoodDB.units(fd) };
};
function openAdjust(d, from){
  ad = { d, from, ai: null, aiBusy: false };
  $('#maSub').textContent = d.name; $('#maQ').value = d.name;
  if (!maD.open) maD.showModal();
  results();
  if (window.FoodDB && !FoodDB.ready()) FoodDB.load().then(() => { if (ad) results(); }).catch(() => {});
}
function results(){
  if (!ad) return;
  const q = $('#maQ').value.trim(), seen = new Set([ad.d.name.toLowerCase()]), rows = [];
  const add = a => { const k = a.name.toLowerCase(); if (seen.has(k)) return; seen.add(k); rows.push(a); };
  if (q){
    localFoods(q).forEach(add);
    const db = window.FoodDB && FoodDB.ready() ? FoodDB.search(q, 12) : [];
    db.forEach(fd => add(dbAlt(fd)));
    ad.close = db.some(fd => FoodDB.confident(fd, q)) || db.length >= 3;
  } else ad.close = true;
  if (ad.ai) ad.ai.forEach(a => add({ ...a, src: 'ai' }));
  if (!q || q.toLowerCase() === ad.d.name.toLowerCase()) ad.d.alts.forEach(a => add({ ...a, src: a.src || 'ai' }));
  ad.rows = rows; drawAdjust();
}
function altRow(a, chosen, onPick){
  const row = document.createElement('div'); row.className = 'ma-row' + (chosen ? ' on' : ''); row.tabIndex = 0; row.setAttribute('role', 'button');
  const tag = a.src === 'ai' ? ' · estimated' : a.src === 'pantry' ? ' · Pantry' : a.src === 'hall' && a.hall ? ' · ' + hallName(a.hall) : '';
  row.innerHTML = `${pic(false, a)}<div class="ms-info"><b>${esc(a.name)}</b><small>${esc(amtLine(a.unit, a.g, a.qty, a.kcal) + tag)}</small></div><span class="ma-chk" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg></span>`;
  row.onclick = onPick; row.onkeydown = ev => { if (ev.key === 'Enter') onPick(); };
  return row;
}
function drawAdjust(){
  const box = $('#maList'), d = ad.d; box.innerHTML = '';
  box.append(altRow({ name: d.name, unit: d.unit, g: d.g, qty: d.qty, kcal: val(d, 'kcal'), fid: d.fid, cat: d.cat, src: d.src }, true, () => maD.close()));
  ad.rows.forEach(a => box.append(altRow(a, false, () => pick(a))));
  if (ad.aiBusy) for (let n = 0; n < 3; n++){ const s = document.createElement('div'); s.className = 'ma-row shim'; s.innerHTML = `${pic()}<div class="ms-info"><i></i><i></i></div>`; box.append(s); }
  const q = $('#maQ').value.trim();
  if (q && !ad.close && !ad.aiBusy && !ad.ai && aiKey()){
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ma-ai'; b.innerHTML = `${ico('describe')}<span>Search with AI for “${esc(q)}”</span>`;
    b.onclick = () => aiSearch(q); box.append(b);
  }
  if (!ad.rows.length && !ad.aiBusy && (ad.close || !aiKey())){ const p = document.createElement('p'); p.className = 'hint ma-none'; p.textContent = window.FoodDB && !FoodDB.ready() ? 'Loading foods…' : 'No other matches. Try a different name.'; box.append(p); }
}
function pick(a){
  const d = ad.d, old = { name: d.name, unit: d.unit, g: d.g, qty: d.qty, kcal: Math.round(val(d, 'kcal')), p: +val(d, 'p').toFixed(1), c: +val(d, 'c').toFixed(1), f: +val(d, 'f').toFixed(1), src: d.src, fid: d.fid, cat: d.cat, units: d.units };
  const q = a.qty > 0 ? a.qty : 1;
  let units = a.units && a.units.length ? a.units : (a.g > 0 ? [{ u: a.unit, g: a.g }] : []);
  let same = units.find(x => x.u === d.unit);
  const sameG = !same && a.g > 0 ? Portion.unitGrams(units, d.unit) : 0;   // spoons, cups and weights carry over to any food
  if (sameG > 0){ same = { u: d.unit, g: sameG }; units = [same, ...units]; }
  let qty = q, unit = a.unit, g = a.g;
  if (same && same.g > 0){ unit = same.u; g = same.g; qty = d.qty; }                                  // keep the amount when the unit exists
  else if (d.g > 0 && a.g > 0 && (a.src === 'usda' || a.src === 'pantry')){ qty = +(d.qty * d.g / a.g).toFixed(2) || q; }     // otherwise keep the weight
  const perU = { kcal: a.kcal / q, p: a.p / q, c: a.c / q, f: a.f / q, fiber: num(a.fib) / q, sugar: 0, sodium: num(a.sodium) / q }, f = (g > 0 && a.g > 0) ? g / a.g : 1;
  d.per = {}; KS.forEach(k => { d.per[k] = perU[k] * f; });
  Object.assign(d, { name: a.name, unit, g, qty, q0: qty, units, swapped: true, own: false, src: a.src === 'usda' ? 'usda' : a.src || 'ai', fid: a.fid, cat: a.cat });
  d.e = { ...d.e, hall: a.hall || (a.src === 'hall' ? d.e.hall : '') };
  if (a.src === 'usda'){ d.e.src = 'usda'; d.e.fid = a.fid; d.e.cat = a.cat; delete d.e.est; } else { delete d.e.src; delete d.e.fid; d.e.est = a.src === 'ai'; }
  d.alts = [old, ...d.alts.filter(x => x.name !== a.name)].slice(0, 8);
  maD.close();
  if (ad.from === 'item' && cur && miD.open){ cur.d = d; cur.mode = modeOf(d); drawItem(); setRuler(true); }
  else openItem(d.item, d);
}
$('#maBack').onclick = () => maD.close();
$('#maClr').onclick = () => { $('#maQ').value = ''; ad && (ad.ai = null); results(); $('#maQ').focus(); };
$('#maQ').addEventListener('input', () => { if (!ad) return; aSeq++; ad.ai = null; ad.aiBusy = false; results(); });   // instant, no AI call
async function aiSearch(q){
  const seq = ++aSeq; ad.aiBusy = true; drawAdjust();
  try {
    const raw = await callAI(SSYS, [{ type: 'text', text: q }], 1200);
    const out = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    if (seq !== aSeq || !ad) return;
    ad.ai = natOf({ alts: out.items || [] }).alts;
  } catch { if (seq !== aSeq || !ad) return; ad.ai = []; }
  ad.aiBusy = false; results();
}
/* The meal planner's pantry foods, the dining hall foods already loaded, the foods the user added and the favourites (ahead of generic foods). */
function localFoods(q){
  q = q.toLowerCase(); const out = [], seen = new Set();
  (window.yumApi ? Pantry.search(q, yumApi.pantry()) : []).map(Pantry.helping).forEach(x => { seen.add(x.name.toLowerCase()); out.push({ ...x, fib: x.fiber, src: 'pantry' }); });
  const add = (name, serving, kcal, p, c, f, src, hall) => {
    const k = String(name).toLowerCase(); if (!k.includes(q) || seen.has(k)) return; seen.add(k);
    const b = typeof parseServing === 'function' ? parseServing(serving || '') : null;
    out.push({ name, unit: b ? b.unit : 'serving', qty: b ? b.qty : 1, g: 0, kcal: Math.round(num(kcal)), p: +num(p).toFixed(1), c: +num(c).toFixed(1), f: +num(f).toFixed(1), src, hall });
  };
  Object.entries(typeof menus === 'object' ? menus : {}).forEach(([h, m]) => m && m.data && Object.values(m.data.meals || {}).flat().forEach(i => add(i.name, i.serving, i.cal, i.p, i.c, i.f, 'hall', h)));
  (window.myFoods ? myFoods() : []).forEach(i => add(i.name, i.serving, i.cal, i.p, i.c, i.f, 'mine'));
  (typeof favs !== 'undefined' ? favs : []).forEach(i => add(i.name, '', i.kcal, i.p, i.c, i.f, i.fid ? 'usda' : 'fav', i.hall));
  return out.slice(0, 6);
}
maD.addEventListener('close', () => { aSeq++; ad = null; dropBlank(); });

/* Dragging a sheet down to close it is shared by every sheet: js/sheetdrag.js */

window.openMeal = openMeal;
window.mealState = () => ms;
window.mealReopen = () => { if (ms && ms.items.length && !msD.open){ ms.adding = false; ms.dismissed = false; msD.showModal(); draw(); } };
window.mealDrop = () => { ms = null; };
})();
