/* ---------- Setup flow (first launch, or "Run setup again" in settings) ----------
   Only "About you" is required. Every other section can be skipped, and anything left blank
   falls back to the middle case. Everything here can be changed later in settings. */

const petKeys = () => PET_KEYS;
const petName = k => PET_NAMES[k] || k;
const randPet = (not = []) => { const l = petKeys().filter(k => !not.includes(k)); return l[Math.floor(Math.random() * l.length)] || 'fox'; };
const petArt = (species, mood = 'happy') => petSVG(species, mood);

/* ---------- Plan math ---------- */
const ACTIVITY = {
  low:      { f: 1.2,  name: 'Mostly sitting',    hint: 'Desk, classes, driving. Few steps outside workouts.' },
  light:    { f: 1.3,  name: 'Lightly active',    hint: 'Some walking between classes or errands.' },
  moderate: { f: 1.4,  name: 'Moderately active', hint: 'On your feet a fair bit, lots of walking.' },
  high:     { f: 1.55, name: 'Very active',       hint: 'On your feet most of the day, or a physical job.' }
};
const LOSE_PACES = [0.25, 0.5, 0.75, 1], GAIN_PACES = [0.25, 0.5];
const bodyOk = b => b && b.age >= 14 && b.age <= 100 && b.ft >= 3 && b.ft <= 8 && b.lb >= 60 && b.lb <= 700 && (b.sex === 'm' || b.sex === 'f');
const heightIn = b => b.ft * 12 + (b.inch || 0);
/* Lowest weight in the healthy BMI range (18.5) for this height. */
const minHealthyLb = b => Math.ceil(18.5 * heightIn(b) * heightIn(b) / 703);
/* Daily calories for a body, activity level and goal. Activity is outside workouts, because logged workouts are added on top.
   floor: a conservative minimum (never below resting burn, and never below 1,200 / 1,500). */
function planCalories(b, activity, goal){
  const kg = b.lb * 0.45359237, cm = heightIn(b) * 2.54;
  const bmr = 10 * kg + 6.25 * cm - 5 * b.age + (b.sex === 'm' ? 5 : -161);
  const f = activity ? (ACTIVITY[activity.level] || ACTIVITY.moderate).f : 1.2;
  const maint = bmr * f, floor = Math.max(b.sex === 'm' ? 1500 : 1200, Math.round(bmr / 10) * 10);
  const type = (goal && goal.type) || 'maintain', pace = num(goal && goal.pace);
  const delta = type === 'lose' ? -pace * 500 : type === 'gain' ? pace * 500 : 0;
  const raw = Math.round((maint + delta) / 10) * 10, target = type === 'lose' ? Math.max(floor, raw) : raw;
  return { bmr, maint, floor, raw, target, clamped: type === 'lose' && raw < floor };
}
/* Fastest weight-loss pace allowed: 1 lb a week, or 1% of body weight if that's less, and never below the calorie floor. */
function paceOk(b, activity, pace){
  if (pace > Math.min(1, b.lb * 0.01) + 1e-9) return false;
  return !planCalories(b, activity, { type: 'lose', pace }).clamped;
}
const hourText = h => { const d = new Date(); d.setHours(h, 0, 0, 0); return d.toLocaleTimeString([], { hour: 'numeric' }); };
const GAINS = [['strength', 'Strength'], ['muscle', 'Muscle'], ['endurance', 'Endurance'], ['general', 'General fitness'], ['fatloss', 'Fat loss']];
const EQUIP = [['gym', 'Full gym'], ['dumbbells', 'Dumbbells'], ['bodyweight', 'Bodyweight only']];
const LEVELS = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DIETS = [['', 'No preference'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['pescatarian', 'Pescatarian'], ['halal', 'Halal'], ['kosher', 'Kosher']];
const ALLERGENS = ['Peanuts', 'Tree nuts', 'Dairy', 'Eggs', 'Gluten', 'Soy', 'Fish', 'Shellfish', 'Sesame'];
const OFTEN = [['never', 'Never'], ['sometimes', 'Sometimes'], ['daily', 'Most days']];
const COMPLEX = ['', 'Almost no work (heat up, pour, assemble)', 'A little work (one pan, under 15 min)', 'Some cooking (20 to 30 min)', 'Real cooking (30 to 45 min)', 'Happy to spend an hour'];
const SIMPLE = ['', 'Single plain foods (plain white rice)', 'One food with one addition (mac and cheese)', 'A simple combo (rice and chicken, a sandwich)', 'A dish with a few flavours', 'Multi-flavour dishes with sauces and layers'];
const VISITS = [[3, '3'], [5, '5'], [7, '7'], [10, '10'], [14, '14'], ['unlimited', 'Unlimited']];
function splitFor(days, goal){
  if (!days) return 'No set workout days yet. Log anything you do and it counts.';
  const base = days <= 2 ? 'Full body, twice a week' : days === 3 ? 'Full body, 3 days a week' : days === 4 ? 'Upper / lower, 4 days a week' : `Push / pull / legs, ${days} days a week`;
  return base + (goal === 'fatloss' || goal === 'endurance' ? ', with some cardio days' : '');
}

/* ---------- Draft state ---------- */
let S = null, setupMode = 'full', pageIx = 0, keyStep = 0, keyState = '', keyPets = [], popTimer = null;
const SECTIONS = [
  { name: 'About you' },
  { name: 'Goal', line: 'Okay, now about your goal.' },
  { name: 'Activity', line: 'Next up: how much you move.' },
  { name: 'Training', line: 'Now, how you like to train.' },
  { name: 'Food', line: 'Last part: food!' }
];
function draftFrom(p){
  p = p || {};
  const b = p.body || {};
  return {
    name: p.name || '', body: { age: b.age || '', ft: b.ft || '', inch: b.inch ?? '', lb: b.lb || '', sex: b.sex || '' },
    pet: Object.assign({ species: '', name: '', personality: 'cheerful' }, p.pet || {}),
    key: '', keyProv: p.provider || 'gemini', hadKey: !!(p && (p.keyG || p.keyA)),
    goal: Object.assign({ type: '', target: '', pace: 0.5 }, p.goal || {}),
    activity: Object.assign({ level: '', perWeek: null }, p.activity || {}),
    training: Object.assign({ type: '', length: null, days: [], equipment: '', level: '', autoRest: false, adjustMissed: false }, p.training || {}),
    food: Object.assign({ school: p.school === '' ? '' : 'umd', hall: p.defWhere || '', visits: null, diet: '', allergies: [], allergyOther: '', fastOn: false, fastHours: '', meals: null, snacks: '', dessert: '', complexity: 3, simplicity: 3 }, p.food || {}, (() => { const fs = typeof fastSettings === 'function' ? fastSettings() : {}; const dw = fs.daily || {}; return { fastOn: !!fs.on, fastHours: fs.on ? fs.hours : '', fastDaily: !!dw.on, fastFrom: dw.start || '21:00', fastTo: dw.end || '07:00', fastSince: dw.since || null }; })()),
    cups: cupDraft(p)
  };
}
/* Blank answers -> middle case */
function withDefaults(s){
  const t = s.training, a = s.activity, f = s.food;
  const perWeek = a.perWeek == null ? 3 : a.perWeek;
  return {
    goal: { type: s.goal.type || 'maintain', target: num(s.goal.target) || null, pace: s.goal.type && s.goal.type !== 'maintain' ? num(s.goal.pace) : 0 },
    activity: { level: a.level || 'moderate', perWeek },
    training: { type: t.type || 'general', length: t.length || 45, days: t.days.slice(), equipment: t.equipment || 'dumbbells', level: t.level || 'beginner', autoRest: !!t.autoRest, adjustMissed: !!t.adjustMissed },
    food: { school: f.school, hall: f.school ? f.hall : '', visits: f.school ? f.visits : null, diet: f.diet, allergies: f.allergies.slice(), allergyOther: f.allergyOther.trim().slice(0, 80),
      fasting: { on: !!f.fastOn, hours: num(f.fastHours) >= 1 && num(f.fastHours) <= 72 ? num(f.fastHours) : 12, daily: dailyPatch({ on: !!f.fastSince, since: f.fastSince }, f.fastOn && f.fastDaily && f.fastFrom && f.fastTo && f.fastFrom !== f.fastTo, f.fastFrom, f.fastTo) },
      meals: f.meals || 3, snacks: f.snacks || 'sometimes', dessert: f.dessert || 'sometimes', complexity: +f.complexity || 3, simplicity: +f.simplicity || 3 }
  };
}
const unlimited = () => S.food.school && S.food.visits === 'unlimited';

/* ---------- Tiny DOM helpers ---------- */
function h(tag, attrs, ...kids){
  const e = document.createElement(tag);
  for (const k in attrs || {}){
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => c != null && e.append(c));
  return e;
}
/* single choice chips; pass multi=true for a multi-select array */
function chips(opts, get, set, { multi = false, col = false, label = '' } = {}){
  const w = h('div', { class: 'schips' + (col ? ' col' : ''), role: multi ? 'group' : 'radiogroup', 'aria-label': label });
  const draw = () => {
    w.innerHTML = '';
    opts.forEach(([v, text, sub, disabled]) => {
      const on = multi ? get().includes(v) : get() === v;
      const b = h('button', { type: 'button', class: 'schip' + (on ? ' on' : ''), role: multi ? 'checkbox' : 'radio', 'aria-checked': String(on), disabled: !!disabled },
        h('span', { text }), sub ? h('small', { text: sub }) : null);
      b.onclick = () => {
        if (multi){ const l = get().slice(), i = l.indexOf(v); i < 0 ? l.push(v) : l.splice(i, 1); set(l); }
        else set(on ? '' : v);
        draw();
      };
      w.append(b);
    });
  };
  draw(); w.redraw = draw; return w;
}
const add = (el, ...kids) => el.append(...kids.flat().filter(k => k != null && k !== false));
const field = (label, ...kids) => h('div', { class: 'field' }, label ? h('span', { class: 'lbl', text: label }) : null, ...kids);
function numInput(id, val, attrs, onin){
  const i = h('input', Object.assign({ type: 'number', id, inputmode: 'decimal' }, attrs)); i.value = val ?? '';
  i.oninput = () => onin(i.value === '' ? '' : +i.value); return i;
}
function sw(label, sub, get, set){
  const inp = h('input', { type: 'checkbox', 'aria-label': label }); inp.checked = !!get(); inp.onchange = () => set(inp.checked);
  return h('div', { class: 'switchrow', style: 'border-top:none;padding-top:0' },
    h('div', {}, h('strong', { text: label }), sub ? h('small', { text: sub }) : null),
    h('label', { class: 'sw' }, inp, h('span')));
}
function slider(label, val, words, set){
  const out = h('span', { class: 'slv' }), r = h('input', { type: 'range', min: 1, max: 5, step: 1, 'aria-label': label });
  const show = () => { out.textContent = `${r.value}: ${words[+r.value]}`; };
  r.value = val; r.oninput = () => { set(+r.value); show(); }; show();
  return h('div', { class: 'field tune' }, h('span', { class: 'lbl', text: label }), r, out);
}

/* ---------- Pages ---------- */
const PAGES = [
  { id: 'welcome', sec: -1, draw(el){
      const sp = randPet();
      add(el, h('div', { class: 'spet wave' }, h('div', { class: 'sbub', text: 'Hi! Welcome to Plate.' }), h('div', { class: 'art', html: petArt(sp, 'excited') })),
        h('h2', { class: 'stitle', text: 'Let’s set things up' }),
        h('p', { class: 'lead', text: 'A few quick questions so your goals fit you. Only the first part is required, the rest you can skip. Everything stays on this phone and can be changed later in settings.' }));
    }, cta: 'Let’s go' },

  { id: 'about', sec: 0, draw(el){
      const b = S.body;
      const sex = chips([['m', 'Male'], ['f', 'Female']], () => b.sex, v => { b.sex = v; }, { label: 'Sex used in the formula' });
      const nameIn = h('input', { type: 'text', id: 'suName', autocomplete: 'given-name', maxlength: 30 }); nameIn.value = S.name; nameIn.oninput = () => { S.name = nameIn.value; };
      add(el, h('h2', { class: 'stitle', text: 'About you' }),
        h('p', { class: 'lead', text: 'Used to estimate how many calories you need. A starting point, not medical advice.' }),
        field('Your name', nameIn),
        h('div', { class: 'three field' },
          h('div', {}, h('label', { for: 'suAge', text: 'Age' }), numInput('suAge', b.age, { inputmode: 'numeric', min: 14, max: 100 }, v => { b.age = v; })),
          h('div', {}, h('label', { for: 'suFt', text: 'Height (ft)' }), numInput('suFt', b.ft, { inputmode: 'numeric', min: 3, max: 8 }, v => { b.ft = v; })),
          h('div', {}, h('label', { for: 'suIn', text: 'Inches' }), numInput('suIn', b.inch, { inputmode: 'numeric', min: 0, max: 11 }, v => { b.inch = v; }))),
        h('div', { class: 'field' }, h('label', { for: 'suLb', text: 'Weight (lb)' }), numInput('suLb', b.lb, { min: 60, max: 700 }, v => { b.lb = v; })),
        field('Sex used in the calorie formula', sex));
    },
    check(){
      const b = S.body;
      if (!S.name.trim()) return 'Add your name.';
      if (!(b.age >= 14 && b.age <= 100)) return 'Enter an age between 14 and 100.';
      if (!(b.ft >= 3 && b.ft <= 8) || !(+b.inch >= 0 && +b.inch <= 11)) return 'Enter your height in feet and inches.';
      if (!(b.lb >= 60 && b.lb <= 700)) return 'Enter a weight between 60 and 700 lb.';
      if (!b.sex) return 'Pick the sex to use in the formula.';
    } },

  { id: 'pet', sec: 0, draw(el){
      const p = S.pet, grid = h('div', { class: 'petgrid', role: 'radiogroup', 'aria-label': 'Pick a pet' });
      const nameIn = h('input', { type: 'text', id: 'suPetName', maxlength: 20, autocomplete: 'off' });
      const drawGrid = () => {
        grid.innerHTML = '';
        petKeys().forEach(k => {
          const b = h('button', { type: 'button', class: 'petpick' + (p.species === k ? ' on' : ''), role: 'radio', 'aria-checked': String(p.species === k), 'aria-label': petName(k) },
            h('div', { class: 'art', html: petArt(k, p.species === k ? 'excited' : 'happy') }), h('span', { text: petName(k) }));
          b.onclick = () => { p.species = k; nameIn.placeholder = petName(k); drawGrid(); };
          grid.append(b);
        });
      };
      drawGrid();
      nameIn.value = p.name; nameIn.placeholder = p.species ? petName(p.species) : 'Name your pet'; nameIn.oninput = () => { p.name = nameIn.value; };
      add(el, h('h2', { class: 'stitle', text: 'Pick your pet' }),
        h('p', { class: 'lead', text: 'Your pet keeps you company on the home screen. Tap it later for a surprise.' }),
        grid,
        h('div', { class: 'field' }, h('label', { for: 'suPetName', text: 'Name your pet' }), nameIn),
        field('Personality', chips([['cheerful', 'Cheerful'], ['chill', 'Chill'], ['sassy', 'Sassy']], () => p.personality, v => { p.personality = v || 'cheerful'; }, { label: 'Personality' })));
    },
    check(){ if (!S.pet.species) return 'Tap a pet to pick it.'; } },

  { id: 'key', sec: 0, draw: drawKey, check: checkKey, cta: () => keyStep < 3 ? 'Next' : (keyState === 'ok' || (S.hadKey && !S.key.trim()) ? 'Continue' : 'Check key') },

  { id: 'goal', sec: 1, draw(el){
      const g = S.goal, b = S.body, box = h('div'), cupBox = h('div', { class: 'cupedit' });
      const drawBox = () => {
        box.innerHTML = '';
        if (g.type !== 'lose' && g.type !== 'gain'){
          add(box, h('p', { class: 'hint', text: 'Maintain keeps your weight steady. Leave this blank and Plate uses maintain.' })); return;
        }
        const lose = g.type === 'lose', paces = lose ? LOSE_PACES : GAIN_PACES;
        const okP = v => !lose || paceOk(b, S.activity.level ? S.activity : { level: 'moderate' }, v);
        if (!paces.includes(+g.pace) || !okP(+g.pace)) g.pace = paces.filter(okP).slice(-1)[0] || paces[0];
        const tgt = numInput('suTarget', g.target, { min: 60, max: 700, placeholder: lose ? 'Optional' : 'Optional' }, v => { g.target = v; });
        const est = h('p', { class: 'res' });
        const showEst = () => {
          const pl = planCalories(b, S.activity.level ? S.activity : { level: 'moderate' }, { type: g.type, pace: g.pace });
          est.textContent = pl.clamped ? `Plate won’t go below ${fmt(pl.floor)} cal a day, so it uses that.` : `About ${fmt(pl.target)} cal a day.`;
        };
        const blocked = lose && paces.some(v => !okP(v));
        const pc = chips(paces.map(v => [v, `${v} lb`, 'a week', !okP(v)]), () => +g.pace, v => { g.pace = v || g.pace; showEst(); }, { label: 'Pace' });
        add(box, h('div', { class: 'field' }, h('label', { for: 'suTarget', text: 'Target weight (lb)' }), tgt),
          field(lose ? 'Pace' : 'Pace (slow gains are mostly muscle)', pc),
          blocked ? h('p', { class: 'hint', text: 'Faster paces are greyed out because they would need fewer calories than Plate’s safe minimum for your body, or more than 1% of your weight a week.' }) : null,
          est);
        showEst();
      };
      add(el, h('h2', { class: 'stitle', text: 'Your goal' }),
        h('p', { class: 'lead', text: 'Pick one, or skip to keep your weight steady.' }),
        chips([['lose', 'Lose weight'], ['maintain', 'Maintain'], ['gain', 'Gain weight']], () => g.type, v => { g.type = v; drawBox(); }, { label: 'Goal' }),
        box,
        h('h3', { class: 'sect', text: 'Your water container' }),
        h('p', { class: 'hint', style: 'margin:0 0 8px', text: 'Optional. Pick what you usually drink from. If you skip this, Plate uses a 16 oz bottle.' }),
        cupBox);
      drawBox(); cupEditor(cupBox, S.cups);
    },
    check(){
      const g = S.goal, b = S.body, t = num(g.target);
      if (g.type === 'lose' && g.target !== ''){
        if (!(t < b.lb)) return 'For losing weight, the target should be below your current weight.';
        const min = minHealthyLb(b);
        if (t < min) return `Plate can’t set a target below ${min} lb, the low end of the healthy range for your height.`;
      }
      if (g.type === 'gain' && g.target !== '' && !(t > b.lb && t <= 700)) return 'For gaining weight, the target should be above your current weight.';
      const cups = cleanCups(S.cups, waterRecOz(+b.lb)); if (cups.err) return cups.err;
    } },

  { id: 'activity', sec: 2, draw(el){
      const a = S.activity;
      add(el, h('h2', { class: 'stitle', text: 'How much you move' }),
        h('p', { class: 'lead', text: 'Not counting workouts. Those get added on top when you log them.' }),
        field('Daily activity', chips(Object.entries(ACTIVITY).map(([k, v]) => [k, v.name, v.hint]), () => a.level, v => { a.level = v; }, { col: true, label: 'Daily activity' })),
        field('Workouts per week', chips([[0, 'None'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6+']], () => a.perWeek, v => { a.perWeek = v === '' ? null : v; }, { label: 'Workouts per week' })),
        h('p', { class: 'hint', text: 'Leave blank for moderately active, 3 workouts a week.' }));
    } },

  { id: 'train1', sec: 3, draw(el){
      const t = S.training;
      add(el, h('h2', { class: 'stitle', text: 'Training' }),
        h('p', { class: 'lead', text: 'Used to plan workouts later. Skip if you don’t lift or train.' }),
        field('What kind of gains?', chips(GAINS, () => t.type, v => { t.type = v; }, { label: 'Kind of gains' })),
        field('Typical workout length', chips([[20, '20 min'], [30, '30 min'], [45, '45 min'], [60, '60 min'], [90, '90 min']], () => t.length, v => { t.length = v || null; }, { label: 'Workout length' })),
        field('Experience', chips(LEVELS, () => t.level, v => { t.level = v; }, { label: 'Experience' })));
    } },

  { id: 'train2', sec: 3, draw(el){
      const t = S.training;
      add(el, h('h2', { class: 'stitle', text: 'When and where' }),
        field('Days you can train', chips(DAYS.map(d => [d, d]), () => t.days, v => { t.days = v; }, { multi: true, label: 'Days you can train' })),
        field('Equipment', chips(EQUIP, () => t.equipment, v => { t.equipment = v; }, { label: 'Equipment' })),
        sw('Add rest days automatically', 'Builds rest days into your plan.', () => t.autoRest, v => { t.autoRest = v; }),
        sw('Adjust the plan after a missed day', 'Shifts the week instead of skipping that workout.', () => t.adjustMissed, v => { t.adjustMissed = v; }));
    } },

  { id: 'food1', sec: 4, draw(el){
      const f = S.food, box = h('div');
      const drawBox = () => {
        box.innerHTML = '';
        if (!f.school) return;
        const sel = h('select', { id: 'suHall' }); sel.add(new Option('None (choose each time)', ''));
        ((SCHOOLS[f.school] || {}).halls || []).forEach(x => sel.add(new Option(x.name, x.id)));
        sel.value = f.hall; sel.onchange = () => { f.hall = sel.value; };
        add(box, h('div', { class: 'field' }, h('label', { for: 'suHall', text: 'Default dining hall' }), sel),
          field('Dining hall visits per week', chips(VISITS, () => f.visits, v => { f.visits = v === '' ? null : v; }, { label: 'Visits per week' })));
      };
      add(el, h('h2', { class: 'stitle', text: 'Food' }),
        h('p', { class: 'lead', text: 'Plate can use dining hall menus to fill in calories for you.' }),
        field('Campus dining', chips([['umd', 'UMD'], ['', 'None']], () => f.school, v => { f.school = v; if (!v) f.hall = ''; drawBox(); }, { label: 'Campus dining' })),
        box);
      drawBox();
    } },

  { id: 'food2', sec: 4, draw(el){
      const f = S.food, other = h('input', { type: 'text', id: 'suAllergy', maxlength: 80, placeholder: 'Anything else' });
      other.value = f.allergyOther; other.oninput = () => { f.allergyOther = other.value; };
      add(el, h('h2', { class: 'stitle', text: 'Diet and allergies' }),
        field('Diet style', chips(DIETS, () => f.diet, v => { f.diet = v; }, { label: 'Diet style' })),
        field('Allergies', chips(ALLERGENS.map(a => [a, a]), () => f.allergies, v => { f.allergies = v; }, { multi: true, label: 'Allergies' })),
        h('div', { class: 'field' }, h('label', { for: 'suAllergy', text: 'Other allergies' }), other));
    } },

  { id: 'food3', sec: 4, show: () => !unlimited(), draw(el){
      const f = S.food;
      let lenMode = FAST_CHIPS.includes(+f.fastHours) ? +f.fastHours : f.fastHours === '' || f.fastHours == null ? 12 : 'custom';
      if (f.fastHours === '' || f.fastHours == null) f.fastHours = 12;
      const hrsIn = numInput('suFastH', lenMode === 'custom' ? f.fastHours : '', { min: 1, max: 72, step: 0.5, placeholder: '12' }, v => { f.fastHours = v; });
      const custom = h('div', { class: 'field' }, h('label', { for: 'suFastH', text: 'Hours (blank means 12)' }), hrsIn);
      custom.hidden = lenMode !== 'custom';
      const lenChips = chips([...FAST_CHIPS.map(n => [n, n + 'h']), ['custom', 'Custom']], () => lenMode, v => {
        lenMode = v === '' ? lenMode : v;
        custom.hidden = lenMode !== 'custom';
        if (lenMode === 'custom'){ f.fastHours = hrsIn.value === '' ? '' : +hrsIn.value; hrsIn.focus(); } else f.fastHours = lenMode;
      }, { label: 'Default fast length' });
      const hrs = h('div', {}, field('Default fast length', lenChips), custom);
      const tIn = (id, get, set) => { const i = h('input', { type: 'time', id }); i.value = get(); i.oninput = () => set(i.value); return i; };
      const times = h('div', { class: 'twotime' },
        h('div', { class: 'field' }, h('label', { for: 'suFastFrom', text: 'Starts at' }), tIn('suFastFrom', () => f.fastFrom, v => { f.fastFrom = v; })),
        h('div', { class: 'field' }, h('label', { for: 'suFastTo', text: 'Ends at' }), tIn('suFastTo', () => f.fastTo, v => { f.fastTo = v; })));
      times.hidden = !f.fastDaily;
      const daily = h('div', {}, sw('Daily night window', 'Optional. A fast starts and ends on its own every night. Otherwise you start each fast from the Fasting card.', () => f.fastDaily, v => { f.fastDaily = v; times.hidden = !v; }), times);
      hrs.hidden = daily.hidden = !f.fastOn;
      add(el, h('h2', { class: 'stitle', text: 'Eating rhythm' }),
        sw('Intermittent fasting', 'Adds a Fasting card to Home where you start and end each fast. Logging food is always allowed.', () => f.fastOn, v => { f.fastOn = v; hrs.hidden = daily.hidden = !v; }), hrs, daily,
        field('Meals per day', chips([[2, '2'], [3, '3'], [4, '4'], [5, '5']], () => f.meals, v => { f.meals = v || null; }, { label: 'Meals per day' })),
        field('Snacks', chips(OFTEN, () => f.snacks, v => { f.snacks = v; }, { label: 'Snacks' })),
        field('Dessert', chips(OFTEN, () => f.dessert, v => { f.dessert = v; }, { label: 'Dessert' })));
    } },

  { id: 'food4', sec: 4, show: () => !unlimited(), draw(el){
      const f = S.food;
      add(el, h('h2', { class: 'stitle', text: 'How you like to eat' }),
        h('p', { class: 'lead', text: 'Plain food is great. Plate plans around what feels easy for you and won’t push you toward fancier food.' }),
        slider('Meal complexity: how much work a meal is to make', f.complexity, COMPLEX, v => { f.complexity = v; }),
        slider('Food simplicity: how plain the food itself is', f.simplicity, SIMPLE, v => { f.simplicity = v; }));
    } },

  { id: 'done', sec: 5, draw: drawPlan, cta: 'Start using Plate' }
];

/* ---------- API key cards ---------- */
const KEY_STEPS = [
  { title: 'Sign in to Google AI Studio', body: 'Open Google AI Studio and sign in with any Google account. The key is free.' },
  { title: 'Click “Create API key”', body: 'Tap the “Create API key” button. If it asks about a project, pick the one it suggests.' },
  { title: 'Copy it', body: 'Your new key starts with AIza. Tap the copy button next to it, then come back here.' },
  { title: 'Paste it here', body: '' }
];
function drawKey(el){
  if (keyPets.length !== 4){ keyPets = []; for (let i = 0; i < 4; i++) keyPets.push(randPet(keyPets)); }
  const st = KEY_STEPS[keyStep];
  add(el, h('h2', { class: 'stitle', text: 'Connect the AI' }),
    h('p', { class: 'lead', text: 'Plate uses AI to read food photos and descriptions. It needs your own free key from Google. Takes about two minutes.' }));
  const card = h('div', { class: 'keycard' },
    h('div', { class: 'keypet' }, h('div', { class: 'art', html: petArt(keyPets[keyStep], keyStep === 3 && keyState === 'ok' ? 'excited' : 'happy') })),
    h('div', { class: 'keybody' }, h('small', { class: 'kstep', text: `Step ${keyStep + 1} of 4` }), h('h3', { text: st.title }), st.body ? h('p', { text: st.body }) : null));
  if (keyStep === 0) card.querySelector('.keybody').append(h('a', { class: 'btn primary klink', href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener noreferrer', text: 'Open Google AI Studio' }));
  if (keyStep === 3){
    const inp = h('input', { type: 'text', id: 'suKey', class: 'secret', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-lpignore': 'true', 'data-1p-ignore': true, placeholder: 'AIza…', 'aria-label': 'API key' });
    inp.value = S.key; inp.oninput = () => { S.key = inp.value.trim(); keyState = ''; showKeyMsg(); syncCta(); };
    const paste = h('button', { type: 'button', class: 'btn', text: 'Paste' });
    paste.onclick = async () => {
      try { const t = (await navigator.clipboard.readText()).trim(); if (t){ inp.value = t; S.key = t; keyState = ''; checkKey(); } else keyMsg('Nothing copied yet. Copy the key in AI Studio first.', true); }
      catch { keyMsg('Couldn’t read the clipboard. Long-press the box and choose Paste.', true); }
    };
    card.querySelector('.keybody').append(h('div', { class: 'lrow' }, inp, paste), h('p', { class: 'hint', id: 'suKeyMsg', role: 'status' }));
  }
  add(el, card);
  const dots = h('div', { class: 'kdots', 'aria-hidden': 'true' }); KEY_STEPS.forEach((_, i) => dots.append(h('i', { class: i === keyStep ? 'on' : '' })));
  const nav = h('div', { class: 'knav' });
  if (keyStep > 0){ const b = h('button', { type: 'button', class: 'rec', text: 'Previous step' }); b.onclick = () => { keyStep--; drawPage(); }; nav.append(b); }
  if (keyStep < 3){ const b = h('button', { type: 'button', class: 'rec', text: 'I already have a key' }); b.onclick = () => { keyStep = 3; drawPage(); }; nav.append(b); }
  add(el, dots, nav,
    h('p', { class: 'keysafe', text: '🔒 Your key stays on this phone and is only sent to the AI service to run your requests. Don’t share it with anyone.' }));
  const skip = h('button', { type: 'button', class: 'btn ghost', text: 'Skip for now' });
  skip.onclick = () => { S.key = ''; keyState = 'skipped'; go(1); };
  add(el, skip);
  if (keyStep === 3) showKeyMsg();
}
function keyMsg(t, err){ const m = $('#suKeyMsg'); if (m){ m.textContent = t; m.classList.toggle('err', !!err); } }
function showKeyMsg(){
  if (keyState === 'ok') keyMsg('✓ It works! You’re all set.');
  else if (keyState === 'bad') keyMsg('That key didn’t work. Check that you copied the whole thing, or make a new one.', true);
  else if (keyState === 'offline') keyMsg('Couldn’t reach the AI service to check. Check your connection, or tap Continue to use the key anyway.', true);
  else if (S.hadKey && !S.key) keyMsg('You already have a key saved. Paste a new one to replace it, or continue.');
  else keyMsg('');
}
async function verifyKey(key){
  const anth = /^sk-ant-/.test(key);
  try {
    const r = anth
      ? await fetch('https://api.anthropic.com/v1/models?limit=1', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } })
      : await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { headers: { 'x-goog-api-key': key } });
    return { prov: anth ? 'anthropic' : 'gemini', state: r.ok ? 'ok' : (r.status >= 400 && r.status < 500 && r.status !== 429 ? 'bad' : 'offline') };
  } catch { return { prov: anth ? 'anthropic' : 'gemini', state: 'offline' }; }
}
let keyBusy = false;
function checkKey(){
  if (keyStep < 3){ keyStep++; drawPage(); return 'stay'; }
  if (keyState === 'ok' || keyState === 'offline') return;     // verified, or user chose to use it anyway
  if (!S.key){ if (S.hadKey) return; return 'Paste your key, or tap “Skip for now”.'; }
  if (keyBusy) return 'stay';
  keyBusy = true; keyMsg('Checking…'); $('#suNext').disabled = true;
  verifyKey(S.key).then(r => {
    keyBusy = false; $('#suNext').disabled = false;
    keyState = r.state; S.keyProv = r.prov; showKeyMsg(); syncCta();
    if (r.state === 'ok'){
      const art = document.querySelector('.keypet .art'); if (art) art.innerHTML = petArt(keyPets[3], 'excited');
      setTimeout(() => { if (PAGES[pageIx].id === 'key' && keyState === 'ok') go(1); }, 900);
    }
  });
  return 'stay';
}

/* ---------- Finish screen ---------- */
/* "3 bottles of 32 oz" for the plan screen. */
function cupCount2(goal){ const c = cleanCups(S.cups).main || DEF_MAIN, n = Math.ceil(goal / c.oz); return `${n} ${n === 1 ? c.name.toLowerCase() : c.name.toLowerCase().replace(/s?$/, 's')} of ${ozText(c.oz)} oz`; }
function planNow(){
  const d = withDefaults(S), pl = planCalories(S.body, d.activity, d.goal);
  return { d, pl, water: waterRecOz(+S.body.lb), macros: macroRec(pl.target) };
}
function drawPlan(el){
  const { d, pl, water, macros } = planNow(), g = d.goal;
  const goalLine = g.type === 'lose' ? `To lose about ${g.pace} lb a week${g.target ? `, toward ${g.target} lb` : ''}.` : g.type === 'gain' ? `To gain about ${g.pace} lb a week${g.target ? `, toward ${g.target} lb` : ''}.` : 'To keep your weight steady.';
  const days = d.training.days.length || d.activity.perWeek;
  add(el, h('div', { class: 'spet' }, h('div', { class: 'sbub', text: S.pet.name.trim() ? `${S.pet.name.trim()} says: looking good!` : 'Looking good!' }), h('div', { class: 'art', html: petArt(S.pet.species || 'fox', 'proud') })),
    h('h2', { class: 'stitle', text: 'Here’s your plan' }),
    h('div', { class: 'plan' },
      h('div', { class: 'prow' }, h('span', { text: 'Calories' }), h('b', { text: `${fmt(pl.target)} a day` }), h('small', { text: goalLine + (pl.clamped ? ` Plate keeps you at or above ${fmt(pl.floor)} cal a day.` : '') })),
      h('div', { class: 'prow' }, h('span', { text: 'Macros' }), h('b', { text: `P ${macros.p}g · C ${macros.c}g · F ${macros.f}g` }), h('small', { text: `Plus ${macros.fiber}g fiber.` })),
      h('div', { class: 'prow' }, h('span', { text: 'Water' }), h('b', { text: `${water} oz a day` }), h('small', { text: `Recommended for your weight. Your Water card shows it as ${cupCount2(water)}.` })),
      h('div', { class: 'prow' }, h('span', { text: 'Workouts' }), h('b', { text: splitFor(Math.min(6, days), d.training.type) }), h('small', { text: `${d.training.length} min sessions, ${((EQUIP.find(e => e[0] === d.training.equipment) || [])[1] || '').toLowerCase()}.` }))),
    h('p', { class: 'smart', text: 'Smart plan is on: calories you burn in logged workouts are added to that day’s goal, so you can eat a bit more on active days.' }),
    !S.key && !S.hadKey ? h('p', { class: 'hint', text: 'No AI key yet, so photo and describe logging are off for now. Add one anytime in settings.' }) : null,
    h('p', { class: 'hint', text: 'All of this can be changed anytime in settings.' }));
}

/* ---------- Flow ---------- */
const visible = () => PAGES.filter(p => (setupMode !== 'key' || p.id === 'key') && (!p.show || p.show()));
function syncCta(){
  const p = PAGES[pageIx], c = typeof p.cta === 'function' ? p.cta() : p.cta;
  $('#suNext').textContent = setupMode === 'key' && p.id === 'key' && keyStep === 3 && keyState === 'ok' ? 'Use this key' : (c || 'Continue');
}
function drawProgress(){
  const steps = visible().filter(p => p.sec >= 0 && p.sec <= 4), i = steps.indexOf(PAGES[pageIx]);
  const done = PAGES[pageIx].sec > 4 ? steps.length : Math.max(0, i);
  const bar = $('#suProg'); bar.hidden = setupMode === 'key' || PAGES[pageIx].sec < 0;
  $('#suFill').style.width = (done / steps.length * 100) + '%';
  bar.setAttribute('aria-valuenow', Math.round(done / steps.length * 100));
  const ticks = $('#suTicks'); ticks.innerHTML = '';
  SECTIONS.forEach((s, n) => { const k = steps.findIndex(p => p.sec === n); if (k > 0) ticks.append(h('i', { style: `left:${k / steps.length * 100}%` })); });
  const sec = SECTIONS[PAGES[pageIx].sec];
  $('#suSec').textContent = sec ? sec.name : '';
}
function drawPage(){
  const p = PAGES[pageIx], el = $('#suBody'); el.innerHTML = ''; $('#suErr').textContent = '';
  p.draw(el);
  $('#suBack').hidden = setupMode !== 'key' && visible().indexOf(p) <= 0;
  $('#suSkip').hidden = setupMode === 'key' || !(p.sec >= 1 && p.sec <= 4);
  $('#suClose').hidden = setupMode === 'full' && !profile;
  drawProgress(); syncCta();
  el.scrollTop = 0; $('#setupDlg').scrollTop = 0;
}
function popPet(line, then){
  clearTimeout(popTimer);
  const pop = $('#suPop'); pop.innerHTML = '';
  pop.append(h('div', { class: 'spet' }, h('div', { class: 'sbub', text: line }), h('div', { class: 'art', html: petArt(randPet(), 'excited') })));
  pop.hidden = false; requestAnimationFrame(() => pop.classList.add('in'));
  const fin = () => { clearTimeout(popTimer); pop.onclick = null; pop.classList.remove('in'); pop.hidden = true; then(); };
  pop.onclick = fin; popTimer = setTimeout(fin, 1500);
}
function go(dir){
  const list = visible(), cur = list.indexOf(PAGES[pageIx]), nxt = list[cur + dir];
  if (setupMode === 'key' && dir > 0) return finishKeyOnly();
  if (!nxt){ if (dir > 0) finishSetup(); else if (setupMode === 'key') $('#setupDlg').close(); return; }
  const from = PAGES[pageIx]; pageIx = PAGES.indexOf(nxt);
  if (nxt.id === 'key' && dir < 0) keyStep = 3;
  if (dir > 0 && nxt.sec > from.sec && nxt.sec >= 1 && from.sec >= 0){
    const line = nxt.sec <= 4 ? SECTIONS[nxt.sec].line : 'All done! Here’s your plan.';
    drawProgress(); popPet(line, drawPage);
  } else drawPage();
}
function next(){
  const p = PAGES[pageIx], err = p.check && p.check();
  if (err === 'stay') return;
  if (err){ $('#suErr').textContent = err; return; }
  go(1);
}
function skipSection(){
  const sec = PAGES[pageIx].sec;
  if (sec === 1) S.goal = { type: '', target: '', pace: 0.5 };
  if (sec === 2) S.activity = { level: '', perWeek: null };
  if (sec === 3) S.training = draftFrom({}).training;
  if (sec === 4){ const f = draftFrom({}).food; f.school = S.food.school; f.hall = S.food.hall; S.food = f; }
  const list = visible(), last = list.filter(p => p.sec === sec).pop();
  pageIx = PAGES.indexOf(last); go(1);
}
function finishSetup(){
  const { d, pl, water } = planNow(), base = profile || {}, cons = cleanCups(S.cups);
  if (cons.err){ $('#suErr').textContent = cons.err; return; }
  const b = S.body, key = S.key.trim(), prov = key ? S.keyProv : (base.provider || 'gemini');
  profile = Object.assign({}, base, {
    name: S.name.trim().slice(0, 30), body: { age: +b.age, ft: +b.ft, inch: +b.inch || 0, lb: +b.lb, sex: b.sex },
    calMode: 'est', calGoal: pl.target, macros: base.macros || {}, macroPct: base.macroPct || {}, waterGoal: water,
    school: d.food.school, defWhere: d.food.hall, geo: !!base.geo && !!d.food.school,
    theme: base.theme || 'lavender', light: !!base.light, provider: prov,
    keyG: prov === 'gemini' && key ? key : (base.keyG || ''), keyA: prov === 'anthropic' && key ? key : (base.keyA || ''),
    modelG: base.modelG || '', modelA: base.modelA || '',
    addBurn: true, confirmLog: base.confirmLog !== false,
    pet: { species: S.pet.species, name: (S.pet.name.trim() || petName(S.pet.species)).slice(0, 20), personality: S.pet.personality || 'cheerful' },
    goal: d.goal, activity: d.activity, training: d.training, food: d.food, mainCup: cons.main, containers: cons.extra, setupDone: true
  });
  store.set('plate.profile', profile);
  $('#setupDlg').close();
  menus = {}; fillWhere(); applyTheme(profile.theme, profile.light); render();
  if (typeof petRefresh === 'function') petRefresh();
}
function finishKeyOnly(){
  const key = S.key.trim(); if (!key){ $('#setupDlg').close(); return; }
  /* settings is open underneath: drop the key into its fields so Save keeps it */
  if (dlg.open){
    provVals[provCur] = { key: $('#sKey').value.trim(), model: $('#sModel').value.trim() };
    provCur = S.keyProv; $('#sProv').value = provCur; provVals[provCur] = Object.assign({}, provVals[provCur], { key }); showProv();
    $('#setErr').textContent = 'Key added. Tap Save to keep it.';
  } else if (profile){
    profile.provider = S.keyProv; profile[S.keyProv === 'gemini' ? 'keyG' : 'keyA'] = key; store.set('plate.profile', profile); render();
  }
  $('#setupDlg').close();
}

function openSetup(mode = 'full'){
  setupMode = mode; S = draftFrom(profile); keyStep = 0; keyState = ''; keyPets = [];
  if (mode === 'key'){ keyStep = 0; pageIx = PAGES.findIndex(p => p.id === 'key'); }
  else pageIx = 0;
  if (!profile) applyTheme('lavender');
  drawPage();
  const d = $('#setupDlg'); if (!d.open) d.showModal();
}

/* ---------- DOM shell ---------- */
document.body.append(h('dialog', { id: 'setupDlg', class: 'setup', 'aria-label': 'Set up Plate' },
  h('div', { class: 'shead' },
    h('button', { type: 'button', class: 'icon', id: 'suBack', 'aria-label': 'Back', text: '‹' }),
    h('div', { class: 'sprog', id: 'suProg', role: 'progressbar', 'aria-label': 'Setup progress', 'aria-valuemin': 0, 'aria-valuemax': 100 },
      h('small', { id: 'suSec' }), h('div', { class: 'strack' }, h('i', { id: 'suFill' }), h('div', { id: 'suTicks' }))),
    h('button', { type: 'button', class: 'rec', id: 'suSkip', text: 'Skip' }),
    h('button', { type: 'button', class: 'icon', id: 'suClose', 'aria-label': 'Close setup', html: ico('close') })),
  h('div', { class: 'sbody', id: 'suBody' }),
  h('div', { class: 'sfoot' }, h('p', { class: 'hint err', id: 'suErr', role: 'alert' }), h('button', { type: 'button', class: 'btn primary', id: 'suNext', text: 'Continue' })),
  h('div', { class: 'spop', id: 'suPop', hidden: true })));
$('#suNext').onclick = next;
$('#suBack').onclick = () => { if (PAGES[pageIx].id === 'key' && keyStep > 0 && setupMode === 'key'){ keyStep--; drawPage(); } else if (setupMode === 'key') $('#setupDlg').close(); else go(-1); };
$('#suSkip').onclick = skipSection;
$('#suClose').onclick = () => $('#setupDlg').close();
$('#setupDlg').addEventListener('cancel', e => { if (!profile) e.preventDefault(); });
$('#sKeyGuide').onclick = () => openSetup('key');
$('#sRerun').onclick = () => { applyTheme(profile.theme, profile.light); dlg.close(); openSetup('full'); };

/* ---------- No key: photo and describe logging are off ---------- */
function syncNoKey(){
  const none = !aiKey(), st = $('#status'); if (!st) return;
  ['#food', '#photoBtn'].forEach(s => { const e = $(s); if (e) e.hidden = none; });
  const lb = $('#logBtn'); if (lb && lb.parentElement) lb.parentElement.style.display = none ? 'none' : '';
  if (none && $('#preview')) $('#preview').style.display = 'none';
  let n = $('#noKeyNote');
  if (none && !n){
    n = h('div', { id: 'noKeyNote', class: 'nokey' },
      h('p', { text: 'Photo and describe logging need a free AI key. Favorites, water and workouts work without one.' }),
      h('button', { type: 'button', class: 'btn', text: 'Add a key' }));
    n.querySelector('button').onclick = () => openSetup('key');
    st.before(n);
  }
  if (n) n.hidden = !none;
}
