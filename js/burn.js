/* ---------- Daily burn (spec 11b, "How the goal is worked out") ----------
   Total burn = resting + everyday movement + digesting food + exercise. Resting is Mifflin-St Jeor. The standard activity
   factors already give resting, movement and digestion together, so digestion (10% of the calories eaten to stay at the
   same weight) is split out of that total, never added on top, which would count it twice. Active calories from the Workouts tab
   are added to the day's movement and to that day's goal. */
(function(root){
const DIGEST = 0.1;
const FACTORS = { low: 1.2, light: 1.375, moderate: 1.55, high: 1.725, extra: 1.9 };

/* { bmr, move, digest, maint } in kcal a day, not rounded. A blank or unknown level means moderate. */
function dailyBurn(body, level){
  const bmr = 10 * body.kg + 6.25 * body.cm - 5 * body.age + (body.sex === 'm' ? 5 : -161);
  const maint = bmr * (FACTORS[level] || FACTORS.moderate);
  const digest = maint * DIGEST;
  return { bmr, move: maint - bmr - digest, digest, maint };
}

/* Whole numbers for the screen that always add up: rest + move + digest = total, and
   total + change + minimum + adjust = goal. pl is planCalories' answer, goal the calorie goal in use. */
function breakdown(pl, goal){
  const total = pl.raw - pl.delta;
  const rest = Math.round(pl.bmr);
  const digest = Math.round(pl.digest);
  return { rest, move: total - rest - digest, digest, total, change: pl.delta, minimum: pl.target - pl.raw, adjust: goal - pl.target, goal };
}

/* Calories burned digesting food already eaten, for the line that climbs through the day. It never changes the goal. */
const digestOf = eaten => Math.round(Math.max(0, +eaten || 0) * DIGEST);

/* Movement for one day: the activity level's part plus the day's workouts. An Apple Health number is all of the day's
   active calories up to when it was pasted, everyday movement included, so it takes the place of the activity level for that
   part of the day. left is the share of the day after it (dayLeft), which the activity level fills in. Never less than
   the activity level, so a quiet day doesn't lower the goal.
   health is that number (0 when there is none), others is every other workout that counts. */
function movementOn(move, health, others, left = 0){
  const known = health > 0 ? health + move * left : 0;
  return Math.round(Math.max(move, known) + (others || 0));
}
/* The share (0 to 1) of the active day, 7 AM to 10 PM, still to come at a time on that day. A number pasted at 10 PM or
   later counts as the whole day. */
const WAKE = 7, SLEEP = 22;
function dayLeft(when){
  const hour = when.getHours() + when.getMinutes() / 60;
  return Math.max(0, Math.min(1, (SLEEP - hour) / (SLEEP - WAKE)));
}

/* How a day's active calories change the goal. When the plan is held up by the safe minimum, exercise first replaces what
   the minimum adds, so the goal stays at the minimum; only the rest raises it. */
function addToGoal(minimum, extra){
  const used = Math.min(Math.max(0, minimum || 0), Math.max(0, extra || 0));
  return { minimum: Math.max(0, minimum || 0) - used, added: Math.max(0, extra || 0) - used };
}

const api = { FACTORS, dailyBurn, digestOf, addToGoal, movementOn, dayLeft, breakdown };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Burn = api;
})(typeof window !== 'undefined' ? window : globalThis);
