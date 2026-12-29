/* ---------- Smart plan and cheat days (spec 11b) ----------
   The smart plan works out the calorie goal from the person's body, activity and goal (planCalories in setup.js),
   keeps it current when a weight is logged, and adds every active calorie burned to the day's goal. Cheat days are picked per month in a
   calendar; on one the goal is higher (or there is none), the pet is excited, and the plan skips that day. */
(function(){
const P = () => profile || {};
const toast = t => { if (window.homeToast) homeToast(t); };

/* Saved simplicity values move from the old five-level scale to the new four-level one (once). */
if (profile && profile.food && !profile.food.simple4){
  const m = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 4 };
  if (profile.food.simplicity) profile.food.simplicity = m[profile.food.simplicity] || 2;
  profile.food.simple4 = true; store.set('plate.profile', profile);
}

/* A calorie goal the person typed before the smart plan page existed stays theirs: the plan starts off for them (once). */
if (profile && !profile.smartV){
  if (profile.calMode === 'own') profile.addBurn = false;
  profile.smartV = 1; store.set('plate.profile', profile);
}

/* The old Smart plan switch became where the calorie goal comes from: calSrc 'calc' = Calculated, 'own' = My own
   number, with calOwnAt the day it was typed. */
if (profile && !profile.goalV){
  profile.calSrc = profile.addBurn === false ? 'own' : 'calc';
  if (profile.calSrc === 'own' && !profile.calOwnAt) profile.calOwnAt = Date.now();
  delete profile.addBurn; profile.goalV = 1; store.set('plate.profile', profile);
}

/* ---------- calculated goal ---------- */
const smartOn = () => P().calSrc !== 'own';   // the goal is Calculated (kept up to date)
/* The body used for the plan: setup's answers with the latest logged weight. */
function planBody(){
  const b = Object.assign({}, P().body || {}), w = window.lastWeight && lastWeight();
  if (w && w.lb >= 60 && w.lb <= 700) b.lb = w.lb;
  return b;
}
/* The plan for the current answers, with the small adjustment from "Want me to adjust your plan?". */
function currentPlan(){
  const b = planBody(); if (!bodyOk(b)) return null;
  return adjusted(planCalories(b, baseActivity(), P().goal));
}
function adjusted(pl){
  const adj = num(P().planAdj);
  return adj ? { ...pl, target: Math.max(pl.floor, pl.target + adj) } : pl;
}
/* The activity every day starts from: the person's level, or the least movement while the workout app is connected. */
const workoutsSynced = () => !!(window.yumApi && yumApi.linked('workouts'));
const baseActivity = () => ({ ...(P().activity || {}), level: Burn.startLevel((P().activity || {}).level, 0, workoutsSynced()) });
/* Redo the calorie goal when the smart plan is on. Returns the change in kcal. */
function planRecalc(){
  if (!smartOn()) return 0;
  const pl = currentPlan(); if (!pl) return 0;
  const was = num(P().calGoal); profile.calGoal = pl.target; profile.calMode = 'est';
  store.set('plate.profile', profile);
  return pl.target - was;
}
/* "Lose 1 lb/wk", "Maintain" or "Gain 0.5 lb/wk" (the plan's goal, whichever the source). */
function planWords(){
  const g = P().goal || {};
  if (g.type !== 'lose' && g.type !== 'gain') return 'Maintain';
  const p = num(g.pace) || 0.5;
  return `${g.type === 'lose' ? 'Lose' : 'Gain'} ${isMetric() ? `${+(p * 0.45359237).toFixed(1)} kg` : `${+p.toFixed(2)} lb`}/wk`;
}

/* A small question sheet over whatever is open (two buttons, the first is primary). */
function ask(title, text, a, b){
  const d = h('dialog', { class: 'sheet asksheet' },
    h('div', { class: 'edhead' }, h('h2', { text: title })),
    text ? h('p', { class: 'lead', text }) : null);
  const btn = (o, cls) => { const x = h('button', { type: 'button', class: 'btn wide ' + cls, text: o[0] }); x.onclick = () => { d.close(); o[1](); }; return x; };
  d.append(btn(a, 'primary'), btn(b, 'ghost'));
  d.addEventListener('close', () => setTimeout(() => d.remove(), 300));
  document.body.append(d); d.showModal();
}

/* After a weight is logged: recalculate (not on a cheat day), then the target and pace checks. */
function afterWeight(){
  if (!smartOn() || isCheatDay(dayKey())) return;
  const ch = planRecalc();
  if (Math.abs(ch) >= 25) toast('Plan updated');
  render();
  if (targetCheck()) return;
  paceCheck();
}
/* "You reached your target weight", once per target. */
function targetCheck(){
  const g = P().goal || {}, w = window.lastWeight && lastWeight(), t = num(g.target);
  if (!w || !t || (g.type !== 'lose' && g.type !== 'gain') || g.reachedAt === t) return false;
  if (g.type === 'lose' ? w.lb > t : w.lb < t) return false;
  g.reachedAt = t; store.set('plate.profile', profile);
  ask('You reached your target weight', '', ['Switch to Maintain', () => { g.type = 'maintain'; g.pace = 0; profile.planAdj = 0; planRecalc(); store.set('plate.profile', profile); render(); }], ['Keep going', () => {}]);
  return true;
}
/* At most once every two weeks, with at least four weigh-ins in that time (cheat days left out): if the real weekly
   change is off the planned pace by more than half of it, offer to adjust by up to 100 kcal. */
function paceCheck(){
  const g = P().goal || {}; if (g.type !== 'lose' && g.type !== 'gain') return;
  const now = Date.now(), last = store.get('plate.planCheck', 0), W = 14 * 864e5;
  if (now - last < W) return;
  const ws = store.get('plate.weights', []).filter(w => w.t >= now - W && !isCheatDay(dayKey(new Date(w.t))));
  if (ws.length < 4) return;
  const wk = (ws[ws.length - 1].t - ws[0].t) / (7 * 864e5); if (wk < 1) return;
  const real = (ws[ws.length - 1].lb - ws[0].lb) / wk, plan = (g.type === 'lose' ? -1 : 1) * (num(g.pace) || 0.5);
  store.set('plate.planCheck', now);
  if (Math.abs(real - plan) <= Math.abs(plan) / 2) return;
  /* Losing too slowly or gaining too fast: a little less. Losing too fast or gaining too slowly: a little more. */
  const less = real > plan, kcal = Math.min(100, Math.round(Math.abs(real - plan) * 500 / 10) * 10) * (less ? -1 : 1);
  ask('Want me to adjust your plan?', `Your weight is changing ${less ? 'a bit slower' : 'a bit faster'} than planned. Yum! can ${less ? 'lower' : 'raise'} your daily calories by ${Math.abs(kcal)} kcal.`,
    ['Adjust', () => { profile.planAdj = num(P().planAdj) + kcal; planRecalc(); store.set('plate.profile', profile); render(); toast('Plan updated'); }], ['Keep as is', () => {}]);
}

/* ---------- cheat days ---------- */
const cheatSet = () => Object.assign({ on: false, mode: 'higher', extra: 500 }, (P().food || {}).cheat || {});
const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const cheatDays = () => store.get('plate.cheatDays', {});
/* A month's picks: an array of day keys, 'none', or undefined (not picked yet). */
const cheatMonth = mk => cheatDays()[mk];
function setCheatMonth(mk, v){ const a = cheatDays(); if (v === undefined) delete a[mk]; else a[mk] = v; store.set('plate.cheatDays', a); }
const isCheatDay = k => { if (!cheatSet().on) return false; const m = cheatMonth(k.slice(0, 7)); return Array.isArray(m) && m.includes(k); };
/* The reminder shows while the switch is on and this month has nothing picked and was not marked "none". */
const cheatNeedsPick = () => { if (!profile || !cheatSet().on) return false; const m = cheatMonth(monthKey()); return m !== 'none' && !(Array.isArray(m) && m.length); };
function cheatWords(){
  if (!cheatSet().on) return 'Off';
  const m = cheatMonth(monthKey());
  return m === 'none' ? 'None this month' : Array.isArray(m) && m.length ? `${m.length} this month` : 'Not picked';
}

const healthOf = d => ((d && d.workouts) || []).filter(w => w.src === 'Apple Health').reduce((total, w) => total + num(w.kcal), 0);
/* The plan for one day: an Apple Health number makes it start from the least movement too. */
const dayPlan = d => planCalories(planBody(), { level: Burn.startLevel(baseActivity().level, healthOf(d)) }, P().goal);
/* A day's movement: level (the starting level's part, already in that day's plan), health (an Apple Health number), others
   (every other workout that counts), move (all of it together) and extra (the active calories past level). */
function dayMovement(d){
  const list = (d && d.workouts) || [], b = planBody();
  const level = bodyOk(b) ? Burn.breakdown(dayPlan(d), 0).move : 0;
  const health = healthOf(d);
  const others = Workouts.burned(list) - health;
  const move = Burn.movementOn(level, health, others);
  return { level, health, others, move, extra: move - level };
}
/* What the safe minimum adds to the calculated goal before any exercise (0 with My own number). */
const planMinimum = d => smartOn() && bodyOk(planBody()) ? Burn.breakdown(dayPlan(d), 0).minimum : 0;
/* The day's goal before active calories. It is the saved goal, unless an Apple Health number replaced the activity level. */
function dayBase(d){
  const saved = num(P().calGoal) || 2000;
  if (!smartOn() || !bodyOk(planBody()) || Burn.startLevel(baseActivity().level, healthOf(d)) === baseActivity().level) return saved;
  return adjusted(dayPlan(d)).target;
}
/* The active calories that raise a day's goal. A typed goal already covers the person's usual movement. */
function dayExtra(d){
  const m = dayMovement(d);
  if (smartOn() || !bodyOk(planBody())) return m.extra;
  return Math.max(0, m.move - dayMovement(null).level);
}
/* The day's calorie goal: dayBase, plus the active calories burned (dayMovement) once they have used up what the
   safe minimum adds (minimum: what is left of it), plus the cheat-day extra.
   On a "No goal" cheat day there is no goal (nogoal: true; goal stays a number for the code that divides by it). */
function dayGoal(d, k){
  d = d || today(); k = k || dayKey();
  const base = dayBase(d), burn = Workouts.burned(d.workouts);
  const { minimum, added: fromBurn } = Burn.addToGoal(planMinimum(d), dayExtra(d)), cs = cheatSet(), cheat = isCheatDay(k) ? cs.mode : null;
  const cheatKcal = cheat === 'higher' ? num(cs.extra) || 500 : 0;
  return { goal: base + fromBurn + cheatKcal, base, burn, fromBurn, minimum, cheat, cheatKcal, nogoal: cheat === 'none' };
}

Object.assign(window, { smartOn, dayMovement, dayPlan, baseActivity, workoutsSynced, planBody, currentPlan, planRecalc, planWords, planAsk: ask, afterWeight,
  cheatSet, monthKey, cheatMonth, setCheatMonth, isCheatDay, cheatNeedsPick, cheatWords, dayGoal });
})();
