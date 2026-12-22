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
/* The calorie goal follows body, activity and goal changes while the smart plan is on (js/plan.js). */
function recalc(){ if (window.planRecalc) planRecalc(); }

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
  /* The Settings page has a round back arrow and a round X (both go back); pages opened from a row only a back arrow. */
  const x = icon ? null : h('button', { type: 'button', class: 'icon sx-back sx-x', 'aria-label': 'Close settings', html: ico('close') });
  if (x) x.onclick = () => D.close();
  const top = icon ? h('div', { class: 'sx-head' }, back) : h('div', { class: 'sx-head sx-bar' }, back, h('h2', { class: 'sx-btitle', text: title }), x);
  const scroll = h('div', { class: 'sx-scroll' },
    icon ? h('div', { class: 'sx-title' }, h('span', { class: 'sx-ic sx-ic-title', html: ico(icon) }), h('h2', { text: title })) : null,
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
    if (t.clientX - ST.getBoundingClientRect().left > 24 || !stack.length || e.target.closest(NO_SHEET_DRAG)) return;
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
let sheetDone = null, sheetAfter = null;
function sheet(title, build, done, doneText, after, cancel){
  sheetAfter = after || null;
  $('#sxEditCancel').hidden = !cancel;
  ED.querySelectorAll('.cal-none').forEach(x => x.remove());
  $('#sxEditTitle').textContent = title; $('#sxEditErr').textContent = '';
  $('#sxEditDone').textContent = doneText || 'Done';
  const b = $('#sxEditBody'); b.innerHTML = '';
  sheetDone = done || null;
  build(b, t => { $('#sxEditErr').textContent = t || ''; });
  if (!ED.open) ED.showModal();
  ED.scrollTop = 0;
}
$('#sxEditDone').onclick = () => {
  const err = sheetDone && sheetDone();
  if (err){ $('#sxEditErr').textContent = err; return; }
  ED.close();
};
$('#sxEditCancel').onclick = () => { sheetDone = null; ED.close(); };
ED.addEventListener('close', () => { sheetDone = null; const a = sheetAfter; sheetAfter = null; refresh(); if (a) a(); });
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
  /* Start-of-month reminder: a banner that opens the cheat day calendar straight away. */
  if (window.cheatNeedsPick && cheatNeedsPick()){
    const b = h('button', { type: 'button', class: 'sx-card sx-banner' }, circ('cheat'),
      h('span', { class: 'sx-lbl', text: `Pick your cheat days for ${new Date().toLocaleDateString([], { month: 'long' })}` }), chev());
    b.onclick = () => calendarSheet();
    c.append(b);
  }
  c.append(petCard(), goalsCard(), activityCard(), eatingCard(), diningCard(), appCard(), aboutCard(), supportCard(), otherCard(),
    h('p', { class: 'sx-foot', text: 'Nutrition data: USDA FoodData Central' }),
    h('p', { class: 'sx-foot' }, 'Barcode data: ', h('a', { href: 'https://world.openfoodfacts.org', target: '_blank', rel: 'noopener', text: 'Open Food Facts' })),
    h('p', { class: 'sx-foot', text: 'Plate keeps your data on this phone. Only the AI request, the barcode number when you scan one and, if you connect your meal planner, an encrypted copy of what the two apps share leave it.' }));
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
  /* The full Home scene (sky, hills, ground; day or night) behind the pet. */
  const bg = ($('#sceneBg') || {}).innerHTML || '';
  return h('div', { class: 'sx-petcard', 'data-card': 'pet' },
    h('div', { class: 'sx-petbg', html: `<svg viewBox="0 0 400 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${bg.replace(/skyg/g, 'sxskyg')}</svg>` }),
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
    row('target', 'Goal', { value: `${fmt(P().calGoal || 2000)} kcal`, tap: () => open('Goal', 'target', goalPage) }),
    row('macros', 'Macros', { value: `${g.c}/${g.p}/${g.f} g`, tap: macroSheet }),
    row('fasting', 'Fasting', { value: fs.on ? goalText(fastHours()) : 'Off', tap: fastSheet }),
    row('water', 'Water', { value: volText(P().waterGoal || 64), tap: () => open('Water', 'water', waterPage) }),
    row('weight', 'Weight', { value: w ? massText(w.lb) : 'None', tap: () => window.openWeight && openWeight() }));
}
/* Redo the calorie, macro and water goals from the current answers (Recalculate now). */
function recalcPlan(){
  const b = planBody();
  if (!bodyOk(b)){ toast('Add your age, sex, height and weight first'); refresh(); return; }
  profile.planAdj = 0; profile.calSrc = 'calc';
  const pl = planCalories(b, P().activity, P().goal); profile.calGoal = pl.target; profile.calMode = 'est';
  profile.macros = {};
  const water = waterRecOz(+b.lb), r = cleanCups(cupDraft(P()), water);
  if (!r.err) profile.waterGoal = water;
  save(); toast('Plan recalculated');
}
/* Goal page (spec 11b): the goal widget (Calories with its source line, Workout mode, today's numbers), Recalculate
   now while the goal is Calculated, and a note on what else the goal depends on. */
const MODES = { smart: ['Smart', 'Only calories burned past your daily goal are added'], all: ['Add all calories burned', 'Every calorie you burn is added to your goal'] };
function srcLine(){
  if (smartOn()) return `Calculated from your plan · ${planWords()}`;
  const t = num(P().calOwnAt);
  return 'Typed by you' + (t ? ` · ${new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' })}` : '');
}
function goalPage(c){
  const line = (k, v, cls) => h('div', { class: 'sx-planrow' + (cls ? ' ' + cls : '') }, h('span', { text: k }), h('b', { text: v }));
  const pen = (label, fn) => { const b = h('button', { type: 'button', class: 'gp-pen', 'aria-label': label, html: ico('pencil') }); b.onclick = fn; return b; };
  const kcal = num(P().calGoal) || 2000, G = dayGoal(), m = MODES[workMode()];
  const rows = [line('Baseline', `${fmt(kcal)} kcal`), line('Workout extra today', `+${fmt(G.fromBurn)} kcal`)];
  if (G.cheatKcal) rows.push(line('Cheat day extra', `+${fmt(G.cheatKcal)} kcal`));
  rows.push(line("Today's goal", G.nogoal ? 'No goal today' : `${fmt(G.goal)} kcal`, 'total'));
  if (smartOn()){
    const g = P().goal || {}, b = planBody(), moving = g.type === 'lose' || g.type === 'gain', lose = g.type === 'lose';
    const pl = bodyOk(b) ? planCalories(b, P().activity, g) : null, pace = pl ? pl.effPace : num(g.pace);
    const paceU = metric() ? +(pace * 0.45359237).toFixed(1) : +pace.toFixed(2);
    rows.push(line('Weekly change', !moving || !pace ? 'No change' : `${lose ? '-' : '+'}${paceU} ${metric() ? 'kg' : 'lb'}`));
    const ahead = moving && num(g.target) && (lose ? num(b.lb) > num(g.target) : num(b.lb) < num(g.target));
    const weeks = ahead && pace ? Math.max(1, Math.round(Math.abs(num(b.lb) - num(g.target)) / pace)) : 0;
    if (weeks) rows.push(h('p', { class: 'sx-planweeks', text: `About ${weeks} ${weeks === 1 ? 'week' : 'weeks'} to reach ${massText(num(g.target))}` }));
  }
  c.append(h('div', { class: 'sx-card sx-pad gp-card' },
    h('div', { class: 'gp-row' }, h('div', { class: 'gp-txt' }, h('span', { class: 'gp-lbl', text: 'Calories' }), h('b', { class: 'gp-big', text: `${fmt(kcal)} kcal` }), h('small', { class: 'gp-src', text: srcLine() })), pen('Change calorie goal', calPopup)),
    h('div', { class: 'gp-row' }, h('div', { class: 'gp-txt' }, h('span', { class: 'gp-lbl', text: 'Workout mode' }), h('b', { class: 'gp-mode', text: m[0] }), h('small', { class: 'gp-src', text: m[1] })), pen('Change workout mode', workPopup)),
    h('div', { class: 'gp-today' }, ...rows)));
  if (smartOn()) c.append(card('', row('reset', 'Recalculate now', { chev: false, cls: 'sx-act', tap: r => confirmTap(r, 'Tap again to recalculate', recalcPlan) })));
  c.append(h('p', { class: 'gp-note', text: 'Your goal also depends on your activity level, sex, age, height and weight, which you can change in About you and Activity.' }));
  if (window.predictCard) c.append(predictCard());
}
/* Two or more big choice tiles, one selected (accent border and a check). */
function tiles(list, get, set, wide){
  const box = h('div', { class: 'gp-tiles' + (wide ? ' wide' : ''), role: 'radiogroup' });
  const draw = () => { box.innerHTML = ''; list.forEach(([k, icon, name, text]) => {
    const on = get() === k;
    const b = h('button', { type: 'button', class: 'gp-tile' + (on ? ' on' : ''), role: 'radio', 'aria-checked': String(on) },
      h('span', { class: 'gp-tic', html: ico(icon) }), h('b', { text: name }), h('small', { text }), h('span', { class: 'gp-chk', html: ico('check') }));
    b.onclick = () => { if (get() !== k){ set(k); draw(); if (window.fx) fx.tick(); } };
    box.append(b);
  }); };
  draw(); return box;
}
/* Calories popup: Calculated (goal, target weight, pace) or My own number (a ruler). Nothing changes until Save. */
function calPopup(){
  const b = planBody();
  const d = { src: smartOn() ? 'calc' : 'own', goal: Object.assign({ type: 'maintain', pace: 0 }, JSON.parse(JSON.stringify(P().goal || {}))), own: num(P().calGoal) || 2000 };
  const g = d.goal;
  const calcKcal = () => { if (!bodyOk(b)) return null; const pl = planCalories(b, P().activity, g); const adj = sameGoal() ? num(P().planAdj) : 0; return { pl, kcal: adj ? Math.max(pl.floor, pl.target + adj) : pl.target }; };
  const was = JSON.stringify(P().goal || {}), sameGoal = () => { const o = P().goal || {}; return o.type === g.type && num(o.pace) === num(g.pace); };
  sheet('Calorie goal', el => {
    const body = h('div'), live = h('p', { class: 'gp-live' }), note = h('p', { class: 'rl-note' });
    const showLive = () => {
      if (d.src === 'own'){ live.innerHTML = `Your goal: <b>${fmt(d.own)} kcal</b>`; note.hidden = true; return; }
      const r = calcKcal();
      live.innerHTML = r ? `Your goal: <b>${fmt(r.kcal)} kcal</b>` : 'Add your age, sex, height and weight in About you first';
      note.textContent = r && r.pl.clamped ? 'This is the fastest pace that stays above a safe minimum' : ''; note.hidden = !note.textContent;
    };
    const drawBody = () => {
      body.innerHTML = '';
      if (d.src === 'own'){
        body.append(rulerInput({ min: 800, max: 6000, step: 1, value: Math.round(d.own), unit: 'kcal a day', label: 'Daily calories', big: true, onChange: x => { d.own = x; showLive(); } }));
      } else {
        const moving = g.type === 'lose' || g.type === 'gain';
        body.append(h('div', { class: 'rl-lbl' }, h('span', { text: 'Goal' })),
          chips([['lose', 'Lose'], ['maintain', 'Maintain'], ['gain', 'Gain']], () => g.type, v => {
            if (!v || v === g.type) return;
            g.type = v;
            if (v === 'maintain') g.pace = 0; else if (!(g.pace > 0) || g.pace > maxPace(b, v)) g.pace = Math.min(0.5, maxPace(b, v));
            setTimeout(drawBody);
          }, { label: 'Goal' }));
        if (moving){
          if (!num(g.target)) g.target = Math.round(num(b.lb || 150) + (g.type === 'lose' ? -10 : 10));
          if (!(g.pace > 0) || g.pace > maxPace(b, g.type)) g.pace = Math.min(0.5, maxPace(b, g.type));
          body.append(h('div', { class: 'rl-lbl' }, circ('weight'), h('span', { text: 'Target weight' })),
            massRuler(g.target, v => { g.target = v; showLive(); }, { label: 'Target weight' }),
            h('div', { class: 'rl-lbl' }, circ('pace'), h('span', { text: 'Pace' })),
            paceRuler(b, g.type, g.pace, v => { g.pace = v; showLive(); }));
        }
      }
      body.append(note, live); showLive();
    };
    el.append(tiles([['calc', 'smart', 'Calculated', 'We work it out from your body, activity and goal, and keep it up to date'], ['own', 'pencil', 'My own number', 'You choose the number']],
      () => d.src, v => { d.src = v; drawBody(); }), body);
    drawBody();
  }, () => {
    if (d.src === 'own'){
      profile.goal = g; profile.calSrc = 'own'; profile.calGoal = d.own; profile.calMode = 'own'; profile.calOwnAt = Date.now();
    } else {
      if (!bodyOk(b)) return 'Add your age, sex, height and weight in About you first';
      if (JSON.stringify(g) !== was){ profile.planAdj = 0; if (num(g.target) !== num((P().goal || {}).target)) g.reachedAt = null; }
      profile.goal = g; profile.calSrc = 'calc'; planRecalc();
    }
    save();
  }, 'Save', null, true);
}
/* Workout mode popup: Smart (default) or Add all calories burned. */
function workPopup(){
  let m = workMode();
  sheet('Workout mode', el => {
    el.append(tiles([['smart', 'smart', 'Smart', 'If you burn more than your daily goal, only the extra is added. For example, with a goal of 1,000 and 1,200 burned, your goal becomes 1,200. Nothing is ever taken away.'],
      ['all', 'fire', 'Add all calories burned', 'Every calorie burned in a logged workout is added to that day’s goal.']], () => m, v => { m = v; }, true),
      h('p', { class: 'gp-warn', text: 'Workout calorie numbers are estimates, so this can overstate how much you can eat.' }));
  }, () => { profile.workMode = m; save(); }, 'Save', null, true);
}
/* Macros: one colour-coded slider card per macro, colours matching the Home rings (spec 11b). Grams set here stay as
   set; "Use the recommended split" goes back to the recommended percentages. */
function macroSheet(){
  sheet('Macros', el => {
    const goal = P().calGoal || 2000, cur = macroGoals(goal);
    profile.macros ||= {}; profile.macroPct ||= {};
    const MAX = { p: 400, c: 800, f: 300, fiber: 100, sugar: 300 }, KCAL = { p: 4, c: 4, f: 9 };
    const COL = { p: 'var(--rp)', c: 'var(--rc)', f: 'var(--rf)', fiber: 'var(--neutral)', sugar: 'var(--neutral)' };
    [['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat'], ['fiber', 'Fiber'], ['sugar', 'Sugar']].forEach(([k, name]) => {
      let v = Math.min(MAX[k], Math.round(cur[k] / 5) * 5);
      const r = h('input', { type: 'range', class: 'msl', min: 0, max: MAX[k], step: 5, 'aria-label': `${name} in grams` });
      const val = h('button', { type: 'button', class: 'msl-val', 'aria-label': `Type ${name} grams` });
      const share = KCAL[k] ? h('p', { class: 'msl-share' }) : null;
      const card = h('div', { class: 'msl-card', style: `--mc:${COL[k]}` },
        h('div', { class: 'msl-top' }, h('i', { class: 'msl-dot' }), h('span', { class: 'msl-n', text: name }), val), r, share);
      const show = () => {
        r.value = v; card.style.setProperty('--pct', (v / MAX[k] * 100).toFixed(1) + '%');
        val.textContent = `${v} g`;
        if (share) share.textContent = `${Math.round(v * KCAL[k] / goal * 100)}% of calories`;
      };
      const put = x => { x = Math.max(0, Math.min(MAX[k], Math.round(x / 5) * 5)); if (x === v) return; v = x; profile.macros[k] = v; delete profile.macroPct[k]; show(); save(); };
      r.oninput = () => { put(+r.value); if (window.fx && fx.step) fx.step(); };
      val.onclick = () => {
        const inp = h('input', { type: 'number', inputmode: 'numeric', class: 'msl-type', min: 0, max: MAX[k], 'aria-label': `${name} in grams` }); inp.value = v;
        val.replaceWith(inp); inp.focus(); inp.select();
        const done = () => { if (!inp.isConnected) return; inp.replaceWith(val); if (inp.value !== '') put(+inp.value); };
        inp.onblur = done; inp.onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); done(); } };
      };
      show(); el.append(card);
    });
    const rec = h('button', { type: 'button', class: 'rec', text: 'Use the recommended split' });
    rec.onclick = () => { profile.macros = {}; profile.macroPct = {}; save(); macroSheet(); };
    el.append(rec);
  });
}
function fastSheet(){
  sheet('Fasting', (el, err) => {
    let mode = FAST_CHIPS.includes(fastHours()) ? fastHours() : 'custom';
    const hrs = rulerInput({ min: 1, max: 48, value: mode === 'custom' ? fastHours() : 14, unit: 'hours', label: 'Custom fast length', onChange: v => saveFastSettings({ hours: v }) });
    const custom = h('div', {}, hrs); custom.hidden = mode !== 'custom';
    const len = h('div', {}, label('Fast length', chips([...FAST_CHIPS.map(n => [n, n + 'h']), ['custom', 'Custom']], () => mode, v => {
      mode = v === '' ? mode : v; custom.hidden = mode !== 'custom';
      saveFastSettings({ hours: mode === 'custom' ? hrs.value() : mode });
    }, { label: 'Fast length' })), custom);
    len.hidden = !fastOn();
    const del = row('trash', 'Delete current fast', { chev: false, cls: 'sx-act', tap: r => confirmTap(r, 'Tap again to delete this fast', () => { deleteFast(); delBox.hidden = true; }) });
    const delBox = h('div', { class: 'sx-card flat' }, del); delBox.hidden = !(fastOn() && curFast());
    el.append(sw('Intermittent fasting', '', () => fastOn(), v => { saveFastSettings({ on: v }); if (v) setShown('fast', true); len.hidden = !v; delBox.hidden = !v || !curFast(); }), len, delBox);
  });
}
/* Water page: main container, secondary containers and daily goal (the setup flow's container editor). */
function waterPage(c){
  const m = mainCupOf(P()), ex = extraCupsOf(P());
  c.append(card('',
    row('flag', 'Daily goal', { value: volText(P().waterGoal || 64), tap: waterGoalSheet }),   // goal first (spec 11b)
    row('bottle', 'Main container', { value: `${m.name}, ${volText(m.oz)}`, tap: () => cupSheet('Main container', 'main') }),
    row('cup', 'Secondary containers', { value: ex.length ? String(ex.length) : 'None', tap: () => cupSheet('Secondary containers', 'extra') })));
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
    const rec = waterRecOz(+planBody().lb);
    const put = v => {
      const r = cleanCups(cupDraft(P()), Math.round(v)); if (r.err) return err(r.err);
      err(''); profile.waterGoal = Math.round(v); save();
    };
    const rl = volRuler(P().waterGoal || 64, put, { min: 20, max: 300, ozStep: 1, mlStep: 10, label: 'Daily water goal', big: true });
    const r = h('button', { type: 'button', class: 'rec', text: `Recommended: ${volText(rec)}` });
    r.onclick = () => { rl.setValue(isMetric() ? Math.round(rec * 29.5735 / 100) * 100 : Math.round(rec / 5) * 5); };
    el.append(rl, r);
  });
}

/* 3. Activity */
function activityCard(){
  const a = P().activity || {}, t = P().training || {};
  return card('Activity',
    row('activity', 'Activity level', { value: (ACTIVITY[a.level] || {}).name || 'Not set', tap: () => setupSheet('Activity level', ['activity'], d => { profile.activity = d.activity; recalc(); }) }),
    /* Training plans are in progress: the row holds the place and only shows a message (spec 11b). */
    row('training', 'Training plan', { value: 'In progress', chev: false, tap: () => toast('Training plans are in progress') }),
    row('thermo', 'Warm-up and cool-down', { value: 'Coming later' }));
}

/* 4. Eating preferences (the Food quality card uses Diet, Allergies, Complexity and Simplicity) */
function eatingCard(){
  const f = food(), al = (f.allergies || []).length + (f.allergyOther ? 1 : 0), dw = (fastSettings().daily || {}), win = fastOn() && dw.on;
  return card('Eating preferences', h('span', { 'data-card': 'eating', class: 'sx-anchor' }),
    row('diet', 'Diet', { value: pick(DIETS, f.diet || '') === 'No preference' || !f.diet ? 'Balanced' : pick(DIETS, f.diet), tap: () => sheet('Diet', el => el.append(dietGrid(() => f.diet || '', v => { f.diet = v; save(); }))) }),
    row('allergy', 'Allergies', { value: al ? String(al) : 'None', tap: () => sheet('Allergies', el => {
      f.allergies ||= [];
      el.append(chips(ALLERGENS.map(a => [a, a]), () => f.allergies, v => { f.allergies = v; save(); }, { multi: true, label: 'Allergies' }),
        label('Other', textIn(f.allergyOther, 80, v => { f.allergyOther = v.trim().slice(0, 80); save(); }, { 'aria-label': 'Other allergies' })));
    }) }),
    row('dislike', 'Disliked foods', { value: dislikes().length ? String(dislikes().length) : 'None', tap: () => open('Disliked foods', 'dislike', dislikesPage) }),
    row('meals', 'Meals per day', { value: String(f.meals || 3), tap: mealsSheet }),
    row('snack', 'Snacks and dessert', { value: snackWords(f), tap: () => sheet('Snacks and dessert', el => el.append(h('div', { class: 'sx-card flat rl-card' }, ...snackUI(f, save)))) }),
    row('cheat', 'Cheat day', { value: cheatWords(), tap: cheatSheet }),
    row('moon', 'Eating window', { value: win ? [timeText(dw.start), timeText(dw.end)] : 'Off', tap: nightSheet }),
    row('chef', 'Complexity and simplicity', { value: `${f.complexity || 3} and ${Math.min(4, f.simplicity || 2)}`, tap: () => sheet('Complexity and simplicity', el => el.append(...scaleUI(f, save))) }));
}
function mealsSheet(){
  sheet('Meals per day', el => {
    const f = food();
    el.append(rulerInput({ min: 1, max: 6, value: f.meals || 3, unit: v => v === 1 ? 'meal' : 'meals', label: 'Meals per day', big: true, onChange: v => { f.meals = v; save(); } }));
  });
}
/* Disliked foods (spec 10 and 11b): one list on the device, plate.dislikes, shared with the Meals tab later. */
const dislikes = () => store.get('plate.dislikes', []);
function dislikesPage(c){
  let q = '';
  const list = h('div');
  const draw = () => {
    const all = dislikes(), shown = all.filter(x => !q || x.toLowerCase().includes(q.toLowerCase()));
    list.innerHTML = '';
    if (!all.length){ list.append(h('p', { class: 'sx-empty', text: 'No disliked foods yet' })); return; }
    if (!shown.length){ list.append(h('p', { class: 'sx-empty', text: 'No matches' })); return; }
    list.append(card('', ...shown.map(name => {
      const del = h('button', { type: 'button', class: 'sx-del', 'aria-label': `Remove ${name}`, html: ico('trash') });
      del.onclick = () => { store.set('plate.dislikes', dislikes().filter(x => x !== name)); draw(); };
      return h('div', { class: 'sx-row still' }, circ('dislike'), h('span', { class: 'sx-lbl', text: name }), del);
    })));
  };
  const search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search disliked foods', autocomplete: 'off' });
  search.oninput = () => { q = search.value.trim(); draw(); };
  const addIn = h('input', { type: 'text', maxlength: 60, placeholder: 'Add a food', 'aria-label': 'Add a disliked food', autocomplete: 'off' });
  const addB = h('button', { type: 'button', class: 'btn primary', text: 'Add' });
  const add = () => {
    const v = addIn.value.trim().slice(0, 60); if (!v) return;
    const all = dislikes(); if (!all.some(x => x.toLowerCase() === v.toLowerCase())) all.push(v);
    store.set('plate.dislikes', all); addIn.value = ''; draw(); if (window.fx) fx.tick();
  };
  addB.onclick = add; addIn.onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); add(); } };
  c.append(h('div', { class: 'sx-addrow' }, addIn, addB), search, list);
  draw();
}
/* Cheat day sheet: the switch, what happens, the extra calories and the month calendar. */
function cheatSheet(){
  const f = food();
  sheet('Cheat day', el => {
    const cs = f.cheat = cheatSet(), box = h('div');
    const extra = h('div', {}, h('p', { class: 'rl-cap', text: 'Extra calories' }),
      rulerInput({ min: 100, max: 2000, step: 10, value: Math.round(cs.extra / 10) * 10, unit: 'kcal', label: 'Extra calories', onChange: v => { cs.extra = v; save(); } }));
    extra.hidden = cs.mode !== 'higher';
    box.append(h('p', { class: 'rl-cap', text: 'What happens' }),
      chips([['higher', 'Higher goal'], ['none', 'No goal']], () => cs.mode, v => { if (v){ cs.mode = v; extra.hidden = v !== 'higher'; save(); } }, { label: 'What happens' }),
      extra,
      h('div', { class: 'sx-card flat' }, row('calendar', 'Pick cheat days', { value: cheatWords() === 'Not picked' ? '' : cheatWords(), tap: () => calendarSheet(cheatSheet) })));
    box.hidden = !cs.on;
    el.append(sw('Cheat day', '', () => cs.on, v => { cs.on = v; box.hidden = !v; save(); }), box);
  });
}
/* Month calendar (pick cheat days): this month up to 12 ahead, weeks from Sunday, past days greyed. */
function calendarSheet(back){
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth(), 1), todayK = dayKey();
  let off = 0;
  const draft = {};   // month key -> picked day keys, for the months touched here
  const mkOf = o => monthKey(new Date(first.getFullYear(), first.getMonth() + o, 1));
  const picks = mk => draft[mk] || (draft[mk] = (Array.isArray(cheatMonth(mk)) ? cheatMonth(mk) : []).slice());
  const commit = noneHere => {
    Object.keys(draft).forEach(mk => { if (draft[mk].length) setCheatMonth(mk, draft[mk].sort()); else if (mk !== mkOf(off)) setCheatMonth(mk, cheatMonth(mk) === 'none' ? 'none' : undefined); });
    const here = mkOf(off);
    if (noneHere || !picks(here).length) setCheatMonth(here, 'none');
    render();
  };
  sheet('Cheat days', el => {
    const head = h('div', { class: 'cal-head' }), grid = h('div', { class: 'cal-grid', role: 'grid' }), count = h('p', { class: 'cal-count' });
    const prev = h('button', { type: 'button', class: 'cal-nav', 'aria-label': 'Previous month', html: ico('back') });
    const next = h('button', { type: 'button', class: 'cal-nav nx', 'aria-label': 'Next month', html: ico('back') });
    const title = h('h3', { class: 'cal-month' });
    prev.onclick = () => { if (off > 0){ off--; draw(); } };
    next.onclick = () => { if (off < 12){ off++; draw(); } };
    head.append(prev, title, next);
    const none = h('button', { type: 'button', class: 'rec cal-none', text: 'No cheat days this month' });
    none.onclick = () => { draft[mkOf(off)] = []; commit(true); ED.close(); if (back) setTimeout(back); };
    function draw(){
      const m = new Date(first.getFullYear(), first.getMonth() + off, 1), mk = mkOf(off), list = picks(mk);
      title.textContent = m.toLocaleDateString([], { month: 'long', year: m.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
      prev.disabled = off === 0; next.disabled = off === 12;
      grid.innerHTML = '';
      ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach(d => grid.append(h('span', { class: 'cal-dow', text: d, 'aria-hidden': 'true' })));
      for (let i = 0; i < m.getDay(); i++) grid.append(h('span'));
      const n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      for (let d = 1; d <= n; d++){
        const k = `${mk}-${String(d).padStart(2, '0')}`, on = list.includes(k), past = k < todayK;
        const b = h('button', { type: 'button', class: 'cal-day' + (on ? ' on' : '') + (k === todayK ? ' today' : ''), disabled: past, 'aria-pressed': String(on),
          'aria-label': new Date(m.getFullYear(), m.getMonth(), d).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) + (on ? ', cheat day' : '') },
          h('span', { text: String(d) }), on ? h('i', { html: ico('cheat') }) : null);
        b.onclick = () => { const i = list.indexOf(k); i < 0 ? list.push(k) : list.splice(i, 1); if (window.fx) fx.tick(); draw(); };
        grid.append(b);
      }
      count.textContent = `${list.length} cheat ${list.length === 1 ? 'day' : 'days'}`;
    }
    el.append(head, grid, count);
    draw();
    /* "No cheat days this month" sits under the Save button. */
    setTimeout(() => $('#sxEditDone').after(none));
  }, () => { commit(false); if (back) setTimeout(back); }, 'Save');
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
    const times = h('div', { class: 'tdrow' },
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
  /* Campus dining is a plain switch; off hides the other rows, the dining hall pages and the location pill. */
  const rows = [row('dining', 'Campus dining', { toggle: { get: () => !!schoolOf(P()), set: v => {
    profile.school = v ? 'umd' : ''; if (!v) profile.defWhere = ''; save(); menus = {}; fillWhere(); if (window.whereApi) whereApi.paint();
  } } })];
  if (umd) rows.push(
    row('home', 'Default hall', { value: hallShort(P().defWhere) || 'None', tap: () => sheet('Default hall', el => el.append(chips(halls.map(x => [x.id, hallShort(x.id)]), () => P().defWhere || '', v => { profile.defWhere = v; save(); fillWhere(); }, { col: true, label: 'Default hall' }))) }),
    row('ticket', 'Dining hall plan', { value: visits === 'unlimited' ? 'Unlimited' : visits ? `${visits} per week` : 'Not set', tap: () => sheet('Dining hall plan', el => el.append(visitsUI(() => food().visits, v => { food().visits = v; save(); }))) }),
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
    row('age', 'Age', { value: b.age ? String(b.age) : '', tap: () => sheet('Age', el => el.append(rulerInput({ min: 14, max: 100, value: b.age || 20, unit: 'years', label: 'Age', big: true, onChange: v => { b.age = v; recalc(); save(); } }))) }),
    row('sex', 'Sex', { value: pick(SEXES, b.sex), tap: () => sheet('Sex', el => el.append(chips(SEXES, () => b.sex, v => { if (v){ b.sex = v; recalc(); save(); } }, { label: 'Sex used in the calorie formula' }))) }),
    row('height', 'Height', { value: heightText(b), tap: () => sheet('Height', el => el.append(heightRuler(b, (ft, inch) => { b.ft = ft; b.inch = inch; recalc(); save(); }, { label: 'Height', big: true }))) })));
}

/* 8. Support */
function supportCard(){
  return card('Support', row('pencil', 'Request a change', { tap: () => window.open('https://forms.gle/vaHTfkvrnx9tD7Kx8', '_blank', 'noopener') }));
}

/* 9. Other */
function otherCard(){
  const last = store.get('plate.lastExport', 0);
  const del = row('trash', 'Delete all my data', { chev: false, cls: 'sx-act sx-danger', tap: r => confirmTap(r, 'Tap again to erase everything on this phone', () => {
    const wipe = () => { plateKeys().forEach(k => localStorage.removeItem(k)); location.reload(); };
    /* Also remove what this phone shared; never let a slow connection hold up the delete. */
    const left = window.yumApi ? yumApi.disconnect() : null;
    if (left) Promise.race([left, new Promise(ok => setTimeout(ok, 3000))]).then(wipe); else wipe();
  }) });
  return card('Other',
    row('sparkle', 'AI and API key', { value: provName(aiProv()), tap: aiSheet }),
    row('export', 'Export', { value: last ? new Date(last).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'Never', tap: exportData }),
    row('import', 'Import', { tap: () => { $('#sxImport').value = ''; $('#sxImport').click(); } }),
    window.yumApi && yumApi.available() ? row('shortcut', 'Connect meal planner', { value: yumApi.connected() ? 'On' : 'Off', tap: syncSheet }) : null,
    row('data', 'Share anonymous usage count', { toggle: { get: () => P().shareUsage !== false, set: v => { profile.shareUsage = v; save(); } } }),
    row('book', 'Nutrition advice sources', { tap: () => open('Nutrition advice sources', 'book', sourcesPage) }),
    row('info', 'App version', { value: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '' }),
    del);
}
/* Connect the Yum! meal planner (spec 16): make a sync code here or type the one Yum! made; once connected, show it and Disconnect. */
function syncSheet(){
  let typed = '';
  sheet('Connect meal planner', el => {
    const draw = () => {
      el.innerHTML = '';
      if (!yumApi.connected()){
        const make = h('button', { type: 'button', class: 'sync-btn', text: 'Make a sync code' });
        make.onclick = () => { typed = ''; yumApi.connect(Sync.newCode()).then(() => { if (el.isConnected && ED.open) draw(); }); draw(); };
        el.append(make, label('Or enter the code from the meal planner', textIn('', 60, v => { typed = v; }, { autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Sync code from the meal planner' })));
        return;
      }
      const copy = h('button', { type: 'button', class: 'sync-btn', text: 'Copy code' });
      copy.onclick = () => navigator.clipboard.writeText(yumApi.code()).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Press and hold the code to copy it'; });
      el.append(h('p', { class: 'sync-code', text: yumApi.code() }), copy,
        h('p', { class: 'hint', role: 'status', text: yumApi.status() }),
        h('p', { class: 'hint', text: 'Anyone with this code can read what your apps share, so keep it private.' }),
        h('div', { class: 'sx-card flat' }, row('close', 'Disconnect', { chev: false, cls: 'sx-act', tap: r => {
          if (!r.classList.contains('confirm')){ r.classList.add('confirm'); r.querySelector('.sx-lbl').textContent = 'Tap again to disconnect'; return; }
          yumApi.disconnect(); draw();
        } })));
    };
    draw();
    if (yumApi.connected()) yumApi.sync().then(() => { if (el.isConnected && ED.open && yumApi.connected()) draw(); });
  }, () => {
    if (yumApi.connected() || !typed.trim()) return;
    if (!Sync.cleanCode(typed)) return 'That code doesn’t look right. It has 26 letters and numbers.';
    yumApi.connect(typed).then(() => toast(yumApi.status()));
  });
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
    ['Dining hall foods', 'UMD Dining nutrition labels'],
    ['Barcode data', 'Open Food Facts (openfoodfacts.org), open database licence']
  ];
  c.append(h('div', { class: 'sx-card' }, ...src.map(([a, b]) => h('div', { class: 'sx-src' }, h('strong', { text: a }), h('span', { text: b })))),
    h('p', { class: 'sx-foot', text: 'Nutrition data: USDA FoodData Central' }),
    h('p', { class: 'sx-foot' }, 'Barcode data: ', h('a', { href: 'https://world.openfoodfacts.org', target: '_blank', rel: 'noopener', text: 'Open Food Facts' })),
    h('p', { class: 'sx-foot', text: 'Plate keeps your data on this phone. Only the AI request, the barcode number when you scan one and, if you connect your meal planner, an encrypted copy of what the two apps share leave it.' }));
}

/* ---------- Export and import (spec 15) ---------- */
/* The sync code is a secret and belongs to this phone, so it is never exported and an import leaves it alone. */
const SYNC_KEYS = ['plate.sync', 'plate.yum'];
const plateKeys = () => Object.keys(localStorage).filter(k => k.startsWith('plate.'));
/* One JSON file of everything Plate keeps on this phone, without the API keys, through the share/save sheet. */
async function exportData(){
  const data = {};
  plateKeys().filter(k => !SYNC_KEYS.includes(k)).forEach(k => { data[k] = localStorage.getItem(k); });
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
    plateKeys().filter(k => !SYNC_KEYS.includes(k)).forEach(k => localStorage.removeItem(k));
    Object.entries(j.data).forEach(([k, v]) => { if (k.startsWith('plate.') && !SYNC_KEYS.includes(k) && typeof v === 'string') localStorage.setItem(k, v); });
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
  if (k === 'cal'){ stack = []; ST.innerHTML = ''; push(makePage('Goal', 'target', goalPage, true), false); if (!D.open) D.showModal(); return; }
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
window.openSettings = openSettings; window.openSettingsAt = openSettingsAt; window.openCalSheet = calPopup;
$('#openSettings').onclick = openSettings;
$('#weightDlg').addEventListener('close', () => { if (D.open) refresh(); });
})();
