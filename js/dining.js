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
const STAR = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"${on ? ' class="on"' : ''}/></svg>`;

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
  $('#dhBack').setAttribute('aria-label', v === 'halls' ? 'Close' : 'Back');
  $('#dhBack').innerHTML = v === 'halls'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  $('#dhTitle').textContent = v === 'halls' ? 'Dining hall' : v === 'favs' ? 'Favorites' : short(hall);
  $('#dhStar').hidden = v === 'favs'; $('#dhAdd').hidden = v === 'favs';
  $('#dhHalls').hidden = v !== 'halls'; $('#dhHall').hidden = v !== 'hall'; $('#dhFavs').hidden = v !== 'favs';
  dlg.scrollTop = 0;
}
$('#dhBack').onclick = () => { if (view === 'halls') dlg.close(); else if (view === 'favs') { show(back); if (back === 'hall') drawHall(); } else show('halls'); };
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
  /* Foods the person added themselves show in every hall */
  const mine = (window.myFoods ? myFoods() : []).filter(i => !q || i.name.toLowerCase().includes(q));
  if (mine.length){
    any = true;
    const det = el('details', 'dh-meal'); det.open = true;
    const sum = el('summary'); sum.append(el('span', '', 'Added by you'), el('small', '', `${mine.length} item${mine.length === 1 ? '' : 's'}`));
    const card = el('div', 'dh-card'); mine.forEach(i => card.append(foodRow(i)));
    det.append(sum, card); list.append(det);
  }
  MEAL3.forEach(ml => {
    const items = q ? lists[ml].filter(i => i.name.toLowerCase().includes(q) || String(i.station || '').toLowerCase().includes(q)) : lists[ml];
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

/* ---- serving and meal type sheet ---- */
let sv = null;
function openServing(m, h){
  sv = { m, h, s: 1, b: parseServing(m.serving) };
  $('#svName').textContent = m.name;
  $('#svPer').textContent = `1 serving is ${m.serving || '1 serving'} · ${Math.round(num(m.cal))} kcal · ${short(h)}`;
  $('#svMine').hidden = !m.mine;
  const ml = mealFor(new Date());
  document.querySelectorAll('input[name=svMeal]').forEach(r => r.checked = r.value === ml);
  drawServing(); $('#svDlg').showModal();
}
function drawServing(){
  const { m, s, b } = sv;
  $('#svQty').textContent = `${fmtQty(s)} serving${s === 1 ? '' : 's'}`;
  $('#svAmt').textContent = b ? `${fmtQty(s * b.qty)} ${b.unit}` : '';
  $('#svKcal').innerHTML = `${Math.round(num(m.cal) * s).toLocaleString()}<small> kcal</small>`;
  $('#svMac').textContent = `Protein ${Math.round(num(m.p) * s)}g · Carbs ${Math.round(num(m.c) * s)}g · Fat ${Math.round(num(m.f) * s)}g`;
  $('#svMinus').disabled = s <= .25;
}
const STEPS = [.25, .5, .75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
$('#svMinus').onclick = () => { const i = STEPS.findIndex(x => x >= sv.s); sv.s = STEPS[Math.max(0, i - 1)]; drawServing(); };
$('#svPlus').onclick = () => { const i = STEPS.findIndex(x => x > sv.s); sv.s = i < 0 ? sv.s : STEPS[i]; drawServing(); };
function entryFrom(m, h, s, meal){
  const b = parseServing(m.serving);
  return { id: Date.now(), name: String(m.name).slice(0, 80), kcal: Math.round(num(m.cal) * s), p: num(m.p) * s, c: num(m.c) * s, f: num(m.f) * s,
    fiber: num(m.fiber) * s, sugar: num(m.sugar) * s, sodium: num(m.sodium) * s, portion: s, simple: true, ...(b ? { base: b } : {}), meal, hall: h, src: m.mine ? 'mine' : 'menu' };
}
$('#svLog').onclick = () => {
  const meal = (document.querySelector('input[name=svMeal]:checked') || {}).value || mealFor(new Date());
  const e = entryFrom(sv.m, sv.h, sv.s, meal);
  $('#svDlg').close(); logOne(e);
};

/* Log and stay on the page, so several foods from one meal are quick to add. */
function logOne(e, label){
  if (activeDay && activeDay > dayKey()) selectDay(dayKey());   // future days are view only
  commitLog([e], 0, `Logged ${e.name}.`);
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
  $('#dhToast').hidden = true;
  show('halls'); drawHalls(); dlg.showModal();
}
window.openDining = openDining;
$('#svEdit').onclick = () => { const id = sv.m.id; $('#svDlg').close(); openAddFood(id); };
$('#svDel').onclick = () => { const id = sv.m.id; $('#svDlg').close(); deleteMyFood(id); toast('Deleted'); drawList(); };
$('#dhAdd').onclick = () => { if (window.openAddFood) openAddFood(); };
dlg.addEventListener('close', () => { if (window.dhCheck) dhCheck.run(); });
window.dhApi = { hall: () => hall, logOne, toast, redraw: () => { if (view === 'hall' && menuData) drawList(); }, short, el };
})();
