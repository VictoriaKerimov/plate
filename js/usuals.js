/* What the person usually eats around now, for one-tap logging (Log food sheet). Worked out from the food log on the
   phone, with no AI. Runs in the browser and in Node (tests/usuals.test.js). */
(function(root){
const DAY = 864e5;
const LOOK_BACK = 45;      // days of history that count
const HALF_LIFE = 14;      // a food eaten two weeks ago counts half as much as one eaten today
const NEAR_HOURS = 2.5;    // eaten this close to the time of day now counts fully
const key = e => String((e && e.name) || '').trim().toLowerCase();
const dayStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const keyOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (k, now) => Math.round((dayStart(now) - parseDay(k)) / DAY);
const hourOf = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
/* When a food was eaten: its own time, or its id (a timestamp). 0 = unknown. */
const eatenAt = e => +e.at > 1e12 ? +e.at : +e.id > 1e12 ? +e.id : 0;
const hourGap = (a, b) => { const g = Math.abs(a - b); return Math.min(g, 24 - g); };

/* Up to `max` foods logged on at least two different days, best first. Foods already logged today are left out.
   Each result is the latest logged copy, so it carries the last amount. */
function usualFoods(days, now, max = 4){
  const foods = new Map(), hour = hourOf(now), eatenToday = new Set(((days[keyOf(now)] || {}).entries || []).map(key));
  Object.keys(days).sort().forEach(k => {
    const ago = daysAgo(k, now);
    if (!(ago > 0 && ago <= LOOK_BACK)) return;
    ((days[k] && days[k].entries) || []).forEach(e => {
      const id = key(e); if (!id || eatenToday.has(id)) return;
      const f = foods.get(id) || { days: new Set(), score: 0 };
      const at = eatenAt(e), near = !at || hourGap(hourOf(at), hour) <= NEAR_HOURS ? 1 : 0.15;
      f.score += near * Math.pow(0.5, ago / HALF_LIFE);
      f.days.add(k); f.last = e; foods.set(id, f);
    });
  });
  return [...foods.values()].filter(f => f.days.size >= 2).sort((a, b) => b.score - a.score).slice(0, max).map(f => f.last);
}

/* The most recent day this week with this meal logged: { foods, ago }, or null. Nothing once the meal has food today. */
function lastMeal(days, meal, now){
  const of = k => ((days[k] && days[k].entries) || []).filter(e => e.meal === meal);
  if (of(keyOf(now)).length) return null;
  for (let ago = 1; ago <= 7; ago++){
    const d = dayStart(now); d.setDate(d.getDate() - ago);
    const foods = of(keyOf(d));
    if (foods.length) return { foods, ago };
  }
  return null;
}

/* A new log entry with the same food and amount. Anything tied to the old meal stays behind. */
function copyFood(e, meal, id){
  const c = JSON.parse(JSON.stringify(e));
  ['mealName', 'yum', 'check', 'favId'].forEach(k => delete c[k]);
  return Object.assign(c, { id, at: id, meal });
}

const api = { usualFoods, lastMeal, copyFood };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Usuals = api;
})(typeof window !== 'undefined' ? window : globalThis);
