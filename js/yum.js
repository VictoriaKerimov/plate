/* ---------- Connected apps: the Yum! meal planner and the workout app (spec 16) ----------
   Plate sends the calorie and macro goals, diet, allergies, disliked foods and which planned meals were logged.
   It reads the meals planned in Yum! and lists today's in the Meals tab, where one tap logs them, and the pantry's
   nutrition, used when a pantry food is logged (js/pantry.js).
   From the workout app it reads the finished workouts, which js/workouts.js adds to the days they were done.
   Nothing here runs until SYNC_URL (js/config.js) is set and a sync code has been entered. */
(function(){
const CONN = 'plate.sync', PLAN = 'plate.yum', ME = 'plate';
const WATCHED = ['plate.days', 'plate.profile', 'plate.dislikes'];
const EATEN_DAYS = 14, PUSH_WAIT = 1500, PULL_EVERY = 120000;
const available = () => typeof SYNC_URL !== 'undefined' && !!SYNC_URL;
const conn = () => store.get(CONN, null);
const connected = () => available() && !!(conn() && conn().code);
let room = null, roomCode = '', running = null, again = false, lastSent = '', failed = false, timer = 0;

/* ---------- What Plate shares ---------- */
function eatenMeals(){
  const from = new Date(); from.setDate(from.getDate() - EATEN_DAYS);
  const first = dayKey(from), out = {};
  Object.values(days).forEach(d => (d && d.entries || []).forEach(e => {
    if (e.yum && e.yum.date >= first) (out[e.yum.date] ||= []).push({ slot: e.yum.slot, id: e.yum.id });
  }));
  return out;
}
function myDoc(){
  const kcal = num(profile.calGoal) || 2000, g = macroGoals(kcal), f = profile.food || {};
  return {
    v: 1,
    goals: { kcal, p: g.p, c: g.c, f: g.f },
    diet: f.diet || '',
    allergies: [...(f.allergies || []), ...(f.allergyOther ? [f.allergyOther] : [])],
    dislikes: store.get('plate.dislikes', []),
    eaten: eatenMeals()
  };
}

/* ---------- Sending and receiving ---------- */
async function getRoom(){
  const code = conn().code;
  if (!room || roomCode !== code){ room = await Sync.openRoom(code); roomCode = code; lastSent = ''; }
  return room;
}
async function syncOnce(){
  const code = conn().code, r = await getRoom(), mine = myDoc(), text = JSON.stringify(mine);
  if (text !== lastSent){ await Sync.push(SYNC_URL, r, ME, mine); lastSent = text; }
  const others = await Sync.pull(SYNC_URL, r, ME);
  if (!connected() || conn().code !== code) return;   // disconnected while waiting
  store.set(PLAN, others.yum || null);
  const before = JSON.stringify(workoutPlan()), wasLinked = linked('workouts'), plan = (others.workouts && others.workouts.plan) || [];
  store.set(CONN, { code, at: Date.now(), workouts: !!others.workouts, plan });
  addWorkouts(others.workouts);
  if (linked('workouts') !== wasLinked) planRecalc();   // the goal starts from another movement (baseActivity)
  if (JSON.stringify(plan) !== before || linked('workouts') !== wasLinked) render();
  if (window.syncMealsTab) syncMealsTab();   // the meal planner may have just joined
}
/* The planned workouts the workout app sent, from the day it sent them: { date, name, type, minutes }. */
const workoutPlan = () => (conn() && conn().plan) || [];
function addWorkouts(doc){
  const weight = lastWeight(), lb = (weight && weight.lb) || num(profile.body && profile.body.lb);
  if (!Workouts.merge(days, doc, lb)) return;
  saveDays(); render();
  if (!$('#tabData').hidden) renderCal();
}
/* One sync at a time; a change made during one starts another straight after it. */
function sync(){
  if (!connected() || !profile) return Promise.resolve(false);
  if (running){ again = true; return running; }
  running = (async () => {
    do {
      again = false;
      try { await syncOnce(); failed = false; } catch { failed = true; }
    } while (again && !failed && connected());
    running = null; renderPlan();
    return !failed;
  })();
  return running;
}
const soon = () => { clearTimeout(timer); timer = setTimeout(sync, PUSH_WAIT); };
store.onSet = k => { if (WATCHED.includes(k) && connected()) soon(); };

async function connect(text){
  const code = Sync.cleanCode(text);
  if (!code) return false;
  store.set(CONN, { code, at: 0 }); store.set(PLAN, null); lastSent = ''; failed = false;
  await sync();
  return true;
}
async function disconnect(){
  if (!connected()) return;
  const r = getRoom();
  localStorage.removeItem(CONN); localStorage.removeItem(PLAN); clearTimeout(timer);
  planRecalc();
  render();
  try { if (running) await running; await Sync.leave(SYNC_URL, await r, ME); } catch {}
  room = null;
}
/* Whether that app ('planner' or 'workouts') has been seen under this code. */
const linked = app => connected() && !!(app === 'workouts' ? conn().workouts : store.get(PLAN, null));
function status(app){
  if (!connected()) return '';
  if (failed) return "Couldn't reach the sync server. It will try again by itself.";
  if (!conn().at) return 'Connecting…';
  const name = app === 'workouts' ? 'workout app' : 'meal planner';
  if (!linked(app)) return `Waiting for your ${name}. Enter this code in its Settings, under ${app === 'workouts' ? 'Calorie Tracker' : 'Connect Calorie Tracker'}.`;
  return `Your ${name} is connected. Last synced ${new Date(conn().at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`;
}

/* ---------- Today's planned meals (Meals tab) ---------- */
/* Today's meals with whether each has been logged. The same meal planned twice needs logging twice. */
function todaysMeals(){
  const plan = store.get(PLAN, null), k = dayKey(), done = (eatenMeals()[k] || []).slice();
  return ((plan && plan.days && plan.days[k]) || []).map(m => {
    const i = done.findIndex(x => x.id === m.id && x.slot === m.slot);
    if (i >= 0) done.splice(i, 1);
    return { ...m, logged: i >= 0 };
  });
}
/* The meal planner's pantry foods with known nutrition; empty when it isn't connected. */
const pantry = () => connected() ? Pantry.clean((store.get(PLAN, null) || {}).pantry) : [];
function logPlanned(m){
  const e = { id: Date.now(), name: String(m.name).slice(0, 80), meal: MEALS.includes(m.slot) ? m.slot : mealFor(new Date()), at: Date.now(), hall: '',
    kcal: Math.round(num(m.kcal)), p: +num(m.p).toFixed(1), c: +num(m.c).toFixed(1), f: +num(m.f).toFixed(1), fiber: +num(m.fiber).toFixed(1), sodium: Math.round(num(m.sodium)),
    base: { qty: 1, unit: 'serving' }, portion: 1, simple: true, yum: { id: m.id, slot: m.slot, date: dayKey() } };
  if (m.est) e.est = true;
  commitLog([e], 0, 'Logged.');
  renderPlan();
  if (window.showLogged) showLogged([e]);
}
function planRow(m){
  const known = m.kcal != null;
  const line = known ? `${m.slot} · ${Math.round(num(m.kcal)).toLocaleString()} kcal${m.est ? ' · estimated' : ''}` : `${m.slot} · add its ingredients in the meal planner to log it`;
  const macros = known ? h('small', { text: `P ${Math.round(num(m.p))} g · C ${Math.round(num(m.c))} g · F ${Math.round(num(m.f))} g` }) : null;
  let end = null;
  if (m.logged) end = h('span', { class: 'yum-done', role: 'img', 'aria-label': 'Logged', html: ico('check') });
  else if (known){ end = h('button', { type: 'button', class: 'yum-log', text: 'Log', 'aria-label': `Log ${m.name}` }); end.onclick = () => { end.disabled = true; logPlanned(m); }; }
  return h('div', { class: 'yum-row' }, FoodPics.node({ name: m.name }, 'mi-sm'), h('div', { class: 'yum-i' }, h('strong', { text: m.name }), h('small', { text: line }), macros), end);
}
function renderPlan(){
  const box = $('#yumPlan'); if (!box) return;
  box.hidden = !linked('planner'); box.innerHTML = '';
  if (box.hidden) return;
  const list = todaysMeals();
  box.append(h('p', { class: 'yum-lbl', text: "Today's meal plan" }));
  if (list.length) list.forEach(m => box.append(planRow(m)));
  else box.append(h('p', { class: 'hint', text: 'Nothing planned for today.' }));
}

addEventListener('visibilitychange', () => { if (document.hidden && timer){ clearTimeout(timer); timer = 0; } sync(); });
addEventListener('pageshow', sync);
addEventListener('online', sync);
setInterval(() => { if (!document.hidden) sync(); }, PULL_EVERY);
window.yumApi = { available, connected, linked, pantry, workoutPlan, code: () => (conn() || {}).code || '', connect, disconnect, status, sync, render: renderPlan };
renderPlan();
})();
