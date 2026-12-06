/* ---------- Settings ---------- */
const dlg = $('#settings');
THEMES && Object.entries(THEMES).forEach(([id, t]) => $('#sTheme').add(new Option(t.name, id)));
function whereOpts(sel, placeholder, school){
  sel.innerHTML = ''; sel.add(new Option(placeholder, '')); sel.add(new Option('Not at a dining hall', 'none'));
  ((SCHOOLS[school] || {}).halls || []).forEach(h => sel.add(new Option(h.name, h.id)));
}
function resetWhere(){
  $('#where').value = (profile && profile.defWhere) || '';
  $('#where').dataset.touched = '';
  if (typeof guessHall === 'function') guessHall(true);
}
function syncDef(){
  const sc = $('#sSchool').value, cur = $('#sDefWhere').value;
  $('#defWhereField').hidden = !sc; $('#geoRow').hidden = !sc;
  whereOpts($('#sDefWhere'), 'None (choose each time)', sc);
  $('#sDefWhere').value = [...$('#sDefWhere').options].some(o => o.value === cur) ? cur : '';
}
$('#sSchool').addEventListener('change', syncDef);
function fillWhere(){
  const sc = schoolOf(profile);
  whereOpts($('#where'), 'Where did you eat?', sc); whereOpts($('#edWhere'), '(no data)', sc);
  $('#whereBox').hidden = !asks(); resetWhere();
}

let provCur = 'gemini', provVals = {}, consDraft = null;
function showProv(){
  const g = provCur === 'gemini', v = provVals[provCur] || {};
  $('#sKey').value = v.key || ''; $('#sModel').value = v.model || ''; $('#sModel').placeholder = DEF_MODEL[provCur];
  $('#keyLbl').textContent = g ? 'Gemini API key' : 'Anthropic API key'; $('#sKey').placeholder = g ? 'AIza…' : 'sk-ant-…';
  $('#keyHint').textContent = g ? 'Free key at aistudio.google.com/apikey. On the free tier Google may use what you send to improve its products.' : 'Paid. Get a key at console.anthropic.com.';
}
function syncProv(){
  provVals[provCur] = { key: $('#sKey').value.trim(), model: $('#sModel').value.trim() };
  provCur = $('#sProv').value; showProv();
}
$('#sProv').addEventListener('change', syncProv);
$('#sFastOn').addEventListener('change', e => { $('#sFastHoursBox').hidden = !e.target.checked; });
/* Fast length chips: 12h, 16h, 18h, or Custom with a number of hours. */
function setFastLen(mode){
  document.querySelectorAll('#sFastLen .schip').forEach(b => { const on = b.dataset.h === String(mode); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  $('#sFastCustom').hidden = mode !== 'custom';
  if (mode !== 'custom') $('#sFastHours').value = mode;
}
document.querySelectorAll('#sFastLen .schip').forEach(b => b.onclick = () => { const m = b.dataset.h === 'custom' ? 'custom' : +b.dataset.h; setFastLen(m); if (m === 'custom') $('#sFastHours').focus(); });
$('#sFastDaily').addEventListener('change', e => { $('#sFastTimes').hidden = !e.target.checked; });
/* Skip tonight and Delete current fast act right away (they are about tonight, not saved settings). */
function syncFastNow(){
  const on = fastOn(), w = on && dailyWin(), f = on && curFast();
  $('#sSkipNight').hidden = !w; $('#sSkipNight').textContent = w && skippedTonight() ? 'Don’t skip tonight' : 'Skip tonight';
  $('#sDelFast').hidden = !f;
  $('#sFastNow').hidden = !w && !f;
}
$('#sSkipNight').onclick = () => { skipTonight(skippedTonight()); syncFastNow(); };
$('#sDelFast').onclick = () => { deleteFast(); syncFastNow(); };

function openSettings(){
  const p = profile || { name:'', calGoal:2000, waterGoal:64, school:'umd', theme:'lavender', provider:'gemini', keyG:'', modelG:'', keyA:'', modelA:'' };
  $('#sName').value = p.name; $('#sCal').value = p.calGoal; $('#sWater').value = p.waterGoal;
  $('#sSchool').value = schoolOf(p); syncDef(); $('#sDefWhere').value = p.defWhere || ''; $('#sGeo').checked = p.geo !== false; $('#sLocSc').value = p.locShortcut || ''; $('#geoHint').textContent = ''; $('#sTheme').value = p.theme; $('#sLight').checked = !!p.light; provVals = { gemini: { key: p.keyG || '', model: p.modelG || '' }, anthropic: { key: p.keyA || '', model: p.modelA || '' } }; provCur = p.provider || 'gemini'; $('#sProv').value = provCur; showProv();
  $('#setTitle').textContent = profile ? 'Settings' : 'Set up Plate';
  $('#setLead').textContent = profile ? 'Everything is saved on this phone only.' : 'Pick your goals. Everything is saved on this phone only.';
  $('#cancelSet').hidden = !profile; $('#setErr').textContent = '';
  const b = p.body || {};
  $('#bAge').value = b.age || ''; $('#bFt').value = b.ft || ''; $('#bIn').value = b.inch ?? ''; $('#bLb').value = b.lb || '';
  document.querySelectorAll('input[name=sex]').forEach(r => r.checked = r.value === b.sex);
  const pet = p.pet || {}, ps = $('#sPet');
  if (!ps.options.length && window.PET_KEYS) PET_KEYS.forEach(k => ps.add(new Option(PET_NAMES[k], k)));
  ps.value = pet.species || 'fox'; $('#sPetName').value = pet.name || ''; $('#sPetPers').value = pet.personality || 'cheerful';
  if (typeof fastSettings === 'function'){ const fs = fastSettings(); $('#sFastOn').checked = !!fs.on; $('#sFastHours').value = fs.hours || 12; setFastLen(FAST_CHIPS.includes(+$('#sFastHours').value) ? +$('#sFastHours').value : 'custom'); $('#sFastHoursBox').hidden = !fs.on;
    const dw = fs.daily || {}; $('#sFastDaily').checked = !!dw.on; $('#sFastFrom').value = dw.start || '21:00'; $('#sFastTo').value = dw.end || '07:00'; $('#sFastTimes').hidden = !dw.on; syncFastNow(); }
  $('#sMode').value = p.calMode || 'own'; $('#sAddBurn').checked = !!p.addBurn; $('#sConfirm').checked = p.confirmLog !== false;
  consDraft = cupDraft(p); cupEditor($('#sCons'), consDraft);
  $('#sRerun').hidden = !profile;
  estimate(); syncDef(); loadMac(p);
  if (!dlg.open) dlg.showModal();
}
/* ---------- Calorie estimator ---------- */
let est = null;
const fmt = x => Math.round(x).toLocaleString();
function readBody(){
  return { age:+$('#bAge').value || 0, ft:+$('#bFt').value || 0, inch:+$('#bIn').value || 0, lb:+$('#bLb').value || 0,
    sex:(document.querySelector('input[name=sex]:checked') || {}).value || '' };
}
function syncMode(){
  const e = $('#sMode').value === 'est';
  $('#ownBox').hidden = e; $('#estBox').hidden = !e;
}
function estimate(){
  syncMode(); updateWaterRec();
  const b = readBody(), base = $('#bBase'), res = $('#bRes'); est = null;
  if (!(b.age >= 14 && b.age <= 100 && b.ft >= 3 && b.ft <= 8 && b.lb >= 60 && b.lb <= 700 && b.sex)){
    base.textContent = 'Fill in age, sex, height and weight to see your estimate.'; res.textContent = ''; recMac(); return;
  }
  const act = profile && profile.activity, g = (profile && profile.goal) || {}, pl = planCalories(b, act, g);
  base.textContent = `Your body burns about ${fmt(pl.bmr)} cal/day at rest. ${act ? `Being ${ACTIVITY[act.level].name.toLowerCase()}` : 'With normal daily movement'}, about ${fmt(pl.maint)} maintains your weight.`;
  const why = g.type === 'lose' ? ` to lose about ${g.pace} lb a week` : g.type === 'gain' ? ` to gain about ${g.pace} lb a week` : '';
  est = pl.target; res.textContent = `Daily goal: ${fmt(est)} cal${why}.${pl.clamped ? ` Plate doesn’t go below ${fmt(pl.floor)} cal a day for you.` : ''}`; recMac();
}
['#bAge','#bFt','#bIn','#bLb','#sMode'].forEach(s => { $(s).addEventListener('input', estimate); $(s).addEventListener('change', estimate); });
document.querySelectorAll('input[name=sex]').forEach(r => r.addEventListener('change', estimate));
function updateWaterRec(){
  const lb = +$('#bLb').value, known = lb >= 60, oz = waterRecOz(lb);
  const b = $('#waterRec'); b.textContent = `Recommended: ${oz} oz`; b.dataset.oz = oz;
  $('#waterHint').textContent = known ? 'About half an ounce per pound of body weight. Tap the recommendation to use it.' : 'A general starting point. Add your weight under “Get an estimate” for a personal number.';
}
$('#waterRec').onclick = () => { $('#sWater').value = $('#waterRec').dataset.oz; };

$('#openSettings').onclick = openSettings;
$('#cancelSet').onclick = () => { applyTheme(profile.theme, profile.light); dlg.close(); };
dlg.addEventListener('cancel', e => { if (!profile) e.preventDefault(); });
const previewTheme = () => applyTheme($('#sTheme').value, $('#sLight').checked);
$('#sTheme').onchange = previewTheme; $('#sLight').onchange = previewTheme;

$('#saveSet').onclick = () => {
  const mode = $('#sMode').value; estimate();
  const cal = mode === 'est' ? est : Math.round(+$('#sCal').value), water = Math.round(+$('#sWater').value);
  if (mode === 'est' && !est) return $('#setErr').textContent = 'Fill in age, sex, height and weight for an estimate, or choose “Put in your own”.';
  if (!(cal >= 800 && cal <= 6000)) return $('#setErr').textContent = 'Enter a daily calorie goal between 800 and 6,000.';
  if (!(water >= 16 && water <= 300)) return $('#setErr').textContent = 'Enter a water goal between 16 and 300 oz.';
  const cons = cleanCups(consDraft, water); if (cons.err) return $('#setErr').textContent = cons.err;
  stashMac();
  const macros = {}, macroPct = {}, mrec = macroRec(cal);
  for (const k in MACN){
    const m = macVals[k] || {}, v = Math.round(+m.v);
    if (m.u === '%' && PCTREC[k]){ if (v > 0 && v <= 100 && v !== PCTREC[k]) macroPct[k] = v; }
    else if (v > 0 && v <= 2000 && v !== mrec[k]) macros[k] = v;
  }
  provVals[provCur] = { key: $('#sKey').value.trim(), model: $('#sModel').value.trim() };
  profile = Object.assign({}, profile || {}, {
    name: $('#sName').value.trim().slice(0, 30), calGoal: cal, macros, macroPct, waterGoal: water,
    school: $('#sSchool').value, defWhere: $('#sSchool').value ? $('#sDefWhere').value : '', geo: $('#sGeo').checked, locShortcut: $('#sLocSc').value.trim().slice(0, 80), theme: $('#sTheme').value, light: $('#sLight').checked,
    provider: provCur, keyG: (provVals.gemini || {}).key || '', modelG: (provVals.gemini || {}).model || '', keyA: (provVals.anthropic || {}).key || '', modelA: (provVals.anthropic || {}).model || '', body: readBody(), calMode: mode, addBurn: $('#sAddBurn').checked, confirmLog: $('#sConfirm').checked, pet: Object.assign({}, profile && profile.pet, { species: $('#sPet').value || 'fox', name: $('#sPetName').value.trim().slice(0, 24), personality: $('#sPetPers').value }),
    mainCup: cons.main, containers: cons.extra
  });
  const fh = +$('#sFastHours').value;
  const oldFast = (profile.food || {}).fasting || {}, fa = $('#sFastFrom').value, fb = $('#sFastTo').value;
  const daily = dailyPatch(oldFast.daily, $('#sFastDaily').checked && !!fa && !!fb && fa !== fb, fa, fb);
  profile.food = Object.assign({}, profile.food || {}, { fasting: { on: $('#sFastOn').checked, hours: fh >= 1 && fh <= 72 ? Math.round(fh * 2) / 2 : 12, daily } }); delete profile.food.fast;
  store.set('plate.profile', profile); menus = {}; fillWhere();
  applyTheme(profile.theme, profile.light); dlg.close(); render();
};


/* ---------- Macro goals ---------- */
const MACN = { p: 'Protein', c: 'Carbs', f: 'Fat', fiber: 'Fiber', sugar: 'Sugar' };
const PCTREC = { p: 25, c: 45, f: 30, sugar: 10 }, KPG = { p: 4, c: 4, f: 9, sugar: 4 };
let macCur = 'p', macVals = {};
function macroRec(goal){
  return { p: Math.round(goal * .25 / 4), c: Math.round(goal * .45 / 4), f: Math.round(goal * .30 / 9), fiber: Math.round(goal / 1000 * 14), sugar: Math.round(goal * .10 / 4) };
}
function macroGoals(goal){
  const r = macroRec(goal), o = (profile && profile.macros) || {}, pc = (profile && profile.macroPct) || {};
  for (const k in r){
    if (PCTREC[k] && num(pc[k]) > 0) r[k] = Math.round(num(pc[k]) / 100 * goal / KPG[k]);
    else if (num(o[k]) > 0) r[k] = Math.round(num(o[k]));
  }
  return r;
}
function settingsGoal(){
  const g = $('#sMode').value === 'est' ? est : Math.round(+$('#sCal').value);
  return g >= 800 && g <= 6000 ? g : ((profile && profile.calGoal) || 2000);
}
const macUnit = k => PCTREC[k] && $('#mUnit').value === '%' ? '%' : 'g';
function recMac(){
  const k = macCur, u = macUnit(k), b = $('#macRec'), val = u === '%' ? PCTREC[k] : macroRec(settingsGoal())[k];
  b.textContent = `Recommended: ${val}${u === '%' ? '%' : ' g'}`; b.dataset.g = val; $('#mVal').placeholder = String(val);
}
function showMac(){
  const k = macCur, m = macVals[k] || { v: '', u: 'g' };
  $('#mUnit').value = PCTREC[k] ? m.u : 'g'; $('#mUnit').disabled = !PCTREC[k];
  $('#mVal').value = m.v; recMac();
}
function stashMac(){ macVals[macCur] = { v: $('#mVal').value.trim(), u: macUnit(macCur) }; }
function loadMac(p){
  macVals = {};
  for (const k in MACN){
    if (p.macroPct && p.macroPct[k]) macVals[k] = { v: String(p.macroPct[k]), u: '%' };
    else macVals[k] = { v: p.macros && p.macros[k] ? String(p.macros[k]) : '', u: 'g' };
  }
  macCur = 'p'; $('#mSel').value = 'p'; showMac();
}
$('#mSel').addEventListener('change', () => { stashMac(); macCur = $('#mSel').value; showMac(); });
$('#mVal').addEventListener('input', stashMac);
$('#mUnit').addEventListener('change', () => {
  const k = macCur, old = (macVals[k] || {}).u || 'g', nu = $('#mUnit').value, goal = settingsGoal(), n = Math.round(+$('#mVal').value);
  let v = $('#mVal').value.trim();
  if (v && n > 0 && old !== nu) v = String(nu === '%' ? Math.round(n * KPG[k] / goal * 100) : Math.round(n / 100 * goal / KPG[k]));
  macVals[k] = { v, u: nu }; showMac();
});
$('#macRec').onclick = () => { $('#mVal').value = $('#macRec').dataset.g; stashMac(); };
$('#sCal').addEventListener('input', recMac);
