/* ---------- Water: tap-a-container logging + water from food ---------- */
const DEF_CONTAINERS = [{ id: 'c1', name: 'Cup', oz: 12 }, { id: 'c2', name: 'Mug', oz: 16 }, { id: 'c3', name: 'Bottle', oz: 32 }];
const MAX_CONTAINERS = 6;
const containersOf = p => (p && Array.isArray(p.containers) && p.containers.length ? p.containers : DEF_CONTAINERS);
/* About half an ounce per pound of body weight, kept between 40 and 160 oz; 64 oz when weight is unknown. */
const waterRecOz = lb => lb >= 60 ? Math.min(160, Math.max(40, Math.round(lb * 0.5))) : 64;

/* Drinks are day.water (what you tap in). Food water is each entry's rough "water" estimate from the AI. */
function waterTotals(d){
  const drinks = num(d && d.water), food = Math.round(((d && d.entries) || []).reduce((a, e) => a + num(e.water), 0));
  const counts = !(profile && profile.drinksOnly);
  return { drinks, food, counts, total: drinks + (counts ? food : 0) };
}

const ozText = v => +(+v).toFixed(1);
const defCup = () => containersOf(profile)[0];
/* Home water card: big total, a grid of cups (one cup = the default container) that fill as water is logged. */
function renderWater(d){
  const t = waterTotals(d), g = profile.waterGoal || 64, c = defCup(), size = Math.max(1, num(c.oz));
  $('#waterBig').textContent = `${ozText(t.total)} oz`;
  const sub = [], lb = num((profile.body || {}).lb);
  if (t.food > 0) sub.push(t.counts ? `Includes about ${t.food} oz from food (rough estimate)` : `About ${t.food} oz from food, not counted`);
  $('#waterSub').textContent = sub.join(' · '); $('#waterSub').hidden = !sub.length;
  $('#waterGoal').textContent = `Goal: ${g} oz · Recommended ${waterRecOz(lb)} oz`;
  const n = Math.min(16, Math.max(1, Math.ceil(g / size))), box = $('#cups'); box.innerHTML = '';
  for (let i = 0; i < n; i++){
    const fill = Math.max(0, Math.min(1, t.total / size - i));
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cup' + (fill >= 1 ? ' full' : '');
    b.setAttribute('aria-label', `Add ${ozText(size)} oz, one ${c.name || 'cup'}`);
    b.innerHTML = `<svg viewBox="0 0 24 28" aria-hidden="true"><defs><clipPath id="cupc${i}"><path d="M4 4h16l-2 21H6z"/></clipPath></defs><rect x="0" y="${(28 - 24 * fill).toFixed(1)}" width="24" height="28" clip-path="url(#cupc${i})" class="cup-w"/><path d="M4 4h16l-2 21H6z" class="cup-o"/></svg>`;
    b.onclick = () => addWater(size);
    box.append(b);
  }
}
function addWater(oz){
  oz = ozText(oz); if (!(oz > 0)) return;
  const d = today(); d.water = ozText(num(d.water) + oz); d.adds.push(oz);
  saveDays(); render();
}
function undoWater(){ const d = today(), oz = d.adds.pop(); if (oz){ d.water = Math.max(0, ozText(d.water - oz)); saveDays(); render(); } }
const CUP_SVG = {
  cup: '<path d="M6 5h12l-1.5 15h-9z"/><path d="M6.6 10h10.8"/>',
  mug: '<path d="M5 6h11v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M16 9h2a2 2 0 0 1 0 6h-2"/>',
  bottle: '<path d="M10 2h4v3l2 3v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-3z"/><path d="M8 12h8"/>'
};
const cupKind = c => /mug|coffee|tea/i.test(c.name) ? 'mug' : (/bottle|flask|jug|nalgene|stanley|tumbler/i.test(c.name) || c.oz >= 20) ? 'bottle' : 'cup';

/* Container editor, shared by settings and the setup flow. Edits `list` in place. */
function consEditor(box, list){
  const draw = () => {
    box.innerHTML = '';
    list.forEach((c, i) => {
      const row = document.createElement('div'); row.className = 'conrow';
      const nm = document.createElement('input'); nm.type = 'text'; nm.maxLength = 20; nm.value = c.name; nm.placeholder = 'Name'; nm.setAttribute('aria-label', 'Container name');
      nm.oninput = () => { c.name = nm.value; };
      const oz = document.createElement('input'); oz.type = 'number'; oz.inputMode = 'decimal'; oz.min = 1; oz.max = 128; oz.value = c.oz || ''; oz.setAttribute('aria-label', 'Size in ounces');
      oz.oninput = () => { c.oz = +oz.value; };
      const u = document.createElement('span'); u.textContent = 'oz';
      const x = document.createElement('button'); x.type = 'button'; x.className = 'ing-x'; x.textContent = '×'; x.setAttribute('aria-label', 'Remove ' + (c.name || 'container'));
      x.disabled = list.length <= 1; x.onclick = () => { list.splice(i, 1); draw(); };
      row.append(nm, oz, u, x); box.append(row);
    });
    if (list.length < MAX_CONTAINERS){
      const add = document.createElement('button'); add.type = 'button'; add.className = 'rec'; add.textContent = 'Add a container';
      add.onclick = () => { list.push({ id: 'c' + Date.now(), name: '', oz: 16 }); draw(); box.querySelector('.conrow:last-of-type input').focus(); };
      box.append(add);
    }
  };
  draw();
}
/* Cleans the editor's list; returns null with a message string when something is off. */
function cleanCons(list){
  const out = list.map(c => ({ id: c.id || 'c' + Math.random().toString(36).slice(2, 8), name: String(c.name || '').trim().slice(0, 20), oz: Math.round(num(c.oz) * 10) / 10 }))
    .filter(c => c.name || c.oz);
  if (!out.length) return { err: 'Add at least one water container.' };
  const bad = out.find(c => !c.name || !(c.oz >= 1 && c.oz <= 128));
  if (bad) return { err: 'Give each container a name and a size between 1 and 128 oz.' };
  return { list: out };
}
