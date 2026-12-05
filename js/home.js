/* ---------- Home: pet scene, week strip, card stack, sheets and the + quick menu ---------- */
(function(){
const NS = 'http://www.w3.org/2000/svg';
const fmt = n => Math.round(n).toLocaleString();
const shortDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }); };
const keyDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const selKey = () => activeDay || dayKey();
const isFuture = () => selKey() > dayKey();

/* ---- dialogs: [data-close] buttons, tap outside to close ---- */
document.querySelectorAll('dialog').forEach(dl => {
  dl.querySelectorAll('[data-close]').forEach(b => b.onclick = () => dl.close());
  if (dl.matches('.sheet, .qmenu, .popmenu')) dl.addEventListener('click', e => {
    const r = dl.getBoundingClientRect();
    if (e.target === dl && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dl.close();
  });
});

/* ---- ring helper: keeps the same elements so the arc animates between values ---- */
function ring(box, frac, text){
  let svg = box.querySelector('svg');
  if (!svg){
    box.innerHTML = '<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25" class="rg-t"/><circle cx="30" cy="30" r="25" class="rg-a"/><text x="30" y="30" class="rg-x"></text></svg>';
    svg = box.querySelector('svg');
  }
  const a = svg.querySelector('.rg-a'), C = 2 * Math.PI * 25;
  a.style.strokeDasharray = C; a.style.strokeDashoffset = C * (1 - Math.max(0, Math.min(1, frac)));
  svg.querySelector('.rg-x').textContent = text || '';
}

/* ---- pet scene ---- */
function drawScene(){
  const night = isNight();
  document.getElementById('scene').classList.toggle('night', night);
  const sky = night ? ['#1b1640', '#3a2f72'] : ['#cbbdff', '#efe9ff'];
  const stars = night ? [[40, 40], [90, 70], [150, 30], [250, 55], [330, 35], [370, 80], [200, 90], [60, 110]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.4 : 2}" fill="#fff" opacity=".8"/>`).join('') : '';
  const orb = night ? '<circle cx="330" cy="70" r="20" fill="#f3efff"/><circle cx="340" cy="63" r="18" fill="#3a2f72"/>' : '<circle cx="330" cy="72" r="22" fill="#fff6d6"/>';
  const clouds = night ? '' : '<g fill="#fff" opacity=".85"><ellipse cx="80" cy="70" rx="30" ry="10"/><ellipse cx="100" cy="62" rx="20" ry="10"/><ellipse cx="230" cy="48" rx="24" ry="8"/></g>';
  const hill1 = night ? '#4b3f8a' : '#b6a4f5', hill2 = night ? '#3a3070' : '#9d88ee', house = night ? '#5b4f9c' : '#f4f0ff', roof = night ? '#2a2358' : '#7f6ad9', win = night ? '#ffe9a6' : '#cbbdff';
  document.getElementById('sceneBg').innerHTML =
    `<defs><linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>`
    + `<rect width="400" height="320" fill="url(#skyg)"/>${stars}${orb}${clouds}`
    + `<path d="M0 220C70 180 150 190 220 215S350 200 400 185V320H0z" fill="${hill1}"/>`
    + `<g transform="translate(262 170)"><rect x="0" y="22" width="46" height="34" rx="4" fill="${house}"/><path d="M-6 26L23 0L52 26z" fill="${roof}"/><rect x="9" y="32" width="10" height="10" rx="2" fill="${win}"/><rect x="27" y="36" width="10" height="20" rx="2" fill="${roof}"/></g>`
    + `<path d="M0 250C90 225 170 240 250 260S360 255 400 240V320H0z" fill="${hill2}"/>`;
}
window.onPetMood = (petName, moodName) => { lastMood = [petName, moodName]; drawStatus(); };
let lastMood = null;
function drawStatus(){
  const st = $('#sceneStatus');
  if (typeof fastRunning === 'function' && fastRunning()){ st.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>Fasting'; return; }
  st.textContent = lastMood ? `${lastMood[0]} is ${lastMood[1].toLowerCase()}` : '';
}
$('#sceneSet').onclick = () => $('#openSettings').click();
$('#sceneStreak').onclick = () => $('#streakBtn').click();
$('#todayPill').onclick = () => $('#weekBar').scrollIntoView({ behavior: 'smooth', block: 'start' });

/* ---- week strip (Monday first) ---- */
const monday = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
let weekStart = monday(new Date());
function renderWeek(){
  const sel = selKey(), tk = dayKey();
  document.querySelectorAll('.wk-days').forEach(box => { box.innerHTML = '';
  for (let i = 0; i < 7; i++){
    const d = new Date(weekStart); d.setDate(d.getDate() + i);
    const k = dayKey(d), b = document.createElement('button');
    b.type = 'button'; b.className = 'wk-d' + (k === sel ? ' sel' : '') + (k === tk ? ' today' : '') + (k > tk ? ' future' : '');
    b.setAttribute('role', 'option'); b.setAttribute('aria-selected', k === sel);
    b.setAttribute('aria-label', d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) + (hasFood(k) ? ', food logged' : ''));
    b.innerHTML = `<small>${'MTWTFSS'[i]}</small><b>${d.getDate()}</b><i${hasFood(k) ? '' : ' class="no"'}></i>`;
    b.onclick = () => selectDay(k);
    box.append(b);
  }
  });
  document.querySelectorAll('.wk-today-txt').forEach(t => t.textContent = sel === tk ? 'Today' : shortDate(sel));
  $('#todayPillTxt').textContent = sel === tk ? 'Today' : shortDate(sel);
}
function selectDay(k){
  activeDay = k === dayKey() ? null : k;
  weekStart = monday(keyDate(k));
  const n = $('#viewNote');
  n.hidden = !activeDay;
  n.textContent = !activeDay ? '' : k > dayKey() ? `${shortDate(k)} hasn't happened yet, so it's view only.` : `Showing ${shortDate(k)}. Anything you add goes to that day.`;
  render(); renderWeek();
}
window.selectDay = selectDay;
document.querySelectorAll('.wk-days').forEach(function swipe(el){
  let x0 = null, y0 = 0;
  el.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
  el.addEventListener('pointerup', e => {
    if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)){
      weekStart.setDate(weekStart.getDate() + (dx < 0 ? 7 : -7));
      el.classList.remove('slide-l', 'slide-r'); void el.offsetWidth; el.classList.add(dx < 0 ? 'slide-l' : 'slide-r');
      renderWeek();
    }
  });
  el.addEventListener('pointercancel', () => { x0 = null; });
  /* A swipe must not also count as a tap on a day. */
  el.addEventListener('click', e => { if (Math.abs((e.clientX || 0) - (x0 || e.clientX || 0)) > 10) e.stopPropagation(); }, true);
});

/* ---- month picker ---- */
let mCur = new Date();
function renderMonth(){
  const y = mCur.getFullYear(), m = mCur.getMonth(), tk = dayKey(), sel = selKey();
  $('#mTitle').textContent = new Date(y, m, 1).toLocaleDateString([], { month: 'long', year: 'numeric' });
  const g = $('#mGrid'); g.innerHTML = '';
  for (let i = 0; i < (new Date(y, m, 1).getDay() + 6) % 7; i++) g.append(document.createElement('div'));
  for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++){
    const k = dayKey(new Date(y, m, d)), b = document.createElement('button');
    b.type = 'button'; b.textContent = d;
    if (hasFood(k)) b.classList.add('logged');
    if (k === tk) b.classList.add('today');
    if (k === sel) b.classList.add('sel');
    b.onclick = () => { $('#monthDlg').close(); selectDay(k); };
    g.append(b);
  }
}
document.querySelectorAll('.wk-today').forEach(b => b.onclick = () => { mCur = keyDate(selKey()); renderMonth(); $('#monthDlg').showModal(); });
$('#mPrev').onclick = () => { mCur = new Date(mCur.getFullYear(), mCur.getMonth() - 1, 1); renderMonth(); };
$('#mNext').onclick = () => { mCur = new Date(mCur.getFullYear(), mCur.getMonth() + 1, 1); renderMonth(); };
$('#mToday').onclick = () => { $('#monthDlg').close(); selectDay(dayKey()); };

/* ---- weight log (on the device) ---- */
const weights = () => store.get('plate.weights', []);
const lastWeight = () => { const w = weights(); return w.length ? w[w.length - 1] : null; };

/* ---- cards ---- */
let calMode = store.get('plate.calMode', 'eaten');
$('#calSwap').onclick = () => { calMode = calMode === 'eaten' ? 'left' : 'eaten'; store.set('plate.calMode', calMode); render(); };
let pendingGoal = null;
function renderHome(x){
  if (!profile) return;
  const { d, sum, goal, left, T } = x;
  $('#sceneName').textContent = profile.name ? `Hi, ${profile.name}` : 'Hi';
  const n = streakCount(); $('#sceneStreak').innerHTML = `<span aria-hidden="true">🔥</span>${n}`; $('#sceneStreak').setAttribute('aria-label', `${n} day streak. Open calendar.`);
  $('#tabHome').classList.toggle('viewonly', isFuture());

  /* Calories */
  const over = left < 0;
  $('#hc-cal .clbl').textContent = calMode === 'eaten' ? 'Calories eaten' : (over ? 'Calories over' : 'Calories left');
  $('#calBig').innerHTML = `${fmt(calMode === 'eaten' ? sum.kcal : Math.abs(left))}<small> kcal</small>`;
  $('#calGoal').textContent = `Goal: ${fmt(goal)} kcal`;
  $('#calBars').innerHTML = [['Carbs', 'c', T.c, 'var(--rc)'], ['Fats', 'f', T.f, 'var(--rf)'], ['Proteins', 'p', T.p, 'var(--rp)']]
    .map(([nm, k, t, c]) => `<div class="mb"><span>${nm}</span><i><b style="width:${Math.min(100, sum[k] / t * 100).toFixed(1)}%;background:${c}"></b></i><small>${Math.round(sum[k])}/${t}g</small></div>`).join('');

  /* Food quality */
  const sc = dayScore(d);
  ring($('#qRing'), sc / 100, sc ? String(sc) : '');
  $('#qNum').textContent = sc ? `${sc} ${sc < 35 ? 'Low' : sc < 65 ? 'Okay' : sc < 85 ? 'Good' : 'Great'}` : 'No score yet';
  $('#qSub').textContent = sc ? 'Today’s food quality' : 'Log something to see a score';


  /* Weight: neutral wording only */
  const w = lastWeight(), tgt = num(profile.goal && profile.goal.target);
  $('#weightBig').classList.toggle('none', !w);
  $('#weightBig').innerHTML = w ? `${w.lb}<small> lb</small>` : 'No weight yet';
  $('#weightSub').textContent = w ? (tgt && Math.abs(w.lb - tgt) <= 1 ? 'At goal' : `Logged ${new Date(w.t).toLocaleDateString([], { month: 'short', day: 'numeric' })}`) : 'Tap + to log your weight';

  renderFastCard();
  drawStatus();
  renderWeek();
}
window.renderHome = renderHome;

/* ---- Fasting card ---- */
function renderFastCard(){
  const sec = homeL ? homeL.sec('fast') : document.querySelector('[data-sec=fast]');
  const on = fastOn(); sec.classList.toggle('gated', !on);
  if (homeL) homeL.sync();
  if (!on) return;
  const f = curFast(), body = $('#fastBody');
  if (!f){
    const g = pendingGoal || fastHours();
    $('#fastGoalTxt').textContent = `Goal: ${goalText(g)}`;
    body.innerHTML = `<div class="fs-idle"><div class="stepper sm"><button type="button" class="icon" id="fsMinus" aria-label="One hour less">−</button><button type="button" class="padval as-btn" id="fsGoal" aria-label="Goal length, ${goalText(g)}. Tap for a custom length."><span>${goalText(g)}</span></button><button type="button" class="icon" id="fsPlus" aria-label="One hour more">+</button></div><button type="button" class="btn primary" id="fsStart">Start fast</button></div><p class="fastnote" id="fastNote" hidden></p>`;
    const nx = nextNightStart();
    if (nx){ const p = document.createElement('p'); p.className = 'fs-night'; p.textContent = `Night fast starts ${dayKey(new Date(nx)) === dayKey() ? '' : 'tomorrow '}at ${clockText(nx)}`; body.querySelector('.fs-idle').prepend(p); }
    $('#fsMinus').onclick = () => { pendingGoal = Math.max(1, g - 1); renderFastCard(); };
    $('#fsPlus').onclick = () => { pendingGoal = Math.min(72, g + 1); renderFastCard(); };
    $('#fsGoal').onclick = () => openGoal(g, v => { pendingGoal = v; renderFastCard(); });
    $('#fsStart').onclick = () => { startFast(g); pendingGoal = null; };
    return;
  }
  $('#fastGoalTxt').textContent = `Goal: ${goalText(f.goal)}`;
  const goalAt = f.start + f.goal * 36e5;
  body.innerHTML = `<div class="fs-run"><div class="fs-left"><div class="bignum fs-timer" id="fsTimer">00:00:00</div>
      <div class="fs-row"><span>Started</span><button type="button" class="linkbtn" id="fsEdit" aria-label="Edit start time">${whenText(f.start)} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button></div>
      <div class="fs-row"><span>Goal</span><b>${whenText(goalAt)}</b></div>
      <p class="fs-reached" id="fsReached" hidden>Goal reached</p></div>
    <div class="fs-endwrap"><div class="ringbox lg" id="fsRing"></div><button type="button" class="fs-end" id="fsEnd">END</button></div></div>
    <p class="fastnote" id="fastNote" hidden></p>`;
  $('#fsEnd').onclick = () => endFast();
  $('#fsEdit').onclick = openStartEdit;
  tickFast();
}
function tickFast(){
  const f = curFast(), t = $('#fsTimer'); if (!f || !t) return;
  const el = Date.now() - f.start, goal = f.goal * 36e5;
  t.textContent = hms(el);
  ring($('#fsRing'), el / goal);
  $('#fsReached').hidden = el < goal;
}
setInterval(() => { if (!document.hidden && document.body.dataset.tab === 'home') tickFast(); }, 1000);
window.afterLog = () => {
  if (!fastRunning()) return;
  const n = $('#fastNote'); if (!n) return;
  n.hidden = false; n.textContent = 'Logged during your fast';
  clearTimeout(afterLog.t); afterLog.t = setTimeout(() => { n.hidden = true; }, 6000);
};
function openGoal(cur, done){
  let v = cur; const show = () => { $('#fgVal').textContent = goalText(v); $('#fgCustom').value = v; };
  $('#fgMinus').onclick = () => { v = Math.max(1, v - 1); show(); };
  $('#fgPlus').onclick = () => { v = Math.min(72, v + 1); show(); };
  $('#fgCustom').oninput = () => { const x = +$('#fgCustom').value; if (x >= 1 && x <= 72){ v = Math.round(x * 2) / 2; $('#fgVal').textContent = goalText(v); } };
  $('#fgSave').onclick = () => { $('#fastGoalDlg').close(); done(v); };
  show(); $('#fastGoalDlg').showModal();
}
/* Edit daily window: a switch, a start time and an end time. No presets; crossing midnight is fine. */
function openWindow(){
  const d = fastSettings().daily || {};
  $('#fwOn').checked = !!d.on; $('#fwFrom').value = d.start || '21:00'; $('#fwTo').value = d.end || '07:00'; $('#fwErr').textContent = '';
  const sync = () => { $('#fwTimes').hidden = !$('#fwOn').checked; }; $('#fwOn').onchange = sync; sync();
  $('#fwSave').onclick = () => {
    const on = $('#fwOn').checked, a = $('#fwFrom').value, b = $('#fwTo').value;
    if (on && (!a || !b)) return $('#fwErr').textContent = 'Pick a start and an end time.';
    if (on && a === b) return $('#fwErr').textContent = 'The start and end times need to be different.';
    $('#fastWinDlg').close();
    saveFastSettings({ daily: dailyPatch(d, on, a, b) });
  };
  $('#fastWinDlg').showModal();
}
function openStartEdit(){
  const f = curFast(); if (!f) return;
  const d = new Date(f.start), loc = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  $('#fsWhen').value = loc; $('#fsErr').textContent = '';
  $('#fsSave').onclick = () => {
    const t = new Date($('#fsWhen').value).getTime();
    if (!(t > 0)) return $('#fsErr').textContent = 'Pick a date and time.';
    if (t > Date.now()) return $('#fsErr').textContent = 'The start time can’t be in the future.';
    setFastPatch({ start: t }); $('#fastStartDlg').close();
  };
  $('#fastStartDlg').showModal();
}

/* ---- "..." card menus ---- */
const MENUS = {
  cal: () => [['See full details in Data', () => showDataSection('today')], ['Change daily goal', () => $('#openSettings').click()]],
  water: () => [['Undo last water', undoWater, !today().adds.length], ['Water settings', () => $('#openSettings').click()]],
  fast: () => {
    const night = dailyWin() ? [skippedTonight() ? ['Don’t skip tonight', () => skipTonight(true)] : ['Skip tonight', () => skipTonight()]] : [];
    const win = [['Edit daily window', openWindow]];
    return curFast()
      ? [['Change goal length', () => openGoal(curFast().goal, v => setFastPatch({ goal: v }))], ['Delete this fast', deleteFast], ...night, ...win]
      : [['Change default length', () => openGoal(fastHours(), v => saveFastSettings({ hours: v }))], ...night, ...win, ['Turn fasting off', () => saveFastSettings({ on: false })]];
  },
  quality: () => [['See in Data', () => showDataSection('quality')]],
  weight: () => [['Log weight', () => openWeight()]]
};
document.querySelectorAll('.cmenu').forEach(b => b.onclick = () => {
  const k = b.dataset.menu, items = MENUS[k]().concat([['Hide this card', () => homeL.hide(k)]]);
  const box = $('#cardMenuItems'); box.innerHTML = '';
  items.forEach(([t, fn, dis]) => { const i = document.createElement('button'); i.type = 'button'; i.textContent = t; i.disabled = !!dis; i.onclick = () => { $('#cardMenu').close(); fn(); }; box.append(i); });
  const dl = $('#cardMenu'), r = b.getBoundingClientRect();
  dl.showModal();
  const h = dl.offsetHeight, w = dl.offsetWidth;
  dl.style.left = Math.max(8, r.right - w) + 'px';
  dl.style.top = (r.top - h - 6 > 8 ? r.top - h - 6 : r.bottom + 6) + 'px';
});

/* ---- keypad sheets ---- */
function keypad(pad, out, maxLen){
  let v = '';
  const show = () => { out.textContent = v || '0'; };
  pad.querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (k === '⌫') v = v.slice(0, -1);
    else if (k === '.'){ if (!v.includes('.')) v = (v || '0') + '.'; }
    else if (v.length < maxLen) v = v === '0' ? k : v + k;
    show();
  });
  return { get: () => +v || 0, set: x => { v = x ? String(x) : ''; show(); } };
}
const wd = keypad($('#wdPad'), $('#wdVal'), 5), wt = keypad($('#wtPad'), $('#wtVal'), 5);
let wdMult = 1, wdBase = 0;
function openWater(){
  wdMult = 1; wdBase = 0; wd.set(0);
  document.querySelectorAll('input[name=wdMult]').forEach(r => r.checked = r.value === '1');
  const box = $('#wdChips'); box.innerHTML = '';
  containersOf(profile).forEach(c => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'schip';
    b.innerHTML = `<span></span><small></small>`; b.querySelector('span').textContent = c.name; b.querySelector('small').textContent = `${ozText(c.oz)} oz`;
    b.onclick = () => { wdBase = num(c.oz); wd.set(ozText(wdBase * wdMult)); box.querySelectorAll('.schip').forEach(x => x.classList.toggle('on', x === b)); };
    box.append(b);
  });
  $('#waterDlg').showModal();
}
document.querySelectorAll('input[name=wdMult]').forEach(r => r.onchange = () => { wdMult = +r.value; if (wdBase) wd.set(ozText(wdBase * wdMult)); });
$('#wdLog').onclick = () => { const v = wd.get(); if (v > 0 && v <= 400){ addWater(v); $('#waterDlg').close(); } };
function openWeight(){ const w = lastWeight(); wt.set(w ? w.lb : 0); $('#weightDlg').showModal(); }
$('#wtLog').onclick = () => {
  const v = Math.round(wt.get() * 10) / 10; if (!(v >= 50 && v <= 900)) return;
  const all = weights(); all.push({ t: Date.now(), lb: v }); store.set('plate.weights', all.slice(-1000));
  $('#weightDlg').close(); render();
};
function openKcal(){
  ['#kcName', '#kcKcal', '#kcP', '#kcC', '#kcF'].forEach(s => $(s).value = ''); $('#kcErr').textContent = '';
  const m = mealFor(new Date()); document.querySelectorAll('input[name=kcMeal]').forEach(r => r.checked = r.value === m);
  $('#kcalDlg').showModal();
}
$('#kcLog').onclick = () => {
  const k = Math.round(+$('#kcKcal').value);
  if (!(k > 0 && k <= 5000)) return $('#kcErr').textContent = 'Enter calories between 1 and 5,000.';
  const meal = (document.querySelector('input[name=kcMeal]:checked') || {}).value || mealFor(new Date());
  const e = { id: Date.now(), name: ($('#kcName').value.trim() || 'Quick calories').slice(0, 60), kcal: k, p: num($('#kcP').value), c: num($('#kcC').value), f: num($('#kcF').value), fiber: 0, sugar: 0, sodium: 0, meal, hall: '', simple: true };
  $('#kcalDlg').close(); commitLog([e], 0, `Logged ${e.name}.`);
};
$('#calPlus').onclick = () => openQuick();   // the old Log food sheet is retired; the + menu has every way to log
$('#waterPlus').onclick = openWater;
$('#weightPlus').onclick = openWeight;

/* ---- the corner + : quick menu ---- */
function openQuick(){
  if (isFuture()) selectDay(dayKey());   // future days are view only, so log to today
  const d = today(), w = lastWeight(), goal = profile.calGoal + (profile.addBurn ? (d.workouts || []).reduce((a, x) => a + num(x.kcal), 0) : 0);
  const eaten = d.entries.reduce((a, e) => a + num(e.kcal), 0), left = goal - eaten;
  $('#qmWeight').textContent = w ? `${w.lb} lb` : 'Not logged yet';
  $('#qmWater').textContent = `${ozText(waterTotals(d).total)} oz ${isViewingToday() ? 'today' : 'that day'}`;
  $('#qmFastRow').hidden = !fastOn();
  const f = curFast(), fb = $('#qmFastBtn');
  $('#qmFast').textContent = f ? `Goal ${whenText(f.start + f.goal * 36e5)}` : `${goalText(fastHours())} goal`;
  fb.textContent = f ? 'END' : 'Start'; fb.classList.toggle('end', !!f); fb.setAttribute('aria-label', f ? 'End fast' : 'Start fast');
  $('#qmLeft').textContent = left >= 0 ? `${fmt(left)} kcal left` : `${fmt(-left)} kcal over`;
  $('#quickMenu').showModal();
}
$('#plusBtn').onclick = openQuick;
const qm = fn => () => { $('#quickMenu').close(); fn(); };
$('#qmWeightBtn').onclick = qm(openWeight);
$('#qmWaterBtn').onclick = qm(openWater);
$('#qmFastBtn').onclick = qm(() => curFast() ? endFast() : startFast(fastHours()));
$('#qmKcal').onclick = qm(openKcal);
/* Describe must open inside the tap so the iPhone keyboard comes up (capture.js). */
$('#qmDescribe').onclick = qm(() => openDescribe());
$('#qmScan').onclick = qm(() => openCamera());
$('#qmDining').onclick = qm(() => openDining());

/* ---- Home card order and visibility (edited in Settings > Layout) ---- */
let homeL = null;
homeL = makeLayout({ box: $('#homeCards'), key: 'plate.homeLayout', list: $('#homeList'), reset: $('#homeLayoutReset'), hiddenByDefault: ['weight'],
  names: { cal: 'Calories', water: 'Water', fast: 'Fasting', quality: 'Food quality', weight: 'Weight' }, notes: { fast: 'Only shows when fasting is on' } });
/* Settings > Layout: Home cards and Data sections */
$('#openLayout').onclick = () => { homeL.renderList(); dataLayout.renderList(); $('#layoutDlg').showModal(); };

drawScene(); setInterval(drawScene, 300000);
document.addEventListener('visibilitychange', () => { if (!document.hidden){ drawScene(); if (activeDay === null) weekStart = monday(new Date()); } });
})();
