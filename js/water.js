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

let waterMult = 1;
const ozText = v => +(+v).toFixed(1);
function renderWater(d){
  const t = waterTotals(d), g = profile.waterGoal || 64;
  $('#waterText').textContent = `${ozText(t.total)} of ${g} oz`;
  const dw = Math.min(100, t.drinks / g * 100);
  $('#waterBar').style.width = dw + '%';
  const fb = $('#waterFoodBar'); if (fb) fb.style.width = (t.counts ? Math.min(100 - dw, t.food / g * 100) : 0) + '%';
  const sub = [], lb = num((profile.body || {}).lb);
  if (t.food > 0) sub.push(t.counts ? `Includes about ${t.food} oz from food (rough estimate)` : `About ${t.food} oz from food, not counted`);
  sub.push(`Recommended for you: ${waterRecOz(lb)} oz`);
  const s = $('#waterSub'); if (s) s.textContent = sub.join(' · ');
  drawContainers();
  $('#undoWater').disabled = !d.adds.length;
}

const CUP_SVG = {
  cup: '<path d="M6 5h12l-1.5 15h-9z"/><path d="M6.6 10h10.8"/>',
  mug: '<path d="M5 6h11v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M16 9h2a2 2 0 0 1 0 6h-2"/>',
  bottle: '<path d="M10 2h4v3l2 3v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-3z"/><path d="M8 12h8"/>'
};
const cupKind = c => /mug|coffee|tea/i.test(c.name) ? 'mug' : (/bottle|flask|jug|nalgene|stanley|tumbler/i.test(c.name) || c.oz >= 20) ? 'bottle' : 'cup';
function drawContainers(){
  const box = $('#wCons'); if (!box) return;
  box.innerHTML = '';
  containersOf(profile).forEach(c => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wcon';
    const oz = ozText(c.oz * waterMult);
    b.setAttribute('aria-label', `Add ${oz} oz, ${waterMult === 1 ? '' : (waterMult === 2 ? 'two ' : 'half a ')}${c.name}`);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${CUP_SVG[cupKind(c)]}</svg><b></b><small></small>`;
    b.querySelector('b').textContent = c.name; b.querySelector('small').textContent = `+${oz} oz`;
    b.onclick = () => addWater(c.oz * waterMult);
    box.append(b);
  });
}
function addWater(oz){
  oz = ozText(oz); if (!(oz > 0)) return;
  const d = today(); d.water = ozText(num(d.water) + oz); d.adds.push(oz);
  waterMult = 1; syncMult(); saveDays(); render();
}
function syncMult(){ document.querySelectorAll('input[name=wMult]').forEach(r => { r.checked = +r.value === waterMult; }); }
document.querySelectorAll('input[name=wMult]').forEach(r => r.addEventListener('change', () => { waterMult = +r.value; drawContainers(); }));
$('#undoWater').onclick = () => { const d = today(), oz = d.adds.pop(); if (oz){ d.water = Math.max(0, ozText(d.water - oz)); saveDays(); render(); } };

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
