/* ---------- Phase 2: "Add food" to the local dining hall database ----------
   Three ways: Nutrition info, Photo (AI), Describe (AI). Saved on this device only (plate.myFoods),
   shown in the ticked halls under every ticked meal and its station, tagged "Added by you". Every day foods stay until edited or deleted; Just today foods drop off at midnight. */
(function(){
const AFSYS = `You read nutrition for one food inside a calorie tracking app. The user sends a photo of a food or of its nutrition label, or describes a food. Reply with ONLY a JSON object, no prose and no code fences: {"name":"short food name","serving":"1 each","calories":0,"protein_g":0,"carbs_g":0,"fat_g":0,"fiber_g":0,"sugar_g":0}. serving is the amount the numbers are for, as a number plus a unit (for example "4 oz", "1 cup" or "4 pieces"). If a nutrition label is visible, copy its serving size and per-serving numbers exactly. Otherwise estimate realistic numbers for the amount described or shown, and use that amount as the serving. If there is no food, return {"name":"","serving":"","calories":0}.`;
/* "Just today" foods drop off the menu lists at midnight (logged meals and favourites keep their own copies). */
const all = () => { const l = store.get('plate.myFoods', []), k = dayKey(), keep = l.filter(f => f.often !== 'today' || f.day === k); if (keep.length !== l.length) store.set('plate.myFoods', keep); return keep; };
window.myFoods = () => all().map(f => ({ ...f, mine: true }));
window.deleteMyFood = id => {
  store.set('plate.myFoods', all().filter(f => f.id !== id));
  favs = favs.filter(f => !(f.mine && f.menuKey && f.myId === id)); saveFavs();
};

const dlg = $('#afDlg');
const HALLS = ['the-y', 'south-campus', '251-north'];
const ticked = n => [...document.querySelectorAll(`input[name=${n}]:checked`)].map(x => x.value);
/* at least one hall and one meal stay ticked: unticking the last one is undone */
['afHall', 'afMeal'].forEach(n => document.querySelectorAll(`input[name=${n}]`).forEach(x => x.addEventListener('change', () => { if (!ticked(n).length) x.checked = true; if (n === 'afHall') stationList(); })));
let stEdit = null;
/* the stations of every ticked hall, plus Other */
async function stationList(){
  const f = stEdit, keep = $('#afStation').value;
  const ms = await Promise.all(ticked('afHall').map(h => loadMenu(h).catch(() => null)));
  const fromMenus = ms.flatMap(m => Object.values((m && m.meals) || {}).flat().map(i => i.station));
  const sts = [...new Set([...fromMenus, ...(f && f.station && f.station !== 'Added by you' ? [f.station] : [])])].filter(x => x && x !== 'Other').sort((a, b) => a.localeCompare(b));
  const sel = $('#afStation'); sel.innerHTML = '';
  [...sts, 'Other'].forEach(x => sel.add(new Option(x, x)));
  sel.value = sts.includes(keep) ? keep : f && f.station && sts.includes(f.station) ? f.station : 'Other';
}
let editId = null, est = false, img = null;
const mode = () => (document.querySelector('input[name=afMode]:checked') || {}).value || 'info';
const F = [['name', '#afName'], ['serving', '#afServ'], ['cal', '#afKcal'], ['p', '#afP'], ['c', '#afC'], ['f', '#afF'], ['fiber', '#afFi'], ['sugar', '#afSu']];
function fill(v){ F.forEach(([k, s]) => { $(s).value = v[k] == null || v[k] === '' ? '' : (typeof v[k] === 'number' ? Math.round(v[k] * 10) / 10 : v[k]); }); }
function sync(){
  const m = mode(), ai = m !== 'info', none = ai && !aiKey();
  $('#afAI').hidden = !ai;
  $('#afPhotoBox').hidden = m !== 'photo' || none;
  $('#afDescBox').hidden = m !== 'describe' || none;
  $('#afEst').hidden = none;
  $('#afForm').hidden = ai && !est;
  $('#afSave').hidden = ai && !est;
  $('#afEstNote').hidden = !est;
  $('#afErr').textContent = '';
  const k = $('#afKey'); k.innerHTML = ''; k.hidden = !none;
  if (none){
    const p = document.createElement('p'); p.textContent = 'Add an API key to use this';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn'; b.textContent = 'How to get a free key';
    b.onclick = () => { dlg.close(); const d = $('#dhDlg'); if (d.open) d.close(); openSetup('key'); };
    k.append(p, b);
  }
  $('#afEst').disabled = m === 'photo' ? !img : !$('#afDesc').value.trim();
}
document.querySelectorAll('input[name=afMode]').forEach(r => r.onchange = () => { est = false; $('#afAIStatus').textContent = ''; if (r.value === 'info') fill({}); sync(); if (r.value === 'describe' && aiKey()) $('#afDesc').focus(); });
$('#afDesc').addEventListener('input', sync);
$('#afPick').onclick = () => $('#afFile').click();
$('#afFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { img = await shrink(f); $('#afImg').src = img; $('#afImg').hidden = false; est = false; sync(); }
  catch (err) { $('#afAIStatus').textContent = err.message; }
};
$('#afEst').onclick = async () => {
  const b = $('#afEst'); b.disabled = true; $('#afAIStatus').textContent = 'Estimating…';
  try {
    const content = [];
    if (mode() === 'photo') content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.split(',')[1] } });
    content.push({ type: 'text', text: mode() === 'photo' ? 'Read or estimate this food.' : `Food: ${$('#afDesc').value.trim()}` });
    const raw = await callAI(AFSYS, content, 400), o = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    if (!o.name) throw new Error('I couldn’t find a food in that. Try again.');
    fill({ name: String(o.name).slice(0, 60), serving: String(o.serving || '1 serving').slice(0, 30), cal: Math.round(num(o.calories)), p: num(o.protein_g), c: num(o.carbs_g), f: num(o.fat_g), fiber: num(o.fiber_g) || '', sugar: num(o.sugar_g) || '' });
    est = true; $('#afAIStatus').textContent = ''; sync();
  } catch (err) { $('#afAIStatus').textContent = err instanceof SyntaxError ? 'Got a confusing reply. Try again.' : err.message; }
  finally { b.disabled = false; }
};
$('#afSave').onclick = () => {
  const name = $('#afName').value.trim().slice(0, 60), cal = Math.round(+$('#afKcal').value);
  if (!name) return $('#afErr').textContent = 'Give the food a name.';
  if (!ticked('afHall').length) return $('#afErr').textContent = 'Tick at least one hall.';
  if (!ticked('afMeal').length) return $('#afErr').textContent = 'Tick at least one meal.';
  if (!($('#afKcal').value !== '' && cal >= 0 && cal <= 5000)) return $('#afErr').textContent = 'Enter calories between 0 and 5,000.';
  const list = all(), old = editId && list.find(f => f.id === editId);
  const food = { id: old ? old.id : 'm' + Date.now(), name, serving: $('#afServ').value.trim().slice(0, 30) || '1 serving', cal,
    p: num($('#afP').value), c: num($('#afC').value), f: num($('#afF').value), fiber: num($('#afFi').value), sugar: num($('#afSu').value), sodium: 0,
    est: old ? !!(old.est || est) : est,
    halls: ticked('afHall'), meals: ticked('afMeal'), station: $('#afStation').value || 'Other',
    often: (document.querySelector('input[name=afOften]:checked') || {}).value === 'today' ? 'today' : 'daily', day: dayKey() };
  if (old) list[list.indexOf(old)] = food; else list.push(food);
  store.set('plate.myFoods', list);
  dlg.close();
  if (window.dhApi){ dhApi.toast(old ? `Saved ${name}` : food.often === 'today' ? `Added ${name} for today` : `Added ${name}`); dhApi.redraw(); }
};
window.openAddFood = id => {
  const f = id ? all().find(x => x.id === id) : null;
  editId = f ? f.id : null; est = false; img = null;
  $('#afTitle').textContent = f ? 'Edit food' : 'Add food';
  document.querySelectorAll('input[name=afMode]').forEach(r => r.checked = r.value === 'info');
  $('#afModes').hidden = !!f;
  /* Where it goes: meal, the hall's stations plus Other, and how often. */
  /* foods saved before halls and meals could be ticked show in all three halls under their one meal */
  const ml = (m => m === 'Snack' ? 'Dinner' : m)(mealFor(new Date())), here = window.dhApi && dhApi.hall ? dhApi.hall() : null;
  const meals = f ? (Array.isArray(f.meals) && f.meals.length ? f.meals : [f.meal || ml]) : [ml];
  const halls = f ? (Array.isArray(f.halls) && f.halls.length ? f.halls : HALLS) : [HALLS.includes(here) ? here : HALLS[0]];
  document.querySelectorAll('input[name=afMeal]').forEach(r => r.checked = meals.includes(r.value));
  document.querySelectorAll('input[name=afHall]').forEach(r => r.checked = halls.includes(r.value));
  document.querySelectorAll('input[name=afOften]').forEach(r => r.checked = r.value === (f && f.often === 'today' ? 'today' : 'daily'));
  stEdit = f; $('#afStation').value = ''; stationList();
  fill(f || {}); $('#afDesc').value = ''; $('#afImg').hidden = true; $('#afAIStatus').textContent = '';
  sync(); dlg.showModal();
};
})();
