/* ---------- Favorites and ingredient helpers ---------- */
const KEYS = ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'];
const ingTotals = list => { const t = {}; KEYS.forEach(k => { t[k] = list.reduce((a, i) => a + num(i[k]), 0); }); return t; };
let favs = store.get('plate.favs', []), favEdit = false;
const saveFavs = () => store.set('plate.favs', favs);

function mapIng(it){
  const L = (Array.isArray(it.ingredients) ? it.ingredients : []).slice(0, 12).map(g => ({
    name: String(g.name || 'Ingredient').slice(0, 60), qty: num(g.qty) || 1, unit: String(g.unit || '').slice(0, 20),
    kcal: num(g.calories), p: num(g.protein_g), c: num(g.carbs_g), f: num(g.fat_g), fiber: num(g.fiber_g), sugar: num(g.sugar_g), sodium: num(g.sodium_mg)
  }));
  if (L.length < 2) return {};
  const t = ingTotals(L); t.kcal = Math.round(t.kcal);
  return { ing: L, ...t };
}

/* favorites */
function favFrom(e){
  const f = { id: 'f' + Date.now(), name: e.name }; KEYS.forEach(k => { f[k] = num(e[k]); });
  f.health = num(e.health); f.hall = e.hall || ''; if (e.portion) f.portion = e.portion; if (e.base) f.base = e.base; if (e.simple) f.simple = true; if (e.ing) f.ing = e.ing.map(i => ({ ...i })); return f;
}
const locText = h => hallName(h);
function renderFavs(){
  $('#favOpen').innerHTML = ico('star') + (favs.length ? ` Favorites (${favs.length})` : ' Favorites');
  const box = $('#favItems'); box.innerHTML = '';
  if (!favs.length){ const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'No favorites yet. Open a food and tap the star to save it here.'; box.append(p); return; }
  favs.forEach(f => {
    const row = document.createElement('div'); row.className = 'entry tap';
    const info = document.createElement('div'), s = document.createElement('strong'), m = document.createElement('small');
    s.textContent = f.name; m.textContent = `P ${Math.round(num(f.p))}g · C ${Math.round(num(f.c))}g · F ${Math.round(num(f.f))}g`; info.append(s, m);
    if (f.hall && f.hall !== 'none'){ const l = document.createElement('small'); l.textContent = 'Location: ' + locText(f.hall); info.append(l); }
    info.tabIndex = 0; info.setAttribute('role', 'button'); info.setAttribute('aria-label', 'Add ' + f.name);
    info.onkeydown = ev => { if (ev.key === 'Enter') quickAdd(f); };
    const kc = document.createElement('span'); kc.className = 'kc'; kc.textContent = Math.round(num(f.kcal));
    const del = document.createElement('button'); del.type = 'button'; del.textContent = '×'; del.setAttribute('aria-label', 'Remove ' + f.name);
    del.onclick = ev => { ev.stopPropagation(); favs = favs.filter(x => x.id !== f.id); saveFavs(); renderFavs(); };
    row.onclick = () => quickAdd(f); row.append(info, kc, del); box.append(row);
  });
}
function quickAdd(f){
  const meal = $('#favMeal').value, hall = f.hall ? f.hall : (asks() ? $('#where').value : '');
  const copy = JSON.parse(JSON.stringify(f)); delete copy.hall;
  Object.assign(copy, { id: Date.now(), meal, hall, favId: f.id });
  today().entries.push(copy); saveDays(); $('#favDlg').close(); setStatus(`Added ${f.name}.`); render();
}
$('#favOpen').onclick = () => { $('#favMeal').value = $('#meal').value; renderFavs(); $('#favDlg').showModal(); };
$('#favClose').onclick = () => $('#favDlg').close();

/* Editing a logged food is the Item sheet in its logged-food form: openEdit in js/meal.js. */
