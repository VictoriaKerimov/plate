/* ---------- Settings (spec 11b): one scrolling page of cards ----------
   Pet, Goals, Activity, Eating preferences, UMD dining, Application, About you, Support, Other. Each row: a 40px
   lavender circle with its cartoon icon, the bold label, then its value, a switch or nothing, and a chevron when it
   opens something. Rows that need more than a switch open a bottom sheet (#sxEdit) or, for longer ones, a page that
   slides in from the right. Everything saves at once. Sheets that are also setup questions draw the setup flow's own
   screen (PAGES in js/setup.js) or are built from its pieces (chips, sliders, the container editor). */
(function(){
const D = $('#setDlg'), ST = $('#sxStack'), ED = $('#sxEdit');
let stack = [];   // [{ el, content, scroll, draw, direct }]
const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const P = () => profile || {};
const food = () => (P().food ||= {});
const body = () => (P().body ||= {});
const layout = () => window.homeLayout;
const shown = k => !(layout() && layout().hidden(k));
const setShown = (k, on) => { const L = layout(); if (L) on ? L.show(k) : L.hide(k); };
const toast = t => { if (window.homeToast) homeToast(t); };

/* Save now; Home and the open pages catch up a moment later (so typing stays smooth). */
function save(){
  store.set('plate.profile', profile);
  clearTimeout(save.t); save.t = setTimeout(() => { render(); refresh(); }, 120);
}
function refresh(){
  stack.forEach(p => { const sc = p.scroll.scrollTop; p.content.innerHTML = ''; p.draw(p.content); p.scroll.scrollTop = sc; });
}
window.settingsRefresh = () => { if (D.open) refresh(); };
/* The calorie goal follows body and pace changes when it is the estimate (not the person's own number). */
function recalc(){
  const b = body();
  if (P().calMode !== 'own' && bodyOk(b)) profile.calGoal = planCalories(b, P().activity, P().goal).target;
}

/* ---------- building blocks ---------- */
const circ = name => h('span', { class: 'sx-ic', html: ico(name) });
const chev = () => h('span', { class: 'sx-chev', html: ico('back') });
/* A row: icon, label, then a value with a chevron (tap), a switch, or nothing. */
function row(icon, label, o = {}){
  if (o.toggle){
    const inp = h('input', { type: 'checkbox', 'aria-label': label }); inp.checked = !!o.toggle.get();
    inp.onchange = () => o.toggle.set(inp.checked, inp);
    const r = h('div', { class: 'sx-row' }, circ(icon), h('span', { class: 'sx-lbl', text: label }), h('label', { class: 'sw' }, inp, h('span')));
    r.onclick = e => { if (!e.target.closest('label')){ inp.checked = !inp.checked; inp.onchange(); if (window.fx) fx.tick(); } };
    return r;
  }
  const still = !o.tap;
  const val = o.value == null ? null : Array.isArray(o.value)
    ? h('span', { class: 'sx-val two' }, ...o.value.map(v => h('span', { text: v })))
    : h('span', { class: 'sx-val', text: o.value });
  const r = h(still ? 'div' : 'button', { type: still ? null : 'button', class: 'sx-row' + (o.cls ? ' ' + o.cls : '') + (still ? ' still' : '') },
    circ(icon), h('span', { class: 'sx-lbl', text: label }), val, still || o.chev === false ? null : chev());
  if (!still) r.onclick = () => o.tap(r);
  return r;
}
const card = (label, ...rows) => h('div', { class: 'sx-card' }, label ? h('h3', { class: 'sx-clbl', text: label }) : null, ...rows.flat().filter(Boolean));
/* A row that asks for one more tap before it acts (Recalculate plan, Delete current fast, Delete all my data). */
function confirmTap(r, ask, act){
  if (!r.classList.contains('confirm')){
    r.classList.add('confirm'); r.querySelector('.sx-lbl').textContent = ask;
    clearTimeout(r._t); r._t = setTimeout(refresh, 4000); return;
  }
  clearTimeout(r._t); act();
}

/* ---------- pages ---------- */
function makePage(title, icon, draw, direct){
  const back = h('button', { type: 'button', class: 'icon sx-back', 'aria-label': 'Back', html: ico('back') });
  const content = h('div', { class: 'sx-content' });
  const top = icon ? h('div', { class: 'sx-head' }, back) : h('div', { class: 'sx-head sx-bar' }, back, h('h2', { class: 'sx-btitle', text: title }), h('span', { class: 'sx-sp' }));
  const scroll = h('div', { class: 'sx-scroll' },
    icon ? h('div', { class: 'sx-title' }, h('span', { class: 'sx-ic big', html: ico(icon) }), h('h2', { text: title })) : null,
    content);
  const el = h('section', { class: 'sx-page', 'aria-label': title }, top, scroll);
  const p = { el, content, scroll, draw, direct };
  back.onclick = pop;
  draw(content);
  return p;
}
function push(p, animate = true){
  const prev = stack[stack.length - 1];
  stack.push(p); ST.append(p.el);
  if (animate && !reduce()){ p.el.classList.add('off'); void p.el.offsetWidth; p.el.classList.remove('off'); }
  if (prev) prev.el.classList.add('under');
}
function pop(){
  const p = stack[stack.length - 1];
  if (!p) return;
  if (stack.length === 1 || p.direct){ D.close(); return; }
  stack.pop();
  stack[stack.length - 1].el.classList.remove('under');
  refresh();
  if (reduce()){ p.el.remove(); return; }
  p.el.style.transform = ''; p.el.classList.add('off');
  setTimeout(() => p.el.remove(), 260);
}
const open = (title, icon, draw) => push(makePage(title, icon, draw));
D.addEventListener('close', () => { stack = []; ST.innerHTML = ''; if (ED.open) ED.close(); });

/* Swipe from the left edge goes back, like the back arrow. */
(function edgeSwipe(){
  let sx = 0, sy = 0, dx = 0, on = false, top = null;
  ST.addEventListener('touchstart', e => {
    const t = e.touches[0]; on = false; top = null;
    if (t.clientX - ST.getBoundingClientRect().left > 24 || !stack.length) return;
    sx = t.clientX; sy = t.clientY; dx = 0; on = true; top = stack[stack.length - 1].el;
  }, { passive: true });
  ST.addEventListener('touchmove', e => {
    if (!on) return;
    const t = e.touches[0]; dx = t.clientX - sx;
    if (Math.abs(t.clientY - sy) > 30 && dx < 20){ on = false; top.style.transform = ''; return; }
    if (dx > 0){ top.style.transition = 'none'; top.style.transform = `translateX(${dx}px)`; }
  }, { passive: true });
  ST.addEventListener('touchend', () => {
    if (!on) return; on = false;
    top.style.transition = '';
    if (dx > 80) pop(); else top.style.transform = '';
  });
})();

/* ---------- bottom sheet ---------- */
let sheetDone = null;
function sheet(title, build, done, doneText){
  $('#sxEditTitle').textContent = title; $('#sxEditErr').textContent = '';
  $('#sxEditDone').textContent = doneText || 'Done';
  const b = $('#sxEditBody'); b.innerHTML = '';
  sheetDone = done || null;
  build(b, t => { $('#sxEditErr').textContent = t || ''; });
  if (!ED.open) ED.showModal();
}
$('#sxEditDone').onclick = () => {
  const err = sheetDone && sheetDone();
  if (err){ $('#sxEditErr').textContent = err; return; }
  ED.close();
};
ED.addEventListener('close', () => { sheetDone = null; refresh(); });
const label = (t, el) => h('div', { class: 'field' }, h('span', { class: 'lbl', text: t }), el);
function textIn(val, max, set, attrs = {}){
  const i = h('input', Object.assign({ type: 'text', maxlength: max, autocomplete: 'off' }, attrs)); i.value = val || '';
  i.oninput = () => set(i.value); return i;
}
function numIn(val, attrs, set){
  const i = h('input', Object.assign({ type: 'number', inputmode: 'decimal' }, attrs)); i.value = val ?? '';
  i.oninput = () => set(i.value === '' ? NaN : +i.value, i); return i;
}
/* A setup screen in a sheet: the same draw code as the setup flow, on a draft of the profile. `keep` copies the
   answers back after every change. Its title and explanations are left out (the sheet has its own title). */
function setupSheet(title, ids, keep){
  sheet(title, el => {
    S = draftFrom(profile);
    ids.forEach(id => { const pg = PAGES.find(x => x.id === id); if (pg) pg.draw(el); });
    el.querySelectorAll('.stitle, .lead, .hint').forEach(x => x.remove());
    const put = () => setTimeout(() => { keep(withDefaults(S)); save(); });
    el.addEventListener('click', put); el.addEventListener('input', put); el.addEventListener('change', put);
  });
}

/* ---------- values ---------- */
const metric = () => P().units === 'metric';
const pick = (opts, v) => ((opts.find(o => o[0] === v) || [])[1]) || '';
const heightText = b => !b.ft ? '' : metric() ? `${Math.round(heightIn(b) * 2.54)} cm` : `${b.ft}′ ${num(b.inch) || 0}″`;
const timeText = t => { const m = hhmm(t); if (!m) return ''; const d = new Date(); d.setHours(m[0], m[1], 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const provName = p => p === 'anthropic' ? 'Claude' : 'Gemini';
const lastW = () => window.lastWeight && lastWeight();
const SEXES = [['m', 'Male'], ['f', 'Female']];
const PERS = [['cheerful', 'Cheerful'], ['chill', 'Chill'], ['sassy', 'Sassy']];
const kgText = lb => `${(lb * 0.4536).toFixed(2).replace(/\.?0+$/, '')} kg`;
const paceWords = g => {
  if (!g || !g.type || g.type === 'maintain' || !(g.pace > 0)) return 'Maintain';
  return `${g.type === 'lose' ? 'Lose' : 'Gain'} ${metric() ? kgText(g.pace) : `${g.pace} lb`} a week`;
};

/* ---------- the Settings page ---------- */
function mainPage(c){
  c.append(petCard(), goalsCard(), activityCard(), eatingCard(), diningCard(), appCard(), aboutCard(), supportCard(), otherCard(),
    h('p', { class: 'sx-foot', text: 'Nutrition data: USDA FoodData Central' }));
}

/* 1. Pet card: the person's own pet, excited, on the Home scene's colours; name top-left, pencil top-right,
   four dress-up buttons along the bottom (coming later). */
function petCard(){
  const pet = P().pet || {}, name = pet.name || (window.PET_NAMES && PET_NAMES[pet.species]) || 'Your pet';
  const pen = h('button', { type: 'button', class: 'sx-pen', 'aria-label': `Edit ${name}`, html: ico('pencil') });
  pen.onclick = petSheet;
  const dress = h('div', { class: 'sx-dress' }, ...[['color', 'Color'], ['hat', 'Hat'], ['costume', 'Costume'], ['background', 'Background']].map(([k, n]) => {
    const b = h('button', { type: 'button', class: 'sx-dbtn', 'aria-label': n, html: ico(k) });
    b.onclick = () => toast('Coming later'); return b;
  }));
  return h('div', { class: 'sx-petcard', 'data-card': 'pet' },
    h('div', { class: 'sx-petart', html: window.petSVG ? petSVG(pet.species || 'fox', 'excited', name) : '' }),
    h('span', { class: 'sx-petname', text: name }), pen, dress);
}
function petSheet(){
  const pet = (profile.pet ||= { species: 'fox', name: '', personality: 'cheerful' });
  const after = () => { save(); if (window.petRefresh) petRefresh(); };
  const back = () => { setTimeout(draw); };
  const draw = () => sheet(pet.name || PET_NAMES[pet.species] || 'Your pet', el => {
    el.append(h('div', { class: 'sx-card flat' },
      row('paw', 'Animal', { value: PET_NAMES[pet.species] || '', tap: () => sheet('Animal', e2 => {
        const grid = h('div', { class: 'petgrid', role: 'radiogroup', 'aria-label': 'Animal' });
        const g = () => { grid.innerHTML = ''; PET_KEYS.forEach(k => {
          const b = h('button', { type: 'button', class: 'petpick' + (pet.species === k ? ' on' : ''), role: 'radio', 'aria-checked': String(pet.species === k), 'aria-label': PET_NAMES[k] },
            h('div', { class: 'art', html: petSVG(k, pet.species === k ? 'excited' : 'happy') }), h('span', { text: PET_NAMES[k] }));
          b.onclick = () => { pet.species = k; g(); after(); }; grid.append(b); }); };
        g(); e2.append(grid);
      }, back) }),
      row('name', 'Name', { value: pet.name || '', tap: () => sheet('Name', e2 => e2.append(textIn(pet.name, 20, v => { pet.name = v.trim().slice(0, 20) || PET_NAMES[pet.species] || ''; after(); }, { 'aria-label': 'Pet name' })), back) }),
      row('smile', 'Personality', { value: pick(PERS, pet.personality || 'cheerful'), tap: () => sheet('Personality', e2 => e2.append(chips(PERS, () => pet.personality || 'cheerful', v => { if (v){ pet.personality = v; after(); } }, { label: 'Personality' })), back) })));
  });
  draw();
}

/* 2. Goals */
function goalsCard(){
  const g = macroGoals(P().calGoal || 2000), fs = fastSettings(), w = lastW();
  return card('Goals', h('span', { 'data-card': 'goals', class: 'sx-anchor' }),
    row('target', 'Calories', { value: `${fmt(P().calGoal || 2000)} kcal`, tap: calSheet }),
    row('macros', 'Macros', { value: `${g.c}/${g.p}/${g.f} g`, tap: macroSheet }),
    row('fasting', 'Fasting', { value: fs.on ? goalText(fastHours()) : 'Off', tap: fastSheet }),
    row('water', 'Water', { value: volText(P().waterGoal || 64), tap: () => open('Water', 'water', waterPage) }),
    row('weight', 'Weight', { value: w ? massText(w.lb) : 'None', tap: () => window.openWeight && openWeight() }),
    row('pace', 'Pace', { value: paceWords(P().goal), tap: paceSheet }),
    row('smart', 'Smart plan', { toggle: { get: () => P().addBurn !== false, set: v => { profile.addBurn = v; save(); } } }),
    row('reset', 'Recalculate plan', { chev: false, cls: 'sx-act', tap: r => confirmTap(r, 'Tap again to recalculate', recalcPlan) }));
}
/* Redo the calorie, macro and water goals from the About you answers. */
function recalcPlan(){
  const b = body();
  if (!bodyOk(b)){ toast('Add your age, sex, height and weight first'); refresh(); return; }
  profile.calGoal = planCalories(b, P().activity, P().goal).target; profile.calMode = 'est';
  profile.macros = {}; profile.macroPct = {};
  const water = waterRecOz(+b.lb), r = cleanCups(cupDraft(P()), water);
  if (!r.err) profile.waterGoal = water;
  save(); toast('Plan recalculated');
}
function calSheet(){
  sheet('Calories', (el, err) => {
    const b = body(), rec = bodyOk(b) ? planCalories(b, P().activity, P().goal).target : null;
    const inp = numIn(P().calGoal, { inputmode: 'numeric', min: 800, max: 6000, 'aria-label': 'Daily calories' }, v => {
      if (!(v >= 800 && v <= 6000)) return err('Enter a goal between 800 and 6,000.'); err('');
      profile.calGoal = Math.round(v); profile.calMode = v === rec ? 'est' : 'own'; save();
    });
    el.append(label('kcal a day', inp));
    if (rec){
      const r = h('button', { type: 'button', class: 'rec', text: `Estimate from your height and weight: ${fmt(rec)}` });
      r.onclick = () => { inp.value = rec; profile.calGoal = rec; profile.calMode = 'est'; err(''); save(); };
      el.append(r);
    }
  });
}
function macroSheet(){
  sheet('Macros', el => {
    const goal = P().calGoal || 2000, rec = macroRec(goal);
    profile.macros ||= {}; profile.macroPct ||= {};
    Object.entries(MACN).forEach(([k, name]) => {
      const pct = !!(PCTREC[k] && profile.macroPct[k]);
      const unit = h('select', { 'aria-label': `${name} unit` }); unit.add(new Option('g', 'g')); if (PCTREC[k]) unit.add(new Option('%', '%'));
      unit.value = pct ? '%' : 'g'; unit.disabled = !PCTREC[k];
      const inp = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: 2000, 'aria-label': name });
      const ph = () => { inp.placeholder = String(unit.value === '%' ? PCTREC[k] : rec[k]); };
      inp.value = pct ? profile.macroPct[k] : (profile.macros[k] || ''); ph();
      const put = () => {
        const v = Math.round(+inp.value); delete profile.macros[k]; delete profile.macroPct[k];
        if (v > 0) (unit.value === '%' ? (v <= 100 ? profile.macroPct : {}) : profile.macros)[k] = v;
        save();
      };
      inp.oninput = put; unit.onchange = () => { inp.value = ''; ph(); put(); };
      el.append(h('div', { class: 'field sx-mac' }, h('span', { class: 'lbl', text: name }), h('div', { class: 'lrow' }, inp, unit)));
    });
  });
}
function fastSheet(){
  sheet('Fasting', (el, err) => {
    let mode = FAST_CHIPS.includes(fastHours()) ? fastHours() : 'custom';
    const hrs = numIn(mode === 'custom' ? fastHours() : '', { min: 1, max: 72, step: 0.5, placeholder: '12', 'aria-label': 'Hours' }, v => {
      if (!(v >= 1 && v <= 72)) return err('Enter between 1 and 72 hours.'); err(''); saveFastSettings({ hours: Math.round(v * 2) / 2 });
    });
    const custom = label('Hours', hrs); custom.hidden = mode !== 'custom';
    const len = h('div', {}, label('Fast length', chips([...FAST_CHIPS.map(n => [n, n + 'h']), ['custom', 'Custom']], () => mode, v => {
      mode = v === '' ? mode : v; custom.hidden = mode !== 'custom';
      if (mode === 'custom') hrs.focus(); else { err(''); saveFastSettings({ hours: mode }); }
    }, { label: 'Fast length' })), custom);
    len.hidden = !fastOn();
    const del = row('trash', 'Delete current fast', { chev: false, cls: 'sx-act', tap: r => confirmTap(r, 'Tap again to delete this fast', () => { deleteFast(); delBox.hidden = true; }) });
    const delBox = h('div', { class: 'sx-card flat' }, del); delBox.hidden = !(fastOn() && curFast());
    el.append(sw('Intermittent fasting', '', () => fastOn(), v => { saveFastSettings({ on: v }); if (v) setShown('fast', true); len.hidden = !v; delBox.hidden = !v || !curFast(); }), len, delBox);
  });
}
function paceSheet(){
  sheet('Pace', el => {
    const g = profile.goal = Object.assign({ type: 'maintain', pace: 0 }, P().goal || {}), b = body(), box = h('div');
    const draw = () => {
      box.innerHTML = '';
      if (g.type !== 'lose' && g.type !== 'gain') return;
      const lose = g.type === 'lose', paces = lose ? LOSE_PACES : GAIN_PACES;
      const okP = v => !lose || !bodyOk(b) || paceOk(b, P().activity || { level: 'moderate' }, v);
      if (!paces.includes(+g.pace) || !okP(+g.pace)){ g.pace = okP(0.5) && paces.includes(0.5) ? 0.5 : paces.filter(okP).slice(-1)[0] || paces[0]; recalc(); save(); }
      box.append(label('A week', chips(paces.map(v => [v, metric() ? kgText(v) : `${v} lb`, '', !okP(v)]), () => +g.pace, v => { if (v){ g.pace = v; recalc(); save(); } }, { label: 'Pace' })));
    };
    el.append(chips([['lose', 'Lose weight'], ['maintain', 'Maintain'], ['gain', 'Gain weight']], () => g.type, v => { g.type = v || 'maintain'; if (g.type === 'maintain') g.pace = 0; draw(); recalc(); save(); }, { label: 'Goal' }), box);
    draw();
  });
}
/* Water page: main container, secondary containers and daily goal (the setup flow's container editor). */
function waterPage(c){
  const m = mainCupOf(P()), ex = extraCupsOf(P());
  c.append(card('',
    row('bottle', 'Main container', { value: `${m.name}, ${volText(m.oz)}`, tap: () => cupSheet('Main container', 'main') }),
    row('cup', 'Secondary containers', { value: ex.length ? String(ex.length) : 'None', tap: () => cupSheet('Secondary containers', 'extra') }),
    row('flag', 'Daily goal', { value: volText(P().waterGoal || 64), tap: waterGoalSheet })));
}
function cupSheet(title, part){
  sheet(title, (el, err) => {
    const st = cupDraft(P()), box = h('div', { class: 'cupedit' });
    const put = () => setTimeout(() => {
      const r = cleanCups(st, P().waterGoal || 64);
      if (r.err) return err(r.err);
      err(''); profile.mainCup = r.main; profile.containers = r.extra; save();
    });
    box.addEventListener('input', put); box.addEventListener('click', put);
    cupEditor(box, st, part); el.append(box);
  });
}
function waterGoalSheet(){
  sheet('Daily goal', (el, err) => {
    const rec = waterRecOz(+body().lb);
    const put = v => {
      if (!(v >= 16 && v <= 300)) return err('Enter a goal between 16 and 300 oz.');
      const r = cleanCups(cupDraft(P()), Math.round(v)); if (r.err) return err(r.err);
      err(''); profile.waterGoal = Math.round(v); save();
    };
    const inp = numIn(P().waterGoal || 64, { inputmode: 'numeric', min: 16, max: 300, 'aria-label': 'Water goal in ounces' }, v => put(v));
    const r = h('button', { type: 'button', class: 'rec', text: `Recommended: ${rec} oz` });
    r.onclick = () => { inp.value = rec; put(rec); };
    el.append(label('oz a day', inp), r);
  });
}

/* 3. Activity */
function activityCard(){
  const a = P().activity || {}, t = P().training || {};
  return card('Activity',
    row('activity', 'Activity level', { value: (ACTIVITY[a.level] || {}).name || 'Not set', tap: () => setupSheet('Activity level', ['activity'], d => { profile.activity = d.activity; recalc(); }) }),
    row('training', 'Training plan', { value: pick(GAINS, t.type) || 'Not set', tap: () => setupSheet('Training plan', ['train1', 'train2'], d => { profile.training = d.training; }) }),
    row('thermo', 'Warm-up and cool-down', { value: 'Coming later' }));
}

/* 4. Eating preferences (the Food quality card uses Diet, Allergies, Complexity and Simplicity) */
function eatingCard(){
  const f = food(), al = (f.allergies || []).length + (f.allergyOther ? 1 : 0), dw = (fastSettings().daily || {}), win = fastOn() && dw.on;
  return card('Eating preferences', h('span', { 'data-card': 'eating', class: 'sx-anchor' }),
    row('diet', 'Diet', { value: pick(DIETS, f.diet || '') === 'No preference' || !f.diet ? 'Balanced' : pick(DIETS, f.diet), tap: () => sheet('Diet', el => el.append(chips(DIETS.map(([v, n]) => [v, v ? n : 'Balanced']), () => f.diet || '', v => { f.diet = v; save(); }, { col: true, label: 'Diet' }))) }),
    row('allergy', 'Allergies', { value: al ? String(al) : 'None', tap: () => sheet('Allergies', el => {
      f.allergies ||= [];
      el.append(chips(ALLERGENS.map(a => [a, a]), () => f.allergies, v => { f.allergies = v; save(); }, { multi: true, label: 'Allergies' }),
        label('Other', textIn(f.allergyOther, 80, v => { f.allergyOther = v.trim().slice(0, 80); save(); }, { 'aria-label': 'Other allergies' })));
    }) }),
    row('meals', 'Meals per day', { value: String(f.meals || 3), tap: mealsSheet }),
    row('snack', 'Snacks and dessert', { toggle: { get: () => (f.snacks || 'sometimes') !== 'never' || (f.dessert || 'sometimes') !== 'never', set: v => { f.snacks = f.dessert = v ? 'sometimes' : 'never'; save(); } } }),
    row('moon', 'Eating window', { value: win ? [timeText(dw.start), timeText(dw.end)] : 'Off', tap: nightSheet }),
    row('chef', 'Complexity', { value: String(f.complexity || 3), tap: () => sheet('Complexity', el => el.append(slider('Complexity', f.complexity || 3, COMPLEX, v => { f.complexity = v; save(); }))) }),
    row('quick', 'Simplicity', { value: String(f.simplicity || 3), tap: () => sheet('Simplicity', el => el.append(slider('Simplicity', f.simplicity || 3, SIMPLE, v => { f.simplicity = v; save(); }))) }));
}
function mealsSheet(){
  sheet('Meals per day', el => {
    const f = food(), out = h('b', { class: 'sx-stepn', text: String(f.meals || 3) });
    const step = d => { f.meals = Math.max(1, Math.min(6, (f.meals || 3) + d)); out.textContent = f.meals; save(); if (window.fx) fx.tick(); };
    const minus = h('button', { type: 'button', class: 'sx-step', 'aria-label': 'Fewer meals', text: '−' }), plus = h('button', { type: 'button', class: 'sx-step', 'aria-label': 'More meals', text: '+' });
    minus.onclick = () => step(-1); plus.onclick = () => step(1);
    el.append(h('div', { class: 'sx-stepper' }, minus, out, plus));
  });
}
/* The daily night window (spec 5). It belongs to fasting, so switching it on also turns fasting on. */
function nightSheet(){
  sheet('Eating window', el => {
    const dw = fastSettings().daily || {};
    let on = fastOn() && !!dw.on, a = dw.start || '21:00', b = dw.end || '07:00';
    const skipBox = h('div', { class: 'sx-card flat' });
    const drawSkip = () => { skipBox.innerHTML = ''; skipBox.hidden = !dailyWin(); if (dailyWin()) skipBox.append(row('skip', 'Skip tonight', { toggle: { get: skippedTonight, set: v => skipTonight(!v) } })); };
    const put = () => { saveFastSettings(Object.assign(on ? { on: true } : {}, { daily: dailyPatch(fastSettings().daily, on && a && b && a !== b, a, b) })); if (on) setShown('fast', true); drawSkip(); };
    const tIn = (v, set, id) => { const i = h('input', { type: 'time', id }); i.value = v; i.oninput = () => { set(i.value); put(); }; return i; };
    const times = h('div', { class: 'twotime' },
      h('div', { class: 'field' }, h('label', { for: 'sxFrom', text: 'Starts at' }), tIn(a, v => { a = v; }, 'sxFrom')),
      h('div', { class: 'field' }, h('label', { for: 'sxTo', text: 'Ends at' }), tIn(b, v => { b = v; }, 'sxTo')));
    times.hidden = !on;
    el.append(sw('Daily night window', '', () => on, v => { on = v; times.hidden = !v; put(); }), times, skipBox);
    drawSkip();
  });
}

/* 5. UMD dining: with Campus dining "None", only that row shows. */
const hallShort = id => { const n = (HALLS.find(x => x.id === id) || {}).name || ''; const m = n.match(/\(([^)]+)\)/); return m ? m[1] : n; };
function diningCard(){
  const umd = !!schoolOf(P()), halls = (SCHOOLS.umd || {}).halls || [], visits = food().visits;
  const rows = [row('dining', 'Campus dining', { value: umd ? 'UMD' : 'None', tap: () => sheet('Campus dining', el => el.append(chips([['umd', 'UMD'], ['', 'None']], () => schoolOf(P()), v => {
    profile.school = v; if (!v) profile.defWhere = ''; save(); menus = {}; fillWhere(); if (window.whereApi) whereApi.paint();
  }, { label: 'Campus dining' }))) })];
  if (umd) rows.push(
    row('home', 'Default hall', { value: hallShort(P().defWhere) || 'None', tap: () => sheet('Default hall', el => el.append(chips(halls.map(x => [x.id, hallShort(x.id)]), () => P().defWhere || '', v => { profile.defWhere = v; save(); fillWhere(); }, { col: true, label: 'Default hall' }))) }),
    row('ticket', 'Dining hall plan', { value: visits === 'unlimited' ? 'Unlimited' : visits ? `${visits} per week` : 'Not set', tap: () => sheet('Dining hall plan', el => el.append(chips(VISITS.map(([v, n]) => [v, v === 'unlimited' ? n : `${n} per week`]), () => food().visits, v => { food().visits = v === '' ? null : v; save(); }, { col: true, label: 'Dining hall plan' }))) }),
    row('pin', 'Guess hall from location', { toggle: { get: () => P().geo !== false, set: (v, inp) => {
      profile.geo = v; save();
      if (v && navigator.geolocation) navigator.geolocation.getCurrentPosition(() => {}, e => { if (e && e.code === 1){ profile.geo = false; inp.checked = false; save(); } }, { enableHighAccuracy: false, timeout: 8000 });
    } } }),
    row('shortcut', 'Location shortcut', { value: P().locShortcut || '', tap: () => sheet('Location shortcut', el => {
      el.append(textIn(P().locShortcut, 80, v => { profile.locShortcut = v.trim().slice(0, 80); save(); }, { autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', placeholder: 'Shortcut name', 'aria-label': 'Location shortcut name' }),
        h('div', { class: 'sx-card flat' }, row('describe', 'How to make it', { tap: () => $('#locGuideDlg').showModal() })));
    }) }),
    row('book', 'My recipes', { value: String(store.get('plate.recipes', []).length), tap: () => open('My recipes', 'book', recipesPage) }),
    row('bookmark', 'Saved versions', { value: String(Object.keys(store.get('plate.dishMine', {})).length), tap: () => open('Saved versions', 'bookmark', versionsPage) }));
  return card('UMD dining', ...rows);
}
function recipesPage(c){
  const l = store.get('plate.recipes', []);
  if (!l.length){ c.append(h('p', { class: 'sx-empty', text: 'No recipes yet' })); return; }
  c.append(card('', ...l.map(r => row('book', r.name, { value: r.all ? 'All halls' : hallShort(r.hall), chev: false, cls: 'sx-act', tap: el => confirmTap(el, `Tap again to delete ${r.name}`, () => {
    store.set('plate.recipes', store.get('plate.recipes', []).filter(x => x.id !== r.id));
    if (typeof favs !== 'undefined'){ favs = favs.filter(f => f.recipeId !== r.id); saveFavs(); }
    refresh();
  }) }))));
}
/* Dishes saved with "Save my version": each can be reset to the hall's original. */
function versionsPage(c){
  const all = store.get('plate.dishMine', {}), keys = Object.keys(all);
  if (!keys.length){ c.append(h('p', { class: 'sx-empty', text: 'No saved versions yet' })); return; }
  c.append(card('', ...keys.map(k => {
    const i = k.indexOf('|'), hall = k.slice(0, i), name = k.slice(i + 1).split('|')[0] || 'Dish';
    return row('bookmark', name, { value: hallShort(hall), chev: false, cls: 'sx-act', tap: el => confirmTap(el, 'Tap again to reset to the original', () => {
      const a = store.get('plate.dishMine', {}); delete a[k]; store.set('plate.dishMine', a); refresh();
    }) });
  })));
}

/* 6. Application */
function appCard(){
  return card('Application',
    row('sun', 'Theme', { value: 'Light', tap: themeSheet }),
    row('widgets', 'Home layout', { tap: () => open('Home layout', 'widgets', layoutPage) }),
    row('ruler', 'Measurement system', { value: metric() ? 'Metric' : 'US', tap: () => sheet('Measurement system', el => el.append(chips([['us', 'US (oz, lb, ft and in)'], ['metric', 'Metric (ml, kg, cm)']], () => metric() ? 'metric' : 'us', v => { if (v){ profile.units = v; save(); } }, { col: true, label: 'Measurement system' }))) }),
    row('sound', 'Sound effects', { toggle: { get: () => P().sound !== false, set: v => { profile.sound = v; save(); } } }),
    row('haptics', 'Haptics', { toggle: { get: () => P().haptics !== false, set: v => { profile.haptics = v; save(); } } }));
}
/* The app always stays light; Dark and Auto come later. */
function themeSheet(){
  sheet('Theme', el => {
    const opt = (n, on, later) => h('div', { class: 'sx-opt' + (later ? ' later' : ''), 'aria-disabled': later ? 'true' : null },
      h('span', { class: 'sx-lbl', text: n }), on ? h('span', { class: 'sx-check', html: ico('check') }) : later ? h('span', { class: 'sx-later', text: 'Later' }) : null);
    el.append(h('div', { class: 'sx-card flat' }, opt('Light', true), opt('Dark', false, true), opt('Auto', false, true)));
  });
}
function layoutPage(c){
  c.append(card('', row('swap', 'Change order', { tap: () => open('Change order', 'swap', orderPage) })));
  const rows = [['water', 'Water', 'water'], fastOn() ? ['fasting', 'Fasting', 'fast'] : null, ['heart', 'Food quality', 'quality'], ['weight', 'Weight', 'weight']].filter(Boolean);
  c.append(card('Show on Home', ...rows.map(([ic, n, k]) => row(ic, n, { toggle: { get: () => shown(k), set: v => setShown(k, v) } }))));
}
function orderPage(c){
  const L = layout(); if (L) L.renderList(); if (window.dataLayout) dataLayout.renderList();
  c.append($('#sxOrder'));
}

/* 7. About you */
function aboutCard(){
  return card('About you',
    row('name', 'Your name', { value: P().name || '', tap: () => sheet('Your name', el => el.append(textIn(P().name, 30, v => { if (v.trim()){ profile.name = v.trim().slice(0, 30); save(); } }, { autocomplete: 'given-name', 'aria-label': 'Your name' }))) }),
    row('person', 'Personal details', { tap: () => open('Personal details', 'person', detailsPage) }));
}
function detailsPage(c){
  const b = body();
  c.append(card('',
    row('age', 'Age', { value: b.age ? String(b.age) : '', tap: () => sheet('Age', (el, err) => el.append(numIn(b.age, { inputmode: 'numeric', min: 14, max: 100, 'aria-label': 'Age' }, v => {
      if (!(v >= 14 && v <= 100)) return err('Enter an age between 14 and 100.'); err(''); b.age = Math.round(v); recalc(); save(); }))) }),
    row('sex', 'Sex', { value: pick(SEXES, b.sex), tap: () => sheet('Sex', el => el.append(chips(SEXES, () => b.sex, v => { if (v){ b.sex = v; recalc(); save(); } }, { label: 'Sex used in the calorie formula' }))) }),
    row('height', 'Height', { value: heightText(b), tap: () => sheet('Height', (el, err) => {
      if (metric()){
        el.append(label('cm', numIn(b.ft ? Math.round(heightIn(b) * 2.54) : '', { inputmode: 'numeric', min: 91, max: 244, 'aria-label': 'Height in centimetres' }, v => {
          if (!(v >= 91 && v <= 244)) return err('Enter your height in centimetres.'); err('');
          const inches = Math.round(v / 2.54); b.ft = Math.floor(inches / 12); b.inch = inches % 12; recalc(); save(); })));
        return;
      }
      const set = () => { const ft = +fi.value, inch = +ii.value || 0; if (!(ft >= 3 && ft <= 8) || !(inch >= 0 && inch <= 11)) return err('Enter your height in feet and inches.'); err(''); b.ft = ft; b.inch = inch; recalc(); save(); };
      const fi = numIn(b.ft, { inputmode: 'numeric', min: 3, max: 8, 'aria-label': 'Feet' }, set), ii = numIn(b.inch, { inputmode: 'numeric', min: 0, max: 11, 'aria-label': 'Inches' }, set);
      el.append(h('div', { class: 'twotime' }, label('Feet', fi), label('Inches', ii)));
    }) })));
}

/* 8. Support */
function supportCard(){
  return card('Support', row('pencil', 'Request a change', { tap: () => window.open('https://forms.gle/vaHTfkvrnx9tD7Kx8', '_blank', 'noopener') }));
}

/* 9. Other */
function otherCard(){
  const last = store.get('plate.lastExport', 0);
  const del = row('trash', 'Delete all my data', { chev: false, cls: 'sx-act sx-danger', tap: r => confirmTap(r, 'Tap again to erase everything on this phone', () => {
    plateKeys().forEach(k => localStorage.removeItem(k)); location.reload();
  }) });
  return card('Other',
    row('sparkle', 'AI and API key', { value: provName(aiProv()), tap: aiSheet }),
    row('export', 'Export', { value: last ? new Date(last).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'Never', tap: exportData }),
    row('import', 'Import', { tap: () => { $('#sxImport').value = ''; $('#sxImport').click(); } }),
    row('data', 'Share anonymous usage count', { toggle: { get: () => P().shareUsage !== false, set: v => { profile.shareUsage = v; save(); } } }),
    row('book', 'Nutrition advice sources', { tap: () => open('Nutrition advice sources', 'book', sourcesPage) }),
    row('info', 'App version', { value: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '' }),
    del);
}
function aiSheet(){
  sheet('AI and API key', el => {
    const keyBox = h('div');
    const drawKey = () => {
      keyBox.innerHTML = '';
      const g = aiProv() === 'gemini', k = g ? 'keyG' : 'keyA';
      const inp = textIn(P()[k], 200, v => { profile[k] = v.trim(); save(); }, { class: 'secret', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-lpignore': 'true', 'data-1p-ignore': true, placeholder: g ? 'AIza…' : 'sk-ant-…', 'aria-label': 'API key' });
      const guide = h('button', { type: 'button', class: 'rec', text: g ? 'Get a free key, step by step' : 'Get a key at console.anthropic.com' });
      guide.onclick = () => { if (g){ ED.close(); openSetup('key'); } else window.open('https://console.anthropic.com/', '_blank', 'noopener'); };
      keyBox.append(h('div', { class: 'field sx-key' }, h('span', { class: 'lbl' }, h('span', { class: 'sx-ic sm', html: ico('key') }), 'API key'), inp), guide);
    };
    el.append(label('Provider', chips([['gemini', 'Gemini (free)'], ['anthropic', 'Claude (paid)']], () => aiProv(), v => { if (v){ profile.provider = v; save(); drawKey(); } }, { label: 'Provider' })), keyBox);
    drawKey();
  });
}
function sourcesPage(c){
  const src = [
    ['Calorie needs', 'Mifflin-St Jeor equation (Mifflin and others, 1990)'],
    ['Macro ranges', 'Dietary Reference Intakes, National Academies'],
    ['Healthy eating', 'Dietary Guidelines for Americans, 2020 to 2025'],
    ['Food numbers', 'USDA FoodData Central'],
    ['Dining hall foods', 'UMD Dining nutrition labels']
  ];
  c.append(h('div', { class: 'sx-card' }, ...src.map(([a, b]) => h('div', { class: 'sx-src' }, h('strong', { text: a }), h('span', { text: b })))),
    h('p', { class: 'sx-foot', text: 'Nutrition data: USDA FoodData Central' }));
}

/* ---------- Export and import (spec 15) ---------- */
const plateKeys = () => Object.keys(localStorage).filter(k => k.startsWith('plate.'));
/* One JSON file of everything Plate keeps on this phone, without the API keys, through the share/save sheet. */
async function exportData(){
  const data = {};
  plateKeys().forEach(k => { data[k] = localStorage.getItem(k); });
  if (data['plate.profile']){ try { const p = JSON.parse(data['plate.profile']); p.keyG = ''; p.keyA = ''; data['plate.profile'] = JSON.stringify(p); } catch {} }
  const name = `plate-backup-${dayKey()}.json`, blob = new Blob([JSON.stringify({ app: 'plate', version: 1, at: Date.now(), data }, null, 1)], { type: 'application/json' });
  const done = () => { store.set('plate.lastExport', Date.now()); refresh(); };
  const file = window.File ? new File([blob], name, { type: 'application/json' }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })){
    try { await navigator.share({ files: [file] }); done(); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000); done();
}
$('#sxImport').onchange = async e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  let j = null; try { j = JSON.parse(await f.text()); } catch {}
  const ok = j && j.app === 'plate' && j.data && typeof j.data === 'object' && typeof j.data['plate.profile'] === 'string';
  const parse = k => { try { return JSON.parse(j.data[k] || 'null'); } catch { return null; } };
  sheet('Import', el => {
    if (!ok){ el.append(h('p', { class: 'lead', text: 'This file isn’t a Plate backup.' })); return; }
    const dayList = Object.values(parse('plate.days') || {}).filter(d => d && (d.entries || []).length);
    const foods = dayList.reduce((a, d) => a + d.entries.length, 0), fv = (parse('plate.favs') || []).length;
    el.append(h('p', { class: 'lead', text: `${dayList.length} days, ${foods} foods and ${fv} favorites. This replaces everything on this phone.` }));
  }, () => {
    if (!ok) return;
    const keep = { keyG: P().keyG || '', keyA: P().keyA || '' };
    plateKeys().forEach(k => localStorage.removeItem(k));
    Object.entries(j.data).forEach(([k, v]) => { if (k.startsWith('plate.') && typeof v === 'string') localStorage.setItem(k, v); });
    try { const p = JSON.parse(localStorage.getItem('plate.profile')); if (!p.keyG && !p.keyA) Object.assign(p, keep); localStorage.setItem('plate.profile', JSON.stringify(p)); } catch {}
    location.reload();
  }, ok ? 'Replace my data' : 'Done');
};

/* ---------- entry points ---------- */
function openSettings(){
  if (!profile){ openSetup(); return; }
  stack = []; ST.innerHTML = '';
  push(makePage('Settings', null, mainPage), false);
  if (!D.open) D.showModal();
}
/* "..." on a Home card: Settings scrolled so the matching card is at the top and briefly highlighted.
   Calories, Water, Fasting and Weight open at Goals; Food quality at Eating preferences. Change order opens its page. */
function openSettingsAt(k){
  if (!profile) return;
  if (k === 'order'){ stack = []; ST.innerHTML = ''; push(makePage('Change order', 'swap', orderPage, true), false); if (!D.open) D.showModal(); return; }
  openSettings();
  const p = stack[0], at = k === 'quality' ? 'eating' : 'goals';
  p.direct = true;
  const a = p.content.querySelector(`[data-card="${at}"]`); if (!a) return;
  const box = a.closest('.sx-card');
  requestAnimationFrame(() => {
    p.scroll.scrollTop += box.getBoundingClientRect().top - p.scroll.getBoundingClientRect().top - 8;
    box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
  });
}
window.openSettings = openSettings; window.openSettingsAt = openSettingsAt;
$('#openSettings').onclick = openSettings;
$('#weightDlg').addEventListener('close', () => { if (D.open) refresh(); });
})();
