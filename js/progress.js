/* ---------- Progress card on Home ----------
   Today's net (calories eaten minus what the day has burned so far, the Net total on the Goal page) and the range to aim for. */
(function(root){
/* Limits on the net, in kcal a day: 2 lb a week down (the CDC's steady pace is 1 to 2 lb a week) and about
   500 kcal up (Slater and others, 2019, start gains at about 360 to 480 kcal). */
const LOWEST = -1000, HIGHEST = 500;
const LOSE_GAIN_ROOM = 250;   // half a pound a week either side of the plan
const MAINTAIN_ROOM = 120;    // about a quarter of a pound a week

/* The net to aim for, { low, high }, around today's goal. The low end never means eating under the safe minimum (floor).
   Losing never goes above 0 and gaining never below it, unless the safe minimum leaves no other room.
   way is the plan's direction (-1 losing), because early in the day the burn is still close to the safe minimum.
   cheat is a cheat day's extra calories: they raise the top end only. */
function netRange({ goal, burned, floor, cheat = 0, way = 0 }){
  const plan = Math.max(LOWEST, Math.min(HIGHEST, goal - burned));
  const maintaining = way >= 0 && Math.abs(plan) < MAINTAIN_ROOM;
  const room = maintaining ? MAINTAIN_ROOM : LOSE_GAIN_ROOM;
  let low = Math.max(plan - room, LOWEST, floor - burned);
  let high = Math.min(plan + room, HIGHEST);
  if (way < 0 || (!maintaining && plan < 0)) high = Math.min(high, 0);
  if (!maintaining && plan > 0) low = Math.max(low, 0);
  low = Math.ceil(low / 10) * 10;
  high = Math.max(Math.ceil(high / 10) * 10, low + (way < 0 && low < 0 ? 10 : room));
  return { low, high: high + cheat };
}

if (typeof module !== 'undefined' && module.exports){ module.exports = { netRange }; return; }

/* Eaten, burned and net for today, or null without a height, weight and age. */
function dayNet(){
  const body = planBody();
  if (!bodyOk(body)) return null;
  const day = days[dayKey()];
  const eaten = Math.round(((day || {}).entries || []).reduce((total, entry) => total + num(entry.kcal), 0));
  const burned = dayBurn(day).total;
  return { eaten, burned, net: eaten - burned, floor: dayPlan(day).floor };
}
/* The burn the range is set against: the day's so far, which a calculated goal follows. A typed goal is for the whole day,
   so it is set against what the whole day should burn. */
function aimBurn(burned){
  if (smartOn()) return burned;
  const day = days[dayKey()], plan = dayPlan(day), { health, others } = dayMovement(day);
  return Math.round(plan.bmr + plan.digest + Burn.movementOn(plan.move, health, others));
}
const whole = n => Math.round(n).toLocaleString();
const signed = n => n ? `${n < 0 ? '-' : '+'}${whole(Math.abs(n))}` : '0';

function renderProgress(){
  const today = dayNet();
  document.querySelector('#homeCards > [data-sec=net]').classList.toggle('gated', !today);
  if (!today) return;
  const { burned, net, floor } = today, goal = dayGoal(days[dayKey()], dayKey());
  $('#netBig').innerHTML = `${signed(net)}<small> kcal net</small>`;
  $('#netMaint').textContent = `${whole(burned)} kcal`;   // eating this much keeps the weight steady: a net of 0
  /* A "No goal" cheat day has nothing to aim for. */
  $('#netEatRow').hidden = $('#netAim').hidden = $('#netAimRow').hidden = goal.nogoal;
  if (goal.nogoal) return;
  const against = aimBurn(burned);
  const { low, high } = netRange({ goal: goal.goal - goal.cheatKcal, burned: against, floor, cheat: goal.cheatKcal, way: Math.sign(goal.change || 0) });
  /* The bar runs from nothing eaten to a bit past the range and maintenance, so the dot moves right as food is logged.
     Eating far past them stretches the bar, so the dot never leaves it. */
  const { eaten } = today, end = Math.max(against + high + 300, burned + 400, eaten), at = n => Math.max(0, Math.min(100, n / end * 100));
  $('#netBand').style.left = `${at(against + low)}%`;
  $('#netBand').style.width = `${at(against + high) - at(against + low)}%`;
  $('#netLine').style.left = `${at(burned)}%`;
  $('#netDot').style.left = `${at(eaten)}%`;
  $('#netRange').textContent = `${signed(low)} to ${signed(high)}`;
  $('#netEat').textContent = `${whole(against + low)} to ${whole(against + high)} kcal`;
}
Object.assign(root, { dayNet, renderProgress });
})(typeof window !== 'undefined' ? window : globalThis);
