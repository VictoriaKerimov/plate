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

/* The activity level a day's movement starts from. The person's own level is a guess at the whole day, used only when
   nothing measures it: with an Apple Health number that day, or the workout app connected, it starts from the least
   anyone moves (the lowest level) and what was measured goes on top. */
const LEAST = 'low';
const startLevel = (level, health, synced) => health > 0 || synced ? LEAST : level;

/* Movement for one day: the starting level's part plus the day's workouts. An Apple Health number is all of the day's
   active calories, everyday movement included, so it takes the place of the starting level once it is higher.
   health is that number (0 when there is none), others is every other workout that counts. */
function movementOn(move, health, others){
  return Math.round(Math.max(move, health || 0) + (others || 0));
}

/* The activity level's movement up to this time of day: 0 at midnight, all of it by the next one. Only for the Movement
   row; the totals and the goal count the full day's. */
function movementSoFar(move, now){
  return Math.round(move * (now.getHours() * 60 + now.getMinutes()) / 1440);
}

/* How a day's active calories change the goal. When the plan is held up by the safe minimum, exercise first replaces what
   the minimum adds, so the goal stays at the minimum; only the rest raises it. */
function addToGoal(minimum, extra){
  const used = Math.min(Math.max(0, minimum || 0), Math.max(0, extra || 0));
  return { minimum: Math.max(0, minimum || 0) - used, added: Math.max(0, extra || 0) - used };
}

const api = { FACTORS, dailyBurn, digestOf, addToGoal, movementOn, startLevel, movementSoFar, breakdown };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Burn = api;
})(typeof window !== 'undefined' ? window : globalThis);
