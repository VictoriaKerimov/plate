/* ---------- Smart plan and cheat days (spec 11b) ----------
   The smart plan works out the calorie goal from the person's body, activity and goal (planCalories in setup.js),
   keeps it current when a weight is logged, and makes each day's goal follow what that day has burned so far. Cheat days are picked per month in a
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
const eatenOn = d => ((d && d.entries) || []).reduce((total, e) => total + num(e.kcal), 0);
/* How much of day k has gone by: all of it for a past day. */
const partOf = k => k === dayKey() ? Burn.dayPart(new Date()) : 1;
/* A day's movement: level (the starting level's part so far), health (an Apple Health number), others (every other workout
   that counts) and active (the calories that come from those two). */
function dayMovement(d, k = dayKey()){
  const level = bodyOk(planBody()) ? Math.round(dayPlan(d).move * partOf(k)) : 0;
  const health = healthOf(d), others = Workouts.burned((d && d.workouts) || []) - health;
  return { level, health, others, active: others + (health > level ? health : 0) };
}
/* What day k has burned (Burn.burnedOn), or null without a height, weight and age. */
function dayBurn(d, k = dayKey()){
  if (!bodyOk(planBody())) return null;
  const { health, others } = dayMovement(d, k);
  return Burn.burnedOn({ burn: dayPlan(d), part: partOf(k), health, others, eaten: eatenOn(d) });
}
/* Active calories added to a typed goal, which already covers the person's usual full day of movement. */
function typedExtra(d){
  const { health, others } = dayMovement(d);
  if (!bodyOk(planBody())) return health + others;
  return Math.max(0, Burn.movementOn(dayPlan(d).move, health, others) - Math.round(dayPlan(null).move));
}
/* The day's calorie goal. A calculated one follows the day's burn, so it rises with movement, food and workouts, and never
   goes under the safe minimum. fromBurn is the part that active calories added; change, minimum and adjust are
   Burn.goalFor's. A typed goal is that number plus active calories. A cheat day adds its extra.
   On a "No goal" cheat day there is no goal (nogoal: true; goal stays a number for the code that divides by it). */
function dayGoal(d, k){
  d = d || today(); k = k || dayKey();
  const cs = cheatSet(), cheat = isCheatDay(k) ? cs.mode : null, cheatKcal = cheat === 'higher' ? num(cs.extra) || 500 : 0;
  const burn = Workouts.burned(d.workouts), burned = smartOn() ? dayBurn(d, k) : null;
  let parts = {}, plain = num(P().calGoal) || 2000, fromBurn = 0;
  if (burned){
    const pl = dayPlan(d), goalAt = total => Burn.goalFor(total, pl.delta, pl.floor, num(P().planAdj));
    parts = goalAt(burned.total); plain = parts.goal;
    fromBurn = plain - goalAt(burned.total - dayMovement(d, k).active).goal;
  } else { fromBurn = typedExtra(d); plain += fromBurn; }
  return { ...parts, goal: plain + cheatKcal, burn, fromBurn, cheat, cheatKcal, nogoal: cheat === 'none' };
}

Object.assign(window, { smartOn, dayMovement, dayBurn, dayPlan, baseActivity, workoutsSynced, planBody, currentPlan, planRecalc, planWords, planAsk: ask, afterWeight,
  cheatSet, monthKey, cheatMonth, setCheatMonth, isCheatDay, cheatNeedsPick, cheatWords, dayGoal });
})();
