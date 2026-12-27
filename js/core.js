/* ---------- Storage ---------- */
const $ = s => document.querySelector(s);
const store = {
  get(k, d){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} if (store.onSet) store.onSet(k); }
};
let profile = store.get('plate.profile', null);
let days = store.get('plate.days', {});
let menus = {}, photo = null;

const DEF_MODEL = { gemini: 'gemini-3.1-flash-lite', anthropic: 'claude-haiku-5-5' };
/* Backup models for one request when the chosen one is busy (spec 8, "high demand"). Free Gemini models that take images;
   check Google's model list when changing them. The model chosen in Settings is never changed. */
const AI_BACKUP = { gemini: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'], anthropic: [] };
function normProfile(p){
  if (p && !p.provider){ p.provider = p.apiKey ? 'anthropic' : 'gemini'; p.keyA = p.apiKey || ''; p.modelA = p.model || ''; p.keyG = ''; p.modelG = ''; }
  return p;
}
normProfile(profile);
const aiProv = () => (profile && profile.provider) || 'gemini';
const aiKey = () => !profile ? '' : ((aiProv() === 'gemini' ? profile.keyG : profile.keyA) || '');
const aiModel = () => !profile ? DEF_MODEL.gemini : ((aiProv() === 'gemini' ? profile.modelG : profile.modelA) || DEF_MODEL[aiProv()]);

const pad = n => String(n).padStart(2, '0');
/* Which dining hall menu is being served at a time (before 10:30 breakfast, until 3 PM lunch, until 9 PM dinner, otherwise
   all day). The meal a food is logged under comes from suggestMeal (js/mealtype.js) instead. */
function mealFor(d){ const m = d.getHours() * 60 + d.getMinutes(); return m < 630 ? 'Breakfast' : m < 900 ? 'Lunch' : m < 1260 ? 'Dinner' : 'Snack'; }
/* Older foods without a meal type get one from the time they were logged (ids are timestamps).
   Only fills a missing field; nothing else is changed. */
(function backfillMeals(){
  let changed = false;
  for (const [k, d] of Object.entries(days)) (d && d.entries || []).forEach(e => {
    if (e.meal) return;
    const t = +e.id > 1e12 ? new Date(+e.id) : null;
    e.meal = t ? mealFor(t) : 'Snack'; changed = true;
  });
  if (changed) store.set('plate.days', days);
})();
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
/* activeDay: the day picked in Home's week strip (null = today). Everything that reads or logs "today" follows it. */
let activeDay = null;
const isViewingToday = () => !activeDay || activeDay === dayKey();
const today = () => (days[activeDay || dayKey()] ||= { entries: [], water: 0, adds: [] });
const saveDays = () => store.set('plate.days', days);
/* The meal for foods about to be logged, from the time, the foods and what was eaten earlier that day. */
const mealForFoods = (foods, when = new Date()) => suggestMeal(foods, when, (days[dayKey(when)] || {}).entries);
/* Meal chips (radios sharing a name) follow the suggestion until the person taps one. */
const chipPicked = {};
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('.mealseg input[type=radio]')) chipPicked[e.target.name] = e.target.value; });
const resetChips = name => { delete chipPicked[name]; };
function suggestChip(name, meal){
  const m = chipPicked[name] || meal;
  document.querySelectorAll(`input[name=${name}]`).forEach(r => { r.checked = r.value === m; });
  return m;
}
/* Once per phone (and after importing an older backup): sort foods the old clock-only rule placed. Old meals are kept in plate.mealSort. */
(function resortOldFoods(){
  if (store.get('plate.mealSort', null)) return;
  const was = resortDays(days);
  if (Object.keys(was).length) saveDays();
  store.set('plate.mealSort', { v: 1, was });
})();
/* Cartoon icon set (spec 2c): every UI icon comes from img/icons/sprite.svg. */
const ico = (n, c) => `<svg class="ic${c ? ' ' + c : ''}" aria-hidden="true" focusable="false"><use href="img/icons/sprite.svg#i-${n}"/></svg>`;
const num = v => Number.isFinite(+v) ? +v : 0;
/* Measurement system (Settings > Application): amounts are stored in US units and shown in the chosen system. */
const isMetric = () => !!(typeof profile !== 'undefined' && profile && profile.units === 'metric');
const volText = oz => isMetric() ? `${Math.round(num(oz) * 29.5735 / 10) * 10} ml` : `${+num(oz).toFixed(1)} oz`;
const massNum = lb => isMetric() ? +(num(lb) * 0.45359237).toFixed(1) : num(lb);
const massText = lb => `${massNum(lb)} ${isMetric() ? 'kg' : 'lb'}`;

/* The header of the Meals, Workouts and Data tabs names the tab (Home says Today). */
const TAB_TITLES = { work: 'Workouts', meals: 'Meals', data: 'Data' };
function drawHeader(){ $('#hi').textContent = TAB_TITLES[document.body.dataset.tab] || 'Today'; }

/* ---------- Render ---------- */
function render(){
  if (typeof syncDailyFast === 'function') syncDailyFast();
  const d = today(); d.workouts ||= [];
  const sum = { kcal:0, p:0, c:0, f:0, fiber:0, sugar:0, sodium:0 };
  d.entries.forEach(e => { for (const k in sum) sum[k] += num(e[k]); });
  const G = dayGoal(d), burn = G.burn, extra = G.fromBurn;
  const goal = G.goal, left = G.nogoal ? 0 : goal - sum.kcal;
  document.documentElement.classList.toggle('nodining', !asks());   // Campus dining None: no dining hall pages or buttons

  drawHeader();
  renderStreak();
  renderFavs();
  /* Food quality (spec 8e): every food is rated locally, so the score shows whatever way it was logged */
  const score = dayScore(d);
  renderHealth(score, score ? 1 : 0);
  renderQualityTips(d, sum, G);
  $('#date').textContent = new Date().toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' });
  /* A "No goal" cheat day: calories and macros without targets (spec 11b). */
  $('#left').textContent = G.nogoal ? Math.round(sum.kcal).toLocaleString() : `${Math.round(sum.kcal).toLocaleString()}/${Math.round(goal).toLocaleString()}`;
  $('#left').classList.toggle('over', left < 0);
  $('#left').setAttribute('aria-label', G.nogoal ? `${Math.round(sum.kcal)} calories eaten, cheat day` : `${Math.round(sum.kcal)} of ${Math.round(goal)} calories eaten`);
  $('#leftSub').textContent = G.nogoal ? 'Cheat day' : left < 0 ? `${Math.abs(Math.round(left)).toLocaleString()} over today` : `${Math.round(left).toLocaleString()} left`;

  const setRing = (id, r, frac) => { const el = $(id), C = 2 * Math.PI * r; el.style.strokeDasharray = C; el.style.strokeDashoffset = C * (1 - Math.max(0, Math.min(frac, 1))); };
  setRing('#ring', 72, G.nogoal ? 0 : sum.kcal / goal);
  $('#ring').classList.toggle('over', left < 0);
  const T = macroGoals(goal), tp = T.p, tc = T.c, tf = T.f;
  const fr = (a, b) => G.nogoal ? 0 : a / b;
  setRing('#ringP', 59, fr(sum.p, tp)); setRing('#ringC', 46, fr(sum.c, tc)); setRing('#ringF', 33, fr(sum.f, tf));
  const tfi = T.fiber, tsu = T.sugar;
  $('#mlist').innerHTML = [['Protein','p',tp,'g','var(--rp)'],['Carbs','c',tc,'g','var(--rc)'],['Fat','f',tf,'g','var(--rf)'],['Fiber','fiber',tfi,'g','var(--rfi)'],['Sugar','sugar',tsu,'g','var(--neutral)']]
    .map(([n,k,t,u,c]) => `<div class="mi"><i style="background:${c}"></i><span>${n}</span><b>${Math.round(sum[k])}<small>${G.nogoal ? ' ' + u : ' / ' + t + ' ' + u}</small></b></div>`).join('');

  renderWater(d);
  if (typeof renderHome === 'function') renderHome({ d, sum, goal, left, T: macroGoals(goal), G });
  syncNoKey();
  $('#burnText').textContent = burn ? `${Math.round(burn).toLocaleString()} kcal burned${extra ? ', added to goal' : ''}` : '';
  const wl = $('#wList'); wl.innerHTML = '';
  d.workouts.forEach(w => {
    const row = document.createElement('div'); row.className = 'entry';
    const info = document.createElement('div');
    const s = document.createElement('strong'); s.textContent = w.name;
    const m = document.createElement('small'); m.textContent = Workouts.line(w, d.workouts);
    info.append(s, m);
    const kc = document.createElement('span'); kc.className = 'kc'; kc.textContent = Math.round(w.kcal);
    const del = document.createElement('button'); del.textContent = '×'; del.setAttribute('aria-label', 'Delete ' + w.name);
    del.onclick = () => { d.workouts = d.workouts.filter(x => x.id !== w.id); saveDays(); render(); };
    /* A synced workout is deleted in the workout app; here it would only come back. */
    row.append(info, kc);
    if (!w.app || !(window.yumApi && yumApi.connected())) row.append(del);
    wl.append(row);
  });

  if (typeof renderMealLog === 'function') renderMealLog($('#foodLog'), d.entries, dayKey());
  if (window.yumApi) yumApi.render();
  if (window.syncMealsTab) syncMealsTab();
}

/* Water logging lives in js/water.js */

/* ---------- Photo ---------- */
$('#photoBtn').onclick = () => $('#photoIn').click();
$('#photoIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { photo = await shrink(f); $('#previewImg').src = photo; $('#preview').style.display = 'block'; setStatus(''); }
  catch (err) { setStatus(err.message, true); }
};
$('#clearPhoto').onclick = () => { photo = null; $('#preview').style.display = 'none'; };
function shrink(file){
  return new Promise((ok, no) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 1024 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); ok(cv.toDataURL('image/jpeg', .82));
    };
    img.onerror = () => no(new Error('Could not read that photo. Try another one.'));
    img.src = url;
  });
}
