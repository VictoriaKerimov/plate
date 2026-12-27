/* Workouts sent by the owner's workout app (Yum! - Workouts, spec 16), put in this app's own list of workouts so the
   Workouts tab, the calendar and the day's calorie goal count them. The workout app only knows minutes, so the calories
   are worked out here from the body weight, unless a workout came with its own number (from Apple Health).
   Runs in the browser and in Node (tests/workouts.test.js). */
(function(root){
/* METs (how many times more than resting) from the 2024 Adult Compendium of Physical Activities, ordinary effort. */
const MET = { Walk: 3.8, Run: 7.5, Hike: 5.3, Bike: 7, Swim: 5.8, Row: 5, Yoga: 2.3, Dance: 4.8, Class: 5, Strength: 3.5, Sport: 6, Climb: 5.8 };
/* A planned workout, by the kind of moves it had most of. */
const MET_TYPE = { Strength: 3.5, Calisthenics: 3.8, Cardio: 6, Pilates: 2.8, Core: 2.8, Stretch: 2.3 };
const LB_PER_KG = 2.20462, AVERAGE_LB = 150, HEALTH = 'Apple Health';

/* Calories burned on top of resting, because the daily goal already counts resting. */
function estimate(w, lb){
  const met = w.kind === 'Workout' ? MET_TYPE[w.type] || 3.5 : MET[w.kind] || 4;
  /* A cardio warm-up is part of the workout's minutes, but burns at its own rate. */
  const warm = w.warm && w.warm.minutes > 0 ? Math.min(w.warm.minutes, w.minutes) : 0;
  const effort = (met - 1) * (w.minutes - warm) + (warm ? ((MET[w.warm.kind] || 4) - 1) * warm : 0);
  return Math.round(effort * (lb > 0 ? lb : AVERAGE_LB) / LB_PER_KG / 60);
}
const fits = w => !!w && !!w.id && /^\d{4}-\d\d-\d\d$/.test(w.date) && w.minutes > 0 && w.minutes <= 1440;
/* Makes the synced workouts in `days` the same as the workout app's document, for the days it covers. True when anything
   changed. Workouts added in this app are left alone, and a workout already here keeps its calories when the weight changes. */
function merge(days, doc, lb){
  if (!doc || !Array.isArray(doc.done) || !doc.from) return false;
  const byDay = {};
  doc.done.filter(fits).forEach(w => { (byDay[w.date] ||= []).push(w); });
  let changed = false;
  new Set([...Object.keys(days).filter(k => k >= doc.from), ...Object.keys(byDay)]).forEach(k => {
    const had = (days[k] && days[k].workouts) || [], mine = had.filter(w => !w.app);
    const next = mine.concat((byDay[k] || []).map(w => {
      const made = { id: 'w' + w.id, name: String(w.name || w.kind).slice(0, 60), minutes: Math.round(w.minutes), kind: w.kind, type: w.type || '', given: w.kcal > 0 ? Math.min(5000, Math.round(w.kcal)) : 0, app: true };
      if (w.warm && w.warm.minutes > 0) made.warm = { kind: String(w.warm.kind), minutes: Math.round(w.warm.minutes) };
      const old = had.find(x => x.id === made.id);
      const same = old && ['minutes', 'kind', 'type', 'given'].every(p => old[p] === made[p]) && JSON.stringify(old.warm) === JSON.stringify(made.warm);
      return { ...made, kcal: made.given || (same ? old.kcal : Math.min(5000, estimate(made, lb))), src: 'Workout app',
        ...(old && old.extra ? { extra: true } : {}) };   // the person's own choice, see counts()
    }));
    if (JSON.stringify(next) === JSON.stringify(had)) return;
    (days[k] ||= { entries: [], water: 0, adds: [] }).workouts = next;
    changed = true;
  });
  return changed;
}
/* A pasted Apple Health number is all the active calories of the day, so it takes the place of the other workouts.
   Those stay in the list with their own number, but aren't counted, unless the person said Apple Health missed one (`extra`). */
const hasHealth = list => list.some(w => w.src === HEALTH);
const counts = (w, list) => w.src === HEALTH || !!w.extra || !hasHealth(list);
const burned = (list = []) => list.reduce((sum, w) => sum + (counts(w, list) ? +w.kcal || 0 : 0), 0);
/* 65 as "1 hr 5 min". */
const time = n => n < 60 ? `${n} min` : `${Math.floor(n / 60)} hr${n % 60 ? ` ${n % 60} min` : ''}`;
const WARM_WORD = { Walk: 'walking', Run: 'running', Bike: 'biking', Row: 'rowing' };
/* The small line under a workout's name: how long, and what kind when the name doesn't say it. */
function line(w){
  if (w.src === HEALTH) return 'All active calories';
  if (!w.app) return w.src;
  const warm = w.warm && w.warm.minutes > 0 ? Math.min(w.warm.minutes, w.minutes) : 0;
  const kind = w.kind === 'Workout' ? w.type : w.kind;
  return [time(w.minutes), warm ? `with ${time(warm)} of ${WARM_WORD[w.warm.kind] || 'cardio'}` : kind && kind !== w.name ? kind.toLowerCase() : ''].filter(Boolean).join(', ');
}

const api = { merge, estimate, burned, counts, hasHealth, time, line };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Workouts = api;
})(typeof window !== 'undefined' ? window : globalThis);
