/* ---------- Shared helpers: dining hall pickers and macro goals (the Settings pages live in js/setpages.js) ---------- */
function whereOpts(sel, placeholder, school){
  sel.innerHTML = ''; sel.add(new Option(placeholder, '')); sel.add(new Option('Not at a dining hall', 'none'));
  ((SCHOOLS[school] || {}).halls || []).forEach(h => sel.add(new Option(h.name, h.id)));
}
function resetWhere(){
  $('#where').value = (profile && profile.defWhere) || '';
  $('#where').dataset.touched = '';
  if (typeof guessHall === 'function') guessHall(true);
}
function fillWhere(){
  const sc = schoolOf(profile);
  whereOpts($('#where'), 'Where did you eat?', sc); whereOpts($('#edWhere'), '(no data)', sc);
  $('#whereBox').hidden = !asks(); resetWhere();
}
const fmt = x => Math.round(x).toLocaleString();

/* ---------- Macro goals ---------- */
const MACN = { p: 'Protein', c: 'Carbs', f: 'Fat', fiber: 'Fiber', sugar: 'Sugar' };
const PCTREC = { p: 25, c: 45, f: 30, sugar: 10 }, KPG = { p: 4, c: 4, f: 9, sugar: 4 };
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
