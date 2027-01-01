/* ---------- Daily burn (spec 11b, "How the goal is worked out") ----------
   Total burn = resting + everyday movement + digesting food + exercise. Resting is Mifflin-St Jeor. The standard activity
   factors already give resting, movement and digestion together, so digestion (10% of the calories eaten to stay at the
   same weight) is split out of that total, never added on top, which would count it twice. That is the plan for a full day.
   A day itself starts from resting only and adds movement and digestion as they happen (burnedOn), and its goal follows. */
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

/* Calories burned digesting the food eaten. */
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

/* How much of a day has gone by: 0 at midnight, 1 at the next one. */
const dayPart = now => (now.getHours() * 60 + now.getMinutes()) / 1440;

/* What one day has burned, in whole numbers that add up: rest + move + digest = total. Resting is the full day's from the
   start. Movement climbs through the day (part) and digestion with the food eaten. burn is dailyBurn's answer. */
function burnedOn({ burn, part, health, others, eaten }){
  const rest = Math.round(burn.bmr), move = movementOn(burn.move * part, health, others), digest = digestOf(eaten);
  return { rest, move, digest, total: rest + move + digest };
}

/* The goal for that burn: total + change + minimum + adjust = goal. change is the plan's kcal a day for its pace, minimum
   what the safe minimum (floor) adds, adjust the answer to "Want me to adjust your plan?". */
function goalFor(total, change, floor, adj){
  const held = Math.max(floor, total + change), goal = Math.max(floor, held + (adj || 0));
  return { change, minimum: held - total - change, adjust: goal - held, goal };
}

/* What a finished day passes on to the next one: the calories left (+) or eaten past its goal (-). Calories left count only
   down to low, the bottom of that day's range to aim for. A day with nothing logged passes on nothing, because not logging
   isn't the same as not eating. */
function carryOf(goal, eaten, low){
  if (!(eaten > 0)) return 0;
  return Math.round(eaten >= goal ? goal - eaten : goal - Math.max(eaten, Math.min(low, goal)));
}
/* A goal with yesterday's calories in it: goal before + carry + held = goal. Taking calories off stops at least, the lowest
   goal the range allows, and never raises a goal that is already lower. held is what that limit puts back, so at the safe
   minimum the goal stays and the minimum's own part grows by what came from yesterday. */
function withCarry(goal, carry, least){
  const next = carry < 0 ? Math.max(Math.min(goal, Math.round(least)), goal + carry) : goal + carry;
  return { goal: next, held: next - goal - carry };
}

const api = { FACTORS, dailyBurn, digestOf, movementOn, startLevel, dayPart, burnedOn, goalFor, carryOf, withCarry };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Burn = api;
})(typeof window !== 'undefined' ? window : globalThis);
