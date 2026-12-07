/* ---------- Water: a scale made of the user's main container ----------
   profile.mainCup = { type, name, oz }       the container the Home card is drawn with (16 oz bottle by default)
   profile.containers = [{ id, name, oz }]    optional secondary containers, shown only as chips in the Water intake sheet
   day.cups = [oz, ...]                       each icon's own level; day.over = water past the last icon
   day.water = total oz (drinks only), day.adds = snapshots for "Undo last water" */
const CUP_TYPES = ['bottle', 'cup', 'mug', 'glass'];
const CUP_NAMES = { bottle: 'Bottle', cup: 'Cup', mug: 'Mug', glass: 'Glass' };
const DEF_MAIN = { type: 'bottle', name: 'Bottle', oz: 16 };
const MAX_CONTAINERS = 6, MAX_ICONS = 15, CUPS_PER_ROW = 5;   // rows of up to 5, at most three rows
/* About half an ounce per pound of body weight, kept between 40 and 160 oz; 64 oz when weight is unknown. */
const waterRecOz = lb => lb >= 60 ? Math.min(160, Math.max(40, Math.round(lb * 0.5))) : 64;
const ozText = v => +(+v).toFixed(1);
const r1 = v => Math.round(v * 10) / 10;
const cupLine = c => `${c.name}: ${ozText(c.oz)} oz`;

const mainCupOf = p => (p && p.mainCup && num(p.mainCup.oz) > 0 ? p.mainCup : DEF_MAIN);
const extraCupsOf = p => (p && p.mainCup && Array.isArray(p.containers) ? p.containers : []);
/* Older versions kept one list of containers (the first one drew the card) and counted water from food.
   The untouched old default list becomes the 16 oz bottle; a list the user edited keeps its first container as the main one. */
const guessType = n => /mug|coffee|tea/i.test(n) ? 'mug' : /glass/i.test(n) ? 'glass' : /cup/i.test(n) ? 'cup' : 'bottle';
function migrateWater(){
  if (profile && !profile.mainCup){
    const old = Array.isArray(profile.containers) ? profile.containers.filter(c => c && num(c.oz) > 0) : [];
    const untouched = !old.length || old.map(c => `${c.name}:${c.oz}`).join('|') === 'Cup:12|Mug:16|Bottle:32';
    profile.mainCup = untouched ? Object.assign({}, DEF_MAIN) : { type: guessType(old[0].name), name: old[0].name || 'Bottle', oz: num(old[0].oz) };
    profile.containers = untouched ? [] : old.slice(1);
  }
  if (profile && 'drinksOnly' in profile) delete profile.drinksOnly;
  if (profile) store.set('plate.profile', profile);
  /* Food no longer counts as water: drop stored food-water values. */
  let dirty = false;
  Object.values(days).forEach(d => (d.entries || []).forEach(e => { if ('water' in e){ delete e.water; dirty = true; } }));
  if (store.get('plate.favs', []).some(f => 'water' in f)) store.set('plate.favs', store.get('plate.favs', []).map(f => { const x = Object.assign({}, f); delete x.water; return x; }));
  if (dirty) saveDays();
}

/* Drinks only. */
function waterTotals(d){ const total = num(d && d.water); return { drinks: total, total }; }

const cupSize = () => Math.max(1, num(mainCupOf(profile).oz));
const cupCount = () => Math.min(MAX_ICONS, Math.max(1, Math.ceil((profile.waterGoal || 64) / cupSize())));
/* Make the day's icons match the current container and goal. If either changed, the total is poured in again from the first icon. */
function cupState(d){
  const n = cupCount(), s = cupSize();
  if (!Array.isArray(d.cups) || d.cups.length !== n || d.cupOz !== s){
    let t = num(d.water); d.cups = [];
    for (let i = 0; i < n; i++){ const v = Math.min(s, Math.max(0, t)); d.cups.push(r1(v)); t -= v; }
    d.over = r1(Math.max(0, t)); d.cupOz = s;
  }
  return d;
}
const undoable = d => (Array.isArray(d.adds) ? d.adds : []).filter(a => a && typeof a === 'object');
const canUndoWater = () => undoable(today()).length > 0;
function snapWater(d){ d.adds = undoable(d).concat([{ cups: d.cups.slice(), over: num(d.over), oz: d.cupOz }]).slice(-30); }
function setWater(d){ d.water = r1(d.cups.reduce((a, v) => a + v, 0) + num(d.over)); saveDays(); render(); }
/* Sound and haptics when water goes in: a pop, or the chime when it reaches the day's goal. */
function waterFx(before, after){
  if (!window.fx || !(after > before)) return;
  const goal = (profile && profile.waterGoal) || 64;
  before < goal && after >= goal ? fx.chime() : fx.pop();
}

/* A typed amount or a secondary container fills the first icon that isn't full and spills into the next. */
function addWater(oz){
  oz = ozText(oz); if (!(oz > 0)) return;
  const d = cupState(today()), s = d.cupOz; snapWater(d);
  let left = oz;
  for (let i = 0; i < d.cups.length && left > 0; i++){ const take = Math.min(s - d.cups[i], left); if (take > 0){ d.cups[i] = r1(d.cups[i] + take); left = r1(left - take); } }
  d.over = r1(num(d.over) + left);
  const before = num(d.water);
  setWater(d); waterFx(before, d.water);
}
/* Tapping an empty icon fills it with one container; tapping one with any water in it empties it. */
function tapCup(i){
  const d = cupState(today()); snapWater(d);
  d.cups[i] = d.cups[i] > 0 ? 0 : d.cupOz;
  const before = num(d.water);
  setWater(d); waterFx(before, d.water);
}
/* Replace today's total with the true amount (0 resets the day). Poured in again from the first icon. */
function setWaterTotal(oz){
  const d = cupState(today()); snapWater(d);
  d.water = Math.max(0, ozText(oz)); d.cups = null; cupState(d);
  setWater(d);
}
/* The "+N oz extra" chip: clears what went past the last icon. */
function clearWaterExtra(){ const d = cupState(today()); if (!(num(d.over) > 0)) return; snapWater(d); d.over = 0; setWater(d); }
function undoWater(){
  const d = today(), list = undoable(d), a = list.pop(); d.adds = list;
  if (!a) return;
  d.cups = a.cups; d.over = a.over; d.cupOz = a.oz;
  setWater(d); cupState(d);
}

/* ---------- Icons: one body shape per type, used for the outline and to clip the water ---------- */
const CUP_BODY = {
  bottle: 'M9.5 2.5h5v3l2.5 3.5v15a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9l2.5-3.5z',
  cup: 'M4 4h16l-2 21.5H6z',
  mug: 'M3.5 6h13v17.5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z',
  glass: 'M6 3h12l-1 22a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z'
};
const CUP_EXTRA = { bottle: '<path d="M9.5 5.5h5" class="cup-o"/>', mug: '<path d="M16.5 10h2a2.8 2.8 0 0 1 0 5.6h-2" class="cup-o"/>', glass: '<path d="M7.6 8h8.8" class="cup-o thin"/>', cup: '' };
const cupKind = c => (c && CUP_BODY[c.type] ? c.type : 'bottle');
const cupIcon = (type, id) => `<svg viewBox="0 0 24 28" aria-hidden="true"><defs><clipPath id="${id}"><path d="${CUP_BODY[type]}"/></clipPath></defs><g clip-path="url(#${id})"><rect x="0" y="0" width="24" height="28" class="cup-w"/></g><path d="${CUP_BODY[type]}" class="cup-o"/>${CUP_EXTRA[type]}</svg>`;

/* Home water card. The icons are kept between renders so the water can rise and fall with an animation. */
function renderWater(d){
  const t = waterTotals(d), g = profile.waterGoal || 64, c = mainCupOf(profile), type = cupKind(c);
  cupState(d);
  const s = d.cupOz, n = d.cups.length;
  $('#waterBig').textContent = volText(t.total);
  /* The footer shows only the goal (the recommended amount sits next to the goal in Settings). */
  $('#waterGoal').textContent = `Goal: ${volText(g)}`;
  const box = $('#cups'), sig = `${type}|${n}`;
  if (box.dataset.sig !== sig){
    box.innerHTML = ''; box.dataset.sig = sig;
    for (let i = 0; i < n; i++){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cup';
      b.innerHTML = cupIcon(type, 'cupc' + i);
      b.onclick = () => tapCup(i);
      box.append(b);
    }
  }
  const ov = $('#wOver'); if (ov){ ov.hidden = !(num(d.over) > 0); ov.textContent = `+${ozText(d.over)} oz extra`; ov.setAttribute('aria-label', `${ozText(d.over)} oz past your goal. Tap to clear it.`); ov.onclick = clearWaterExtra; }
  layoutCups();
  [...box.children].forEach((b, i) => {
    const lv = d.cups[i] || 0, fill = Math.max(0, Math.min(1, lv / s));
    b.querySelector('.cup-w').style.transform = `translateY(${(28 * (1 - fill)).toFixed(2)}px)`;
    b.classList.toggle('full', fill >= 1);
    b.setAttribute('aria-label', lv > 0 ? `${c.name} ${i + 1}, ${ozText(lv)} oz. Tap to empty.` : `${c.name} ${i + 1}, empty. Tap to add ${ozText(s)} oz.`);
  });
}

/* ---------- Container editor, shared by Settings and setup ----------
   state = { main: { type, name, oz }, extra: [{ id, name, oz }] }, edited in place. */
/* part: 'main' or 'extra' draws only that half (Settings pages); both by default (setup). */
function cupEditor(box, state, part){
  const m = state.main;
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  let editing = null;   // index of the secondary row being edited, or 'new'
  const draw = () => {
    box.innerHTML = '';
    /* Main container: type, name, size */
    const types = mk('div', 'cuptypes'); types.setAttribute('role', 'radiogroup'); types.setAttribute('aria-label', 'Container type');
    CUP_TYPES.forEach(k => {
      const b = mk('button', 'cuptype' + (m.type === k ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', m.type === k);
      b.innerHTML = cupIcon(k, 'ct-' + k + Math.random().toString(36).slice(2, 6)) + `<span>${CUP_NAMES[k]}</span>`;
      b.onclick = () => { if (!m.name.trim() || Object.values(CUP_NAMES).includes(m.name.trim())) m.name = CUP_NAMES[k]; m.type = k; draw(); };
      types.append(b);
    });
    const row = mk('div', 'conrow');
    const nm = mk('input'); nm.type = 'text'; nm.maxLength = 20; nm.value = m.name; nm.placeholder = 'Name'; nm.setAttribute('aria-label', 'Main container name'); nm.oninput = () => { m.name = nm.value; };
    const oz = mk('input'); oz.type = 'number'; oz.inputMode = 'decimal'; oz.min = 1; oz.max = 128; oz.value = m.oz || ''; oz.setAttribute('aria-label', 'Main container size in ounces'); oz.oninput = () => { m.oz = +oz.value; };
    row.append(nm, oz, mk('span', null, 'oz'));
    if (part !== 'extra') box.append(...(part ? [] : [mk('span', 'lbl', 'Main container'), mk('p', 'hint tight', 'The Water card on Home is drawn with this.')]), types, row);
    if (part === 'main') return;

    /* Secondary containers: optional, "Name: size" with edit and delete */
    if (!part) box.append(mk('span', 'lbl sub2', 'Other containers (optional)'), mk('p', 'hint tight', 'They show up as quick buttons when you tap + on the Water card.'));
    const list = mk('div', 'cuplist');
    state.extra.forEach((c, i) => list.append(editing === i ? editRow(c, i) : viewRow(c, i)));
    if (editing === 'new') list.append(editRow({ id: 'c' + Date.now(), name: '', oz: '' }, 'new'));
    box.append(list);
    if (editing === null && state.extra.length < MAX_CONTAINERS){
      const add = mk('button', 'rec', 'Add a container'); add.type = 'button';
      add.onclick = () => { editing = 'new'; draw(); box.querySelector('.conrow.edit input').focus(); };
      box.append(add);
    }
  };
  const icon = (d, lbl) => { const b = mk('button', 'icon sm'); b.type = 'button'; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; b.setAttribute('aria-label', lbl); return b; };
  const viewRow = (c, i) => {
    const r = mk('div', 'cuprow'); r.append(mk('span', null, cupLine(c)));
    const ed = icon('M4 20h4L19 9l-4-4L4 16z', 'Edit ' + c.name), del = icon('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', 'Delete ' + c.name);
    ed.onclick = () => { editing = i; draw(); };
    del.onclick = () => { state.extra.splice(i, 1); editing = null; draw(); };
    if (editing !== null){ ed.disabled = del.disabled = true; }
    const btns = mk('div', 'cupbtns'); btns.append(ed, del); r.append(btns); return r;
  };
  const editRow = (c, i) => {
    const r = mk('div', 'conrow edit');
    const nm = mk('input'); nm.type = 'text'; nm.maxLength = 20; nm.value = c.name; nm.placeholder = 'Name'; nm.setAttribute('aria-label', 'Container name');
    const oz = mk('input'); oz.type = 'number'; oz.inputMode = 'decimal'; oz.min = 1; oz.max = 128; oz.value = c.oz || ''; oz.placeholder = 'Size'; oz.setAttribute('aria-label', 'Size in ounces');
    const ok = mk('button', 'btn sm primary', 'Save'); ok.type = 'button';
    const err = mk('p', 'hint err');
    ok.onclick = () => {
      const name = nm.value.trim().slice(0, 20), v = r1(+oz.value);
      if (!name || !(v >= 1 && v <= 128)){ err.textContent = 'Give it a name and a size between 1 and 128 oz.'; r.after(err); return; }
      if (i === 'new') state.extra.push({ id: c.id, name, oz: v }); else Object.assign(state.extra[i], { name, oz: v });
      editing = null; draw();
    };
    const no = icon('M6 6l12 12M18 6L6 18', 'Cancel'); no.onclick = () => { editing = null; draw(); };
    r.append(nm, oz, mk('span', null, 'oz'), ok, no); return r;
  };
  draw();
}
const cupDraft = p => ({ main: Object.assign({}, mainCupOf(p)), extra: extraCupsOf(p).map(c => Object.assign({}, c)) });
/* Cleans the editor's state; returns { err } when something is off. */
/* Smallest main container that keeps the goal within MAX_ICONS icons. */
const minCupOz = goal => Math.ceil((goal || 64) / MAX_ICONS);
function cleanCups(st, goal){
  const m = st.main, name = String(m.name || '').trim().slice(0, 20), oz = r1(num(m.oz));
  if (!name || !(oz >= 1 && oz <= 128)) return { err: 'Give your main water container a name and a size between 1 and 128 oz.' };
  if (goal && Math.ceil(goal / oz) > MAX_ICONS) return { err: `Pick a container of at least ${minCupOz(goal)} oz.` };
  return { main: { type: CUP_BODY[m.type] ? m.type : 'bottle', name, oz }, extra: st.extra.filter(c => c.name && c.oz >= 1).slice(0, MAX_CONTAINERS) };
}

/* Rows of up to 5 icons. With 5 or fewer the row fills the card edge to edge (fewer icons are bigger); with more, every
   icon is the size of a full row of 5 and the extra rows start at the left edge. Icon height is capped at about 120px
   (a capped single row is centred). */
const CUP_H_MAX = 120, CUP_RATIO = 24 / 28, CUP_GAP = 8;
function layoutCups(){
  const box = $('#cups'), n = box.children.length, w = box.clientWidth;
  if (!n || !w) return;
  const cols = Math.min(n, CUPS_PER_ROW), cw = Math.min((w - (cols - 1) * CUP_GAP) / cols, CUP_H_MAX * CUP_RATIO);
  box.style.setProperty('--cupgap', CUP_GAP + 'px'); box.style.setProperty('--cupw', cw.toFixed(2) + 'px');
  box.style.justifyContent = n <= CUPS_PER_ROW ? 'center' : 'flex-start';
}
if (window.ResizeObserver) new ResizeObserver(layoutCups).observe($('#cups'));
