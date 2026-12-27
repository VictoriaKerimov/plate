/* ---------- Home: card stack, sheets and the + quick menu ---------- */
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

/* act: { label, run } adds a button, such as Undo, and keeps the message up longer. */
function homeToast(t, act){
  /* Shown in whatever is on top (Settings, a sheet), since anything under an open dialog can't be seen. */
  const n = $('#homeToast'), seen = document.elementFromPoint(innerWidth / 2, innerHeight / 2), top = (seen && seen.closest('dialog[open]')) || [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('main');
  if (n.parentNode !== top) top.append(n);
  n.textContent = t; n.classList.toggle('act', !!act);
  if (act){ const b = document.createElement('button'); b.type = 'button'; b.textContent = act.label; b.onclick = () => { n.hidden = true; act.run(); }; n.append(b); }
  n.hidden = false; n.classList.remove('in'); void n.offsetWidth; n.classList.add('in');
  clearTimeout(homeToast.t); homeToast.t = setTimeout(() => { n.hidden = true; }, act ? 6000 : 2200);
}

/* Home always shows today: no week strip or month picker (spec). Past days are in Data > Streak calendar. */
function selectDay(){ activeDay = null; render(); }
window.selectDay = selectDay;

/* ---- weight log (on the device) ---- */
const weights = () => store.get('plate.weights', []);
const lastWeight = () => { const w = weights(); return w.length ? w[w.length - 1] : null; };

/* ---- cards ---- */
let calMode = store.get('plate.calMode', 'left');
$('#calSwap').onclick = () => { calMode = calMode === 'eaten' ? 'left' : 'eaten'; store.set('plate.calMode', calMode); render(); };
function renderHome(x){
  if (!profile) return;
  const { d, sum, goal, left, T } = x, G = x.G || {};
  $('#tabHome').classList.toggle('viewonly', isFuture());

  /* Calories */
  /* A "No goal" cheat day shows only calories eaten, labelled "Cheat day": no goal and no calories-left flip. */
  const over = left < 0, ng = !!G.nogoal, mode = ng ? 'eaten' : calMode;
  $('#hc-cal .clbl').textContent = ng ? 'Cheat day' : mode === 'eaten' ? 'Calories eaten' : (over ? 'Calories over' : 'Calories left');
  $('#calSwap').hidden = ng;
  $('#calBig').innerHTML = `${fmt(mode === 'eaten' ? sum.kcal : Math.abs(left))}<small> kcal</small>`;
  $('#calGoal').textContent = ng ? '' : mode === 'eaten' ? `of ${fmt(goal)} kcal` : `${fmt(sum.kcal)} eaten of ${fmt(goal)}`;
  $('#calBars').innerHTML = [['Protein', 'p', T.p, 'var(--rp)'], ['Carbs', 'c', T.c, 'var(--rc)'], ['Fat', 'f', T.f, 'var(--rf)']]
    .map(([nm, k, t, c]) => `<div class="mb"><span>${nm}</span><i><b style="width:${ng ? 0 : Math.min(100, sum[k] / t * 100).toFixed(1)}%;background:${c}"></b></i><small>${Math.round(sum[k])}${ng ? '' : ' / ' + t} g</small></div>`).join('');
  /* One quiet line: the cheat day's extra calories, or the workout calories added by the smart plan. */
  const note = [G.cheatKcal ? `+${fmt(G.cheatKcal)} kcal cheat day` : '', G.fromBurn ? `+${fmt(G.fromBurn)} kcal from workouts` : ''].filter(Boolean).join(' · ');
  $('#calNote').textContent = note; $('#calNote').hidden = !note;
  /* Cheat day reminder: a red dot on the Settings gear while this month's days are not picked. */
  const dot = typeof cheatNeedsPick === 'function' && cheatNeedsPick();
  $('#openSettings').classList.toggle('dot', dot); $('#openSettings').setAttribute('aria-label', dot ? 'Settings. Pick your cheat days.' : 'Settings');

  if (typeof renderHomeFood === 'function') renderHomeFood($('#homeFood'), d.entries, selKey());

  /* Food quality */
  const sc = dayScore(d);
  ring($('#qRing'), sc / 100, sc ? String(sc) : '');
  $('#qNum').textContent = sc ? `${sc} ${scoreWord(sc)}` : 'No score yet';
  $('#qSub').textContent = sc ? 'Today’s food quality' : 'Log something to see a score';
  const low = scoreLowerers(d), ql = $('#qList');
  ql.hidden = !sc || !low.length;
  ql.innerHTML = low.map(x => '<span class="ql"><b></b><span></span></span>').join('');
  [...ql.children].forEach((r, i) => { r.querySelector('b').textContent = low[i].what; r.querySelector('span').textContent = low[i].fix; });


  /* Weight: neutral wording only */
  const w = lastWeight(), tgt = num(profile.goal && profile.goal.target);
  $('#weightBig').classList.toggle('none', !w);
  $('#weightBig').innerHTML = w ? `${massNum(w.lb)}<small> ${isMetric() ? 'kg' : 'lb'}</small>` : 'No weight yet';
  $('#weightSub').textContent = w ? (tgt && Math.abs(w.lb - tgt) <= 1 ? 'At goal' : `Logged ${new Date(w.t).toLocaleDateString([], { month: 'short', day: 'numeric' })}`) : 'Tap + to log your weight';

  renderFastCard();
  if (typeof streakCheck === 'function') streakCheck();
}
window.renderHome = renderHome;

/* Food quality lines come from js/rating.js (scoreLowerers), shared with Data and the Logged summary. */
$('#qList').onclick = () => showDataSection('quality');

/* ---- Fasting card (spec: Fasting card look) ----
   Running: label, huge HH:MM:SS timer, a 108px END ring at the top-right (light track, accent progress with a dot at
   the current point, starting at 12 o'clock), then Started (with a pencil) and Goal columns. Not running: "Ready to
   start?" in very light grey and a light START circle, plus "Should start in" when the night window is on. Under the
   footer, the most recent finished fast with a small ring (green when it reached its goal, otherwise muted grey).
   The goal length is changed in Settings > Fasting, not on the card. */
const FS_R = 46, FS_C = 2 * Math.PI * FS_R;
const durText = ms => { const m = Math.max(0, Math.floor(ms / 6e4)); return `${Math.floor(m / 60)}h ${m % 60}m`; };
function endRing(){
  return `<button type="button" class="fs-btn end" id="fsEnd" aria-label="End fast"><svg viewBox="0 0 108 108" aria-hidden="true"><circle cx="54" cy="54" r="${FS_R}" class="fs-trk"/><circle cx="54" cy="54" r="${FS_R}" class="fs-arc" id="fsArc" stroke-dasharray="${FS_C.toFixed(2)}" stroke-dashoffset="${FS_C.toFixed(2)}"/><circle r="6.5" class="fs-dot" id="fsDot" cx="54" cy="${54 - FS_R}"/></svg><span>END</span></button>`;
}
function renderFastCard(){
  const sec = homeL ? homeL.sec('fast') : document.querySelector('[data-sec=fast]');
  const on = fastOn(); sec.classList.toggle('gated', !on);
  if (homeL) homeL.sync();
  if (!on) return;
  const f = curFast(), body = $('#fastBody'), ctl = $('#fsCtl');
  $('#hc-fast').classList.toggle('idle', !f);
  renderFastDone();
  if (!f){
    $('#fastGoalTxt').textContent = `Goal: ${goalText(fastHours())}`;
    ctl.innerHTML = '<button type="button" class="fs-btn start" id="fsStart" aria-label="Start fast"><span>START</span></button>';
    body.innerHTML = `<div class="fs-top"><div class="bignum fs-timer fs-ready">Ready to start?</div></div>
      <div class="fs-cols" id="fsSoon" hidden><div class="fs-col"><span>Should start in</span><b id="fsSoonTxt"></b></div></div>
      <p class="fastnote" id="fastNote" hidden></p>`;
    $('#fsStart').onclick = () => startFast(fastHours());
    tickFast();
    return;
  }
  $('#fastGoalTxt').textContent = `Goal: ${goalText(f.goal)}`;
  const goalAt = f.start + f.goal * 36e5;
  ctl.innerHTML = endRing();
  body.innerHTML = `<div class="fs-top"><div class="bignum fs-timer" id="fsTimer">00:00:00</div></div>
    <div class="fs-cols">
      <div class="fs-col"><span>Started</span><b class="fs-started">${whenText(f.start)}<button type="button" class="fs-pen" id="fsEdit" aria-label="Edit start time">${ico('pencil')}</button></b></div>
      <div class="fs-col"><span>Goal</span><b>${whenText(goalAt)}<button type="button" class="fs-pen" id="fsEditEnd" aria-label="Edit end time">${ico('pencil')}</button></b></div>
    </div>
    <p class="fs-reached" id="fsReached" hidden>Goal reached</p>
    <p class="fastnote" id="fastNote" hidden></p>`;
  $('#fsEnd').onclick = () => endFast();
  $('#fsEdit').onclick = () => openFastTime('start');
  $('#fsEditEnd').onclick = () => openFastTime('end');
  tickFast();
}
/* Most recent finished fast; the row stays hidden until one exists. On the right only a green check when it reached
   its goal, and nothing at all otherwise (no ring, no message). */
function renderFastDone(){
  const all = store.get('plate.fasts', []), x = all[all.length - 1], row = $('#fsDone');
  if (!x || !(x.end > x.start)){ row.hidden = true; return; }
  row.hidden = false;
  const len = x.end - x.start, done = !(x.goal > 0) || len >= x.goal * 36e5 - 3e4;
  $('#fsDoneLen').textContent = durText(len);
  $('#fsDoneRing').innerHTML = done ? ico('check').replace('aria-hidden="true"', 'role="img" aria-label="Reached its goal"') : '';
}
function tickFast(){
  const f = curFast();
  if (!f){
    const box = $('#fsSoon'); if (!box) return;
    const nx = typeof nextNightStart === 'function' ? nextNightStart() : null;
    box.hidden = !nx; if (nx) $('#fsSoonTxt').textContent = durText(nx - Date.now() + 59e3);
    return;
  }
  const t = $('#fsTimer'); if (!t) return;
  const el = Date.now() - f.start, goal = f.goal * 36e5, p = Math.max(0, Math.min(1, el / goal));
  t.textContent = hms(el);
  const arc = $('#fsArc'), dot = $('#fsDot');
  if (arc){ arc.setAttribute('stroke-dashoffset', (FS_C * (1 - p)).toFixed(2)); const a = p * 2 * Math.PI; dot.setAttribute('cx', (54 + FS_R * Math.sin(a)).toFixed(2)); dot.setAttribute('cy', (54 - FS_R * Math.cos(a)).toFixed(2)); }
  $('#fsReached').hidden = el < goal;
}
setInterval(() => { if (!document.hidden && document.body.dataset.tab === 'home') tickFast(); }, 1000);
window.afterLog = () => {
  if (!fastRunning()) return;
  const n = $('#fastNote'); if (!n) return;
  n.hidden = false; n.textContent = 'Logged during your fast';
  clearTimeout(afterLog.t); afterLog.t = setTimeout(() => { n.hidden = true; }, 6000);
};
/* Pencils on the card: Started edits the start, Goal edits the end time of this fast only (its goal length follows;
   the default length in Settings stays as it is). */
function openFastTime(which){
  const f = curFast(); if (!f) return;
  const end = which === 'end', t0 = end ? f.start + f.goal * 36e5 : f.start;
  const d = new Date(t0), loc = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  $('#fsDlgTitle').textContent = end ? 'Goal' : 'Started';
  $('#fsWhenLbl').textContent = end ? 'When should this fast end?' : 'When did this fast start?';
  $('#fsDate').value = loc.slice(0, 10); $('#fsTime').value = loc.slice(11, 16); $('#fsErr').textContent = '';
  $('#fsSave').onclick = () => {
    /* Date and Time are separate boxes (spec); Save combines them into one local moment. */
    const dv = /^(\d{4})-(\d{2})-(\d{2})$/.exec($('#fsDate').value), tv = /^(\d{1,2}):(\d{2})/.exec($('#fsTime').value);
    const t = dv && tv ? new Date(+dv[1], dv[2] - 1, +dv[3], +tv[1], +tv[2]).getTime() : NaN, g = curFast();
    if (!(t > 0)) return $('#fsErr').textContent = 'Pick a date and time.';
    if (!g) return $('#fastStartDlg').close();
    if (end){
      if (t <= g.start + 6e4) return $('#fsErr').textContent = 'The end time has to be after the start time.';
      setFastPatch({ goal: Math.round((t - g.start) / 36e5 * 100) / 100 });
    } else {
      if (t > Date.now()) return $('#fsErr').textContent = 'The start time can’t be in the future.';
      setFastPatch({ start: t });
    }
    $('#fastStartDlg').close();
  };
  $('#fastStartDlg').showModal();
}

/* ---- "..." on a card opens Settings at that card's part, with no popup menu (spec 2b and 11b) ---- */
/* Each card's own page under Settings > Widgets; its back arrow returns straight to Home (js/setpages.js). */
document.querySelectorAll('.cmenu').forEach(b => b.onclick = () => openSettingsAt(b.dataset.menu));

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
const wd = keypad($('#wdPad'), $('#wdVal'), 5);
/* Water intake: chips for the secondary containers (only if there are any), the typed amount and the keypad.
   Each chip tap adds its size to the amount, so two taps of "Cup: 12 oz" make 24 oz. */
function syncWdTools(){
  $('#wdUndo').disabled = !canUndoWater();
  const r = $('#wdReset'); r.classList.remove('confirm'); r.textContent = 'Reset today to 0'; clearTimeout(syncWdTools.t);
}
$('#wdUndo').onclick = () => { undoWater(); syncWdTools(); };
/* Set total replaces today's total with the typed amount. */
$('#wdSet').onclick = () => { const v = wd.get(); if (v >= 0 && v <= 400){ setWaterTotal(v); $('#waterDlg').close(); } };
/* One confirming tap: the first tap asks, the second resets. */
$('#wdReset').onclick = () => {
  const r = $('#wdReset');
  if (!r.classList.contains('confirm')){ r.classList.add('confirm'); r.textContent = 'Tap again to reset'; clearTimeout(syncWdTools.t); syncWdTools.t = setTimeout(syncWdTools, 4000); return; }
  setWaterTotal(0); syncWdTools(); $('#waterDlg').close();
};
function openWater(){
  wd.set(0); syncWdTools();
  const box = $('#wdChips'), extra = extraCupsOf(profile); box.innerHTML = ''; box.hidden = !extra.length;
  extra.forEach(c => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'schip'; b.textContent = cupLine(c);
    b.setAttribute('aria-label', `Add ${cupLine(c)}`);
    b.onclick = () => wd.set(ozText(Math.min(400, wd.get() + num(c.oz))));
    box.append(b);
  });
  $('#waterDlg').showModal();
}
$('#wdLog').onclick = () => { const v = wd.get(); if (v > 0 && v <= 400){ addWater(v); $('#waterDlg').close(); } };
/* Weight is set on the ruler input (spec 2b), starting at the last weight. */
let wtVal = 0;
function openWeight(){
  const w = lastWeight(); wtVal = w ? w.lb : num(profile.body && profile.body.lb) || 150;
  const box = $('#wtRuler'); box.innerHTML = '';
  box.append(massRuler(wtVal, v => { wtVal = v; }, { label: 'Weight', big: true }));
  $('#weightDlg').showModal();
}
window.openWeight = openWeight; window.homeToast = homeToast; window.lastWeight = lastWeight;
$('#wtLog').onclick = () => {
  const v = Math.round(wtVal * 10) / 10; if (!(v >= 50 && v <= 900)) return;
  const all = weights(); all.push({ t: Date.now(), lb: v }); store.set('plate.weights', all.slice(-1000));
  $('#weightDlg').close(); render();
  if (typeof afterWeight === 'function') afterWeight();   // the smart plan keeps itself current
  if (window.settingsRefresh) settingsRefresh();   // the Goal page's prediction redraws from the new weight
};
/* Calories card "+": its own Log food page (spec section 8), not the quick menu. The pet sits above four big
   buttons: Scan food, Describe and Dining hall (the same screens as the quick menu) and Favorites. */
function openLogPage(){
  if (isFuture()) selectDay(dayKey());
  $('#lfDlg').showModal();
}
/* The options open on top of this page, so their close button comes back here (no replay of the petting).
   Logging food from Scan food or Describe finishes on Home (js/log.js commitLog). */
$('#lfScan').onclick = () => openCamera();
$('#lfDescribe').onclick = () => openDescribe();   // inside the tap, so the iPhone keyboard comes up
$('#lfDining').onclick = () => openDining();
$('#lfFavs').onclick = () => openFavorites();
$('#calPlus').onclick = openLogPage;
$('#waterPlus').onclick = openWater;
$('#weightPlus').onclick = openWeight;

/* ---- the corner + : quick menu ---- */
function openQuick(){
  if (isFuture()) selectDay(dayKey());   // future days are view only, so log to today
  const d = today(), w = lastWeight(), G = dayGoal(d), goal = G.goal;
  const eaten = d.entries.reduce((a, e) => a + num(e.kcal), 0), left = goal - eaten;
  $('#qmWeight').textContent = w ? massText(w.lb) : 'Not logged yet';
  $('#qmWater').textContent = `${volText(waterTotals(d).total)} ${isViewingToday() ? 'today' : 'that day'}`;
  $('#qmWork').textContent = G.burn ? `${fmt(G.burn)} kcal burned today` : 'Log a workout';
  $('#qmFastRow').hidden = !fastOn();
  const f = curFast(), fb = $('#qmFastBtn');
  $('#qmFast').textContent = f ? `Goal ${whenText(f.start + f.goal * 36e5)}` : `${goalText(fastHours())} goal`;
  fb.textContent = f ? 'END' : 'Start'; fb.classList.toggle('end', !!f); fb.setAttribute('aria-label', f ? 'End fast' : 'Start fast');
  $('#qmLeft').textContent = G.nogoal ? `${fmt(eaten)} kcal today` : left >= 0 ? `${fmt(left)} kcal left` : `${fmt(-left)} kcal over`;
  $('#quickMenu').showModal();
}
$('#plusBtn').onclick = openQuick;
const qm = fn => () => { $('#quickMenu').close(); fn(); };
$('#qmWeightBtn').onclick = qm(openWeight);
$('#qmWorkoutBtn').onclick = qm(() => { goTab('work'); $('#wName').focus({ preventScroll: true }); });
$('#qmWaterBtn').onclick = qm(openWater);
$('#qmFastBtn').onclick = qm(() => curFast() ? endFast() : startFast(fastHours()));
$('#qmFavs').onclick = qm(() => openFavorites());
/* Describe must open inside the tap so the iPhone keyboard comes up (capture.js). */
$('#qmDescribe').onclick = qm(() => openDescribe());
$('#qmScan').onclick = qm(() => openCamera());
$('#qmDining').onclick = qm(() => openDining());

/* ---- Home card order and visibility (edited in Settings > Layout) ---- */
let homeL = null;
homeL = makeLayout({ box: $('#homeCards'), key: 'plate.homeLayout', list: $('#homeList'), reset: $('#homeLayoutReset'), hiddenByDefault: ['weight'],
  names: { cal: 'Calories', food: 'Today’s food', water: 'Water', fast: 'Fasting', quality: 'Food quality', weight: 'Weight' } });
window.homeLayout = homeL;
/* Change order (bottom of Home): Settings > Widgets > Change order. */
$('#changeOrder').onclick = () => openSettingsAt('order');
})();
