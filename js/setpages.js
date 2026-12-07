/* ---------- Settings (spec 11b): a home page of section buttons, one page per section ----------
   The gear opens the Settings home page (profile card, six big buttons, USDA footer). Each button opens a page with
   only that section's rows: a 40px lavender circle with the row's cartoon icon, the label, then the value or a switch.
   Tapping a value opens a small sheet built with the same pieces as the setup flow (chips, sliders, the container
   editor). Every change saves at once, and the page underneath updates. Pages slide in from the right (250ms) and
   back out; the back arrow or a swipe from the left edge goes back. A card's "..." opens its Widgets page directly,
   and back then returns straight to Home. */
(function(){
const D = $('#setDlg'), ST = $('#sxStack'), ED = $('#sxEdit');
let stack = [];   // [{ el, content, draw, direct }]
const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const P = () => profile || {};
const food = () => (P().food ||= {});
const body = () => (P().body ||= {});
const layout = () => window.homeLayout;
const shown = k => !(layout() && layout().hidden(k));
const setShown = (k, on) => { const L = layout(); if (L) on ? L.show(k) : L.hide(k); };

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
/* A row in a white card: icon, label, then a value with a chevron (tap) or a switch. */
function row(icon, label, o = {}){
  if (o.toggle){
    const inp = h('input', { type: 'checkbox', 'aria-label': label }); inp.checked = !!o.toggle.get();
    inp.onchange = () => o.toggle.set(inp.checked, inp);
    const r = h('div', { class: 'sx-row' }, circ(icon), h('span', { class: 'sx-lbl', text: label }), h('label', { class: 'sw' }, inp, h('span')));
    r.onclick = e => { if (!e.target.closest('label')){ inp.checked = !inp.checked; inp.onchange(); } };
    return r;
  }
  const r = h('button', { type: 'button', class: 'sx-row' + (o.cls ? ' ' + o.cls : '') }, circ(icon), h('span', { class: 'sx-lbl', text: label }),
    o.value != null ? h('span', { class: 'sx-val', text: o.value }) : null, o.chev === false ? null : chev());
  r.onclick = () => o.tap && o.tap(r);
  return r;
}
const card = (...rows) => h('div', { class: 'sx-card' }, ...rows);
/* The big section buttons on the home and Widgets pages. */
function big(icon, label, value, tap){
  const b = h('button', { type: 'button', class: 'sx-big' }, circ(icon), h('span', { class: 'sx-lbl', text: label }), h('span', { class: 'sx-val', text: value || '' }), chev());
  b.onclick = tap; return b;
}

/* ---------- pages ---------- */
function makePage(title, icon, draw, direct){
  const back = h('button', { type: 'button', class: 'icon sx-back', 'aria-label': direct || !stack.length ? 'Back to Home' : 'Back', html: ico('back') });
  const content = h('div', { class: 'sx-content' });
  const scroll = h('div', { class: 'sx-scroll' },
    icon ? h('div', { class: 'sx-title' }, h('span', { class: 'sx-ic big', html: ico(icon) }), h('h2', { text: title })) : h('h2', { class: 'sx-title home', text: title }),
    content);
  const el = h('section', { class: 'sx-page', 'aria-label': title }, h('div', { class: 'sx-head' }, back), scroll);
  const p = { el, content, scroll, draw, direct };
  back.onclick = pop;
  draw(content);
  return p;
}
function push(p, animate = true){
  const prev = stack[stack.length - 1];
  stack.push(p); ST.append(p.el);
  if (animate && !reduce()){
    p.el.classList.add('off'); void p.el.offsetWidth; p.el.classList.remove('off');
  }
  if (prev) prev.el.classList.add('under');
}
function pop(){
  const p = stack[stack.length - 1];
  if (!p) return;
  if (stack.length === 1 || p.direct){ D.close(); return; }
  stack.pop();
  const prev = stack[stack.length - 1]; prev.el.classList.remove('under');
  refresh();
  if (reduce()){ p.el.remove(); return; }
  p.el.style.transform = ''; p.el.classList.add('off');
  setTimeout(() => p.el.remove(), 260);
}
D.addEventListener('close', () => { stack = []; ST.innerHTML = ''; ED.open && ED.close(); });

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

/* ---------- edit sheet ---------- */
let sheetDone = null;
function sheet(title, build, done){
  $('#sxEditTitle').textContent = title; $('#sxEditErr').textContent = '';
  const b = $('#sxEditBody'); b.innerHTML = '';
  sheetDone = done || null;
  build(b, t => { $('#sxEditErr').textContent = t || ''; });
  ED.showModal();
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

/* ---------- values ---------- */
const kcalText = n => `${fmt(n)} kcal`;
const pick = (opts, v) => ((opts.find(o => o[0] === v) || [])[1]) || '';
const heightText = b => b.ft ? `${b.ft}′ ${num(b.inch) || 0}″` : '';
const paceText = g => !g || !g.type || g.type === 'maintain' ? 'Maintain' : `${g.type === 'lose' ? 'Lose' : 'Gain'} ${g.pace} lb/wk`;
const timeText = t => { const m = hhmm(t); if (!m) return ''; const d = new Date(); d.setHours(m[0], m[1], 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: m[1] ? '2-digit' : undefined }); };
const provName = p => p === 'anthropic' ? 'Claude' : 'Gemini';
const daysLogged = () => Object.values(days || {}).filter(d => d && d.entries && d.entries.length).length;
const WIDGETS = [
  { k: 'cal', name: 'Calories', icon: 'target', page: () => caloriesPage },
  { k: 'water', name: 'Water', icon: 'water', page: () => waterPage },
  { k: 'fast', name: 'Fasting', icon: 'fasting', page: () => fastingPage },
  { k: 'quality', name: 'Food quality', icon: 'heart', page: () => qualityPage },
  { k: 'weight', name: 'Weight', icon: 'weight', page: () => weightPage }
];
const widgetOn = k => k === 'cal' ? true : k === 'fast' ? fastOn() && shown('fast') : shown(k);

/* ---------- Settings home page ---------- */
function homePage(c){
  const pet = P().pet || {};
  c.append(h('div', { class: 'sx-prof' },
    h('div', { class: 'sx-pet', html: window.petSVG ? petSVG(pet.species || 'fox', 'happy', pet.name || 'Your pet') : '' }),
    h('div', { class: 'sx-who' }, h('strong', { text: P().name || 'You' }), pet.name ? h('small', { text: pet.name }) : null)));
  const n = WIDGETS.filter(w => widgetOn(w.k)).length;
  c.append(h('div', { class: 'sx-bigs' },
    big('person', 'About you', P().name || '', () => open('About you', 'person', aboutPage)),
    big('widgets', 'Widgets', `${n} widget${n === 1 ? '' : 's'}`, () => open('Widgets', 'widgets', widgetsPage)),
    big('meals', 'Food', `${food().meals || 3} meals`, () => open('Food', 'meals', foodPage)),
    big('paw', 'Pet', pet.name || (window.PET_NAMES && PET_NAMES[pet.species]) || '', () => open('Pet', 'paw', petPage)),
    big('sparkle', 'AI and API key', aiKey() ? provName(aiProv()) : 'No key', () => open('AI and API key', 'sparkle', aiPage)),
    big('data', 'Data', `${daysLogged()} days`, () => open('Data', 'data', dataPage))));
  c.append(h('p', { class: 'sx-foot', text: 'Nutrition data: USDA FoodData Central' }));
}
const open = (title, icon, draw, direct) => push(makePage(title, icon, draw, direct));

/* ---------- About you ---------- */
function aboutPage(c){
  const b = body();
  c.append(card(
    row('name', 'Name', { value: P().name || '', tap: () => sheet('Name', el => el.append(textIn(P().name, 30, v => { if (v.trim()){ profile.name = v.trim().slice(0, 30); save(); } }, { autocomplete: 'given-name', 'aria-label': 'Name' }))) }),
    row('age', 'Age', { value: b.age ? String(b.age) : '', tap: () => sheet('Age', (el, err) => el.append(numIn(b.age, { inputmode: 'numeric', min: 14, max: 100, 'aria-label': 'Age' }, v => {
      if (!(v >= 14 && v <= 100)) return err('Enter an age between 14 and 100.'); err(''); b.age = Math.round(v); recalc(); save(); }))) }),
    row('sex', 'Sex', { value: pick([['m', 'Male'], ['f', 'Female']], b.sex), tap: () => sheet('Sex', el => el.append(chips([['m', 'Male'], ['f', 'Female']], () => b.sex, v => { if (v){ b.sex = v; recalc(); save(); } }, { label: 'Sex' }))) }),
    row('height', 'Height', { value: heightText(b), tap: () => sheet('Height', (el, err) => {
      const set = () => { const ft = +fi.value, inch = +ii.value || 0; if (!(ft >= 3 && ft <= 8) || !(inch >= 0 && inch <= 11)) return err('Enter your height in feet and inches.'); err(''); b.ft = ft; b.inch = inch; recalc(); save(); };
      const fi = numIn(b.ft, { inputmode: 'numeric', min: 3, max: 8, 'aria-label': 'Feet' }, set), ii = numIn(b.inch, { inputmode: 'numeric', min: 0, max: 11, 'aria-label': 'Inches' }, set);
      el.append(h('div', { class: 'twotime' }, label('Feet', fi), label('Inches', ii)));
    }) }),
    row('weight', 'Weight', { value: b.lb ? `${b.lb} lb` : '', tap: () => sheet('Weight', (el, err) => el.append(numIn(b.lb, { min: 60, max: 700, 'aria-label': 'Weight in pounds' }, v => {
      if (!(v >= 60 && v <= 700)) return err('Enter a weight between 60 and 700 lb.'); err(''); b.lb = Math.round(v * 10) / 10; recalc(); save(); }))) })));
}

/* ---------- Widgets ---------- */
function widgetsPage(c){
  c.append(h('div', { class: 'sx-bigs' },
    big('swap', 'Change order', '', () => open('Change order', 'swap', orderPage)),
    ...WIDGETS.map(w => big(w.icon, w.name, w.k === 'cal' ? '' : widgetOn(w.k) ? 'On' : 'Off', () => open(w.name, w.icon, w.page())))));
}
function orderPage(c){
  const L = layout(); if (L) L.renderList(); if (window.dataLayout) dataLayout.renderList();
  c.append($('#sxOrder'));
}
const showRow = k => row('eye', 'Show on Home', { toggle: { get: () => shown(k), set: v => { setShown(k, v); refresh(); } } });

function caloriesPage(c){
  const g = macroGoals(P().calGoal || 2000);
  c.append(card(
    row('target', 'Calorie goal', { value: kcalText(P().calGoal || 2000), tap: calSheet }),
    row('macros', 'Macros', { value: `P ${g.p} · C ${g.c} · F ${g.f}`, tap: macroSheet }),
    row('pace', 'Pace', { value: paceText(P().goal), tap: paceSheet }),
    row('smart', 'Smart plan', { toggle: { get: () => P().addBurn !== false, set: v => { profile.addBurn = v; save(); } } })));
}
function calSheet(){
  sheet('Calorie goal', (el, err) => {
    const b = body(), rec = bodyOk(b) ? planCalories(b, P().activity, P().goal).target : null;
    const inp = numIn(P().calGoal, { inputmode: 'numeric', min: 800, max: 6000, 'aria-label': 'Daily calories' }, v => {
      if (!(v >= 800 && v <= 6000)) return err('Enter a goal between 800 and 6,000.'); err('');
      profile.calGoal = Math.round(v); profile.calMode = v === rec ? 'est' : 'own'; save();
    });
    el.append(label('kcal a day', inp));
    if (rec){
      const r = h('button', { type: 'button', class: 'rec', text: `Recommended: ${fmt(rec)}` });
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
function paceSheet(){
  sheet('Pace', el => {
    const g = profile.goal = Object.assign({ type: 'maintain', pace: 0 }, P().goal || {}), b = body(), box = h('div');
    const draw = () => {
      box.innerHTML = '';
      if (g.type !== 'lose' && g.type !== 'gain') return;
      const lose = g.type === 'lose', paces = lose ? LOSE_PACES : GAIN_PACES;
      const okP = v => !lose || !bodyOk(b) || paceOk(b, P().activity || { level: 'moderate' }, v);
      if (!paces.includes(+g.pace) || !okP(+g.pace)){ g.pace = okP(0.5) && paces.includes(0.5) ? 0.5 : paces.filter(okP).slice(-1)[0] || paces[0]; recalc(); save(); }
      box.append(label('lb a week', chips(paces.map(v => [v, `${v} lb`, '', !okP(v)]), () => +g.pace, v => { if (v){ g.pace = v; recalc(); save(); } }, { label: 'Pace' })));
    };
    el.append(chips([['lose', 'Lose'], ['maintain', 'Maintain'], ['gain', 'Gain']], () => g.type, v => { g.type = v || 'maintain'; if (g.type === 'maintain') g.pace = 0; draw(); recalc(); save(); }, { label: 'Goal' }), box);
    draw();
  });
}

function waterPage(c){
  const m = mainCupOf(P()), ex = extraCupsOf(P());
  c.append(card(
    row('bottle', 'Main container', { value: `${m.name}, ${ozText(m.oz)} oz`, tap: () => cupSheet('Main container', 'main') }),
    row('cup', 'Secondary containers', { value: ex.length ? String(ex.length) : 'None', tap: () => cupSheet('Secondary containers', 'extra') }),
    row('flag', 'Daily goal', { value: `${P().waterGoal || 64} oz`, tap: waterGoalSheet }),
    showRow('water')));
}
function cupSheet(title, part){
  sheet(title, (el, err) => {
    const st = cupDraft(P()), box = h('div', { class: 'cupedit' });
    const put = () => setTimeout(() => {   // after the editor has applied the tap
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
    const inp = numIn(P().waterGoal || 64, { inputmode: 'numeric', min: 16, max: 300, 'aria-label': 'Water goal in ounces' }, v => put(v));
    const put = v => {
      if (!(v >= 16 && v <= 300)) return err('Enter a goal between 16 and 300 oz.');
      const r = cleanCups(cupDraft(P()), Math.round(v)); if (r.err) return err(r.err);
      err(''); profile.waterGoal = Math.round(v); save();
    };
    const r = h('button', { type: 'button', class: 'rec', text: `Recommended: ${rec} oz` });
    r.onclick = () => { inp.value = rec; put(rec); };
    el.append(label('oz a day', inp), r);
  });
}

function fastingPage(c){
  const fs = fastSettings(), dw = fs.daily || {}, f = curFast(), win = dailyWin();
  const rows = [
    row('fasting', 'Fast length', { value: goalText(fastHours()), tap: fastLenSheet }),
    row('moon', 'Night window', { value: dw.on ? `${timeText(dw.start)} to ${timeText(dw.end)}` : 'Off', tap: nightSheet })];
  if (win) rows.push(row('skip', 'Skip tonight', { toggle: { get: skippedTonight, set: v => { skipTonight(!v); refresh(); } } }));
  if (f) rows.push(row('trash', 'Delete current fast', { chev: false, cls: 'sx-act', tap: r => {
    if (!r.classList.contains('confirm')){ r.classList.add('confirm'); r.querySelector('.sx-lbl').textContent = 'Tap again to delete this fast'; clearTimeout(r._t); r._t = setTimeout(refresh, 3500); return; }
    deleteFast(); refresh();
  } }));
  rows.push(row('eye', 'Show on Home', { toggle: { get: () => fastOn() && shown('fast'), set: v => { saveFastSettings({ on: v }); if (v) setShown('fast', true); refresh(); } } }));
  c.append(card(...rows));
}
function fastLenSheet(){
  sheet('Fast length', (el, err) => {
    let mode = FAST_CHIPS.includes(fastHours()) ? fastHours() : 'custom';
    const hrs = numIn(mode === 'custom' ? fastHours() : '', { min: 1, max: 72, step: 0.5, placeholder: '12', 'aria-label': 'Hours' }, v => {
      if (!(v >= 1 && v <= 72)) return err('Enter between 1 and 72 hours.'); err(''); saveFastSettings({ hours: Math.round(v * 2) / 2 }); refresh();
    });
    const custom = label('Hours', hrs); custom.hidden = mode !== 'custom';
    el.append(chips([...FAST_CHIPS.map(n => [n, n + 'h']), ['custom', 'Custom']], () => mode, v => {
      mode = v === '' ? mode : v; custom.hidden = mode !== 'custom';
      if (mode === 'custom') hrs.focus(); else { err(''); saveFastSettings({ hours: mode }); refresh(); }
    }, { label: 'Fast length' }), custom);
  });
}
function nightSheet(){
  sheet('Night window', el => {
    const fs = fastSettings(), dw = fs.daily || {};
    let on = !!dw.on, a = dw.start || '21:00', b = dw.end || '07:00';
    const put = () => { saveFastSettings({ daily: dailyPatch(fastSettings().daily, on && a && b && a !== b, a, b) }); refresh(); };
    const tIn = (v, set, id) => { const i = h('input', { type: 'time', id }); i.value = v; i.oninput = () => { set(i.value); put(); }; return i; };
    const times = h('div', { class: 'twotime' },
      h('div', { class: 'field' }, h('label', { for: 'sxFrom', text: 'Starts at' }), tIn(a, v => { a = v; }, 'sxFrom')),
      h('div', { class: 'field' }, h('label', { for: 'sxTo', text: 'Ends at' }), tIn(b, v => { b = v; }, 'sxTo')));
    times.hidden = !on;
    el.append(sw('Night window', '', () => on, v => { on = v; times.hidden = !v; put(); }), times);
  });
}

function qualityPage(c){
  const f = food(), al = (f.allergies || []).length + (f.allergyOther ? 1 : 0);
  c.append(card(
    row('diet', 'Diet style', { value: pick(DIETS, f.diet || '') || 'None', tap: () => sheet('Diet style', el => el.append(chips(DIETS, () => f.diet || '', v => { f.diet = v; save(); }, { col: true, label: 'Diet style' }))) }),
    row('allergy', 'Allergies', { value: al ? String(al) : 'None', tap: () => sheet('Allergies', el => {
      f.allergies ||= [];
      el.append(chips(ALLERGENS.map(a => [a, a]), () => f.allergies, v => { f.allergies = v; save(); }, { multi: true, label: 'Allergies' }),
        label('Other', textIn(f.allergyOther, 80, v => { f.allergyOther = v.trim().slice(0, 80); save(); }, { 'aria-label': 'Other allergies' })));
    }) }),
    row('chef', 'Complexity scale', { value: `${f.complexity || 3} of 5`, tap: () => sheet('Complexity scale', el => el.append(slider('Complexity', f.complexity || 3, COMPLEX, v => { f.complexity = v; save(); }))) }),
    row('quick', 'Simplicity scale', { value: `${f.simplicity || 3} of 5`, tap: () => sheet('Simplicity scale', el => el.append(slider('Simplicity', f.simplicity || 3, SIMPLE, v => { f.simplicity = v; save(); }))) }),
    showRow('quality')));
}
function weightPage(c){
  const w = window.lastWeight && lastWeight();
  c.append(card(
    row('weight', 'Latest weight', { value: w ? `${w.lb} lb` : 'None', tap: () => window.openWeight && openWeight() }),
    showRow('weight')));
}
$('#weightDlg').addEventListener('close', () => { if (D.open) refresh(); });

/* ---------- Food ---------- */
function foodPage(c){
  const f = food();
  c.append(card(
    row('meals', 'Meals per day', { value: String(f.meals || 3), tap: () => sheet('Meals per day', el => el.append(chips([[2, '2'], [3, '3'], [4, '4'], [5, '5']], () => f.meals || 3, v => { if (v){ f.meals = v; save(); } }, { label: 'Meals per day' }))) }),
    row('snack', 'Snacks and dessert', { value: pick(OFTEN, f.snacks || 'sometimes'), tap: () => sheet('Snacks and dessert', el => el.append(
      label('Snacks', chips(OFTEN, () => f.snacks || 'sometimes', v => { if (v){ f.snacks = v; save(); } }, { label: 'Snacks' })),
      label('Dessert', chips(OFTEN, () => f.dessert || 'sometimes', v => { if (v){ f.dessert = v; save(); } }, { label: 'Dessert' })))) }),
    row('pin', 'Guess dining hall from location', { toggle: { get: () => P().geo !== false, set: (v, inp) => {
      profile.geo = v; save();
      if (v && navigator.geolocation) navigator.geolocation.getCurrentPosition(() => {}, e => { if (e && e.code === 1){ profile.geo = false; inp.checked = false; save(); } }, { enableHighAccuracy: false, timeout: 8000 });
    } } }),
    row('shortcut', 'Location shortcut', { value: P().locShortcut || 'None', tap: () => sheet('Location shortcut', el => {
      const g = h('button', { type: 'button', class: 'rec', text: 'How to make it' }); g.onclick = () => $('#locGuideDlg').showModal();
      el.append(textIn(P().locShortcut, 80, v => { profile.locShortcut = v.trim().slice(0, 80); save(); }, { autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', placeholder: 'Shortcut name', 'aria-label': 'Location shortcut name' }), g);
    }) })));
}

/* ---------- Pet ---------- */
function petPage(c){
  const pet = (profile.pet ||= { species: 'fox', name: '', personality: 'cheerful' });
  const after = () => { save(); if (window.petRefresh) petRefresh(); };
  c.append(card(
    row('paw', 'Animal', { value: (window.PET_NAMES && PET_NAMES[pet.species]) || '', tap: () => sheet('Animal', el => {
      const grid = h('div', { class: 'petgrid', role: 'radiogroup', 'aria-label': 'Animal' });
      const draw = () => { grid.innerHTML = ''; PET_KEYS.forEach(k => {
        const b = h('button', { type: 'button', class: 'petpick' + (pet.species === k ? ' on' : ''), role: 'radio', 'aria-checked': String(pet.species === k), 'aria-label': PET_NAMES[k] },
          h('div', { class: 'art', html: petSVG(k, pet.species === k ? 'excited' : 'happy') }), h('span', { text: PET_NAMES[k] }));
        b.onclick = () => { pet.species = k; draw(); after(); }; grid.append(b); }); };
      draw(); el.append(grid);
    }) }),
    row('name', 'Name', { value: pet.name || '', tap: () => sheet('Pet name', el => el.append(textIn(pet.name, 20, v => { pet.name = v.trim().slice(0, 20) || PET_NAMES[pet.species] || ''; after(); }, { 'aria-label': 'Pet name' }))) }),
    row('smile', 'Personality', { value: pick([['cheerful', 'Cheerful'], ['chill', 'Chill'], ['sassy', 'Sassy']], pet.personality || 'cheerful'), tap: () => sheet('Personality', el => el.append(chips([['cheerful', 'Cheerful'], ['chill', 'Chill'], ['sassy', 'Sassy']], () => pet.personality || 'cheerful', v => { if (v){ pet.personality = v; after(); } }, { label: 'Personality' }))) })));
}

/* ---------- AI and API key ---------- */
function aiPage(c){
  const prov = aiProv(), has = !!aiKey();
  c.append(card(
    row('sparkle', 'Provider', { value: provName(prov), tap: () => sheet('Provider', el => el.append(chips([['gemini', 'Gemini (free)'], ['anthropic', 'Claude (paid)']], () => aiProv(), v => { if (v){ profile.provider = v; save(); } }, { col: true, label: 'Provider' }))) }),
    row('key', 'API key', { value: has ? 'Added' : 'None', tap: () => sheet('API key', el => {
      const g = aiProv() === 'gemini', k = g ? 'keyG' : 'keyA';
      const inp = textIn(P()[k], 200, v => { profile[k] = v.trim(); save(); }, { class: 'secret', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-lpignore': 'true', 'data-1p-ignore': true, placeholder: g ? 'AIza…' : 'sk-ant-…', 'aria-label': 'API key' });
      const guide = h('button', { type: 'button', class: 'rec', text: 'Get a free key, step by step' });
      guide.onclick = () => { ED.close(); openSetup('key'); };
      el.append(inp, g ? guide : h('p', { class: 'hint', text: 'Get a key at console.anthropic.com.' }));
    }) })));
}

/* ---------- Data: export, import, reset ---------- */
const plateKeys = () => Object.keys(localStorage).filter(k => k.startsWith('plate.'));
function dataPage(c){
  const reset = row('reset', 'Reset', { chev: false, cls: 'sx-act sx-danger', tap: r => {
    if (!r.classList.contains('confirm')){ r.classList.add('confirm'); r.querySelector('.sx-lbl').textContent = 'Tap again to erase everything on this phone'; clearTimeout(r._t); r._t = setTimeout(refresh, 4000); return; }
    plateKeys().forEach(k => localStorage.removeItem(k)); location.reload();
  } });
  c.append(card(
    row('export', 'Export', { chev: false, tap: exportData }),
    row('import', 'Import', { chev: false, tap: () => { $('#sxImport').value = ''; $('#sxImport').click(); } }),
    reset));
}
/* A backup file of everything Plate keeps on this phone. API keys are left out of the file. */
async function exportData(){
  const data = {};
  plateKeys().forEach(k => { data[k] = localStorage.getItem(k); });
  if (data['plate.profile']){ try { const p = JSON.parse(data['plate.profile']); p.keyG = ''; p.keyA = ''; data['plate.profile'] = JSON.stringify(p); } catch {} }
  const name = `plate-backup-${dayKey()}.json`, blob = new Blob([JSON.stringify({ app: 'plate', v: 1, at: Date.now(), data }, null, 1)], { type: 'application/json' });
  const file = window.File ? new File([blob], name, { type: 'application/json' }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })){ try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('#sxImport').onchange = async e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  let j = null; try { j = JSON.parse(await f.text()); } catch {}
  const ok = j && j.app === 'plate' && j.data && typeof j.data === 'object' && typeof j.data['plate.profile'] === 'string';
  sheet('Import', el => {
    if (!ok){ el.append(h('p', { class: 'lead', text: 'This file isn’t a Plate backup.' })); return; }
    el.append(h('p', { class: 'lead', text: 'This replaces everything on this phone with the backup.' }));
  }, () => {
    if (!ok) return;
    const keep = { keyG: P().keyG || '', keyA: P().keyA || '' };
    plateKeys().forEach(k => localStorage.removeItem(k));
    Object.entries(j.data).forEach(([k, v]) => { if (k.startsWith('plate.') && typeof v === 'string') localStorage.setItem(k, v); });
    try { const p = JSON.parse(localStorage.getItem('plate.profile')); if (!p.keyG && !p.keyA) Object.assign(p, keep); localStorage.setItem('plate.profile', JSON.stringify(p)); } catch {}
    location.reload();
  });
  $('#sxEditDone').textContent = ok ? 'Replace my data' : 'Done';
  ED.addEventListener('close', () => { $('#sxEditDone').textContent = 'Done'; }, { once: true });
};

/* ---------- entry points ---------- */
function openSettings(){
  if (!profile){ openSetup(); return; }
  stack = []; ST.innerHTML = '';
  push(makePage('Settings', null, homePage), false);
  if (!D.open) D.showModal();
  D.scrollTop = 0;
}
/* "..." on a Home card, and Change order: that page directly; back returns to Home. */
function openSettingsAt(k){
  if (!profile) return;
  stack = []; ST.innerHTML = '';
  const w = WIDGETS.find(x => x.k === k);
  push(k === 'order' ? makePage('Change order', 'swap', orderPage, true) : makePage(w.name, w.icon, w.page(), true), false);
  if (!D.open) D.showModal();
}
window.openSettings = openSettings; window.openSettingsAt = openSettingsAt;
$('#openSettings').onclick = openSettings;
})();
