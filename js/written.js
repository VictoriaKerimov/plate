/* Nutrition numbers written in a photo (a label, a menu, a screenshot of a list) are the numbers logged (spec 8, "Numbers
   written in a photo"). The AI copies them into "written" exactly as printed and says how many times they go into the
   portion; this file reads that answer and puts the numbers on the food. Runs in the browser and in Node (tests/written.test.js). */
(function(root){
const FIELDS = { calories: 'kcal', protein_g: 'p', carbs_g: 'c', fat_g: 'f', fiber_g: 'fiber', sugar_g: 'sugar', sodium_mg: 'sodium' };
const KEYS = Object.values(FIELDS);
const MAX_KCAL = 20000, MAX_TIMES = 100;
const round = (k, v) => k === 'kcal' ? Math.round(v) : Math.round(v * 10) / 10;

/* "~590", "34 g" and "1,010" are numbers too; null when there is none. */
function number(v){
  const m = v === null || v === undefined ? null : String(v).replace(/,(?=\d{3})/g, '').match(/-?\d+(?:\.\d+)?/);
  return m && +m[0] >= 0 ? +m[0] : null;
}

/* The written numbers of one AI item for the whole portion: { dish, values: { kcal, p, ... } }, or null when there are none.
   Only nutrients that were written are in values. dish is true when they are for the whole dish the item belongs to. */
function read(item){
  const w = item && item.written;
  if (!w || typeof w !== 'object') return null;
  const times = number(w.times) > 0 ? Math.min(MAX_TIMES, number(w.times)) : 1, values = {};
  Object.entries(FIELDS).forEach(([from, to]) => {
    const v = number(w[from]);
    if (v !== null) values[to] = round(to, v * times);
  });
  /* an answer filled in with zeros for a food that clearly has calories is not something that was written */
  if (!Object.values(values).some(v => v > 0) && !(values.kcal === 0 && !(number(item.calories) > 20))) return null;
  if (values.kcal === undefined && ['p', 'c', 'f'].every(k => values[k] !== undefined)) values.kcal = Math.round(values.p * 4 + values.c * 4 + values.f * 9);
  if (values.kcal > MAX_KCAL) return null;
  return { dish: w.of === 'dish', values };
}

/* Gives a food one total; its ingredients share it the way they shared the old one, so they still add up. */
function setTotal(food, k, v){
  const ing = Array.isArray(food.ing) ? food.ing : [], sum = key => ing.reduce((a, g) => a + (+g[key] || 0), 0);
  const by = sum(k) > 0 ? k : 'kcal', all = sum(by), shares = ing.map(g => all > 0 ? (+g[by] || 0) / all : 1 / ing.length);
  ing.forEach((g, i) => { g[k] = v * shares[i]; });
  food[k] = round(k, v);
}

/* Puts the written numbers on a food. Nutrients that were not written follow the calories, so they still fit. */
function apply(food, values){
  const before = +food.kcal, factor = values.kcal !== undefined && before > 0 ? values.kcal / before : 1;
  const old = Object.fromEntries(KEYS.map(k => [k, +food[k] || 0]));
  KEYS.filter(k => k !== 'kcal').forEach(k => {
    let v = values[k] !== undefined ? values[k] : old[k] * factor;
    if (values[k] === undefined && (k === 'sugar' || k === 'fiber')) v = Math.min(v, food.c);   // never more than the carbs, set just before
    setTotal(food, k, v);
  });
  if (values.kcal !== undefined) setTotal(food, 'kcal', values.kcal);
  return food;
}

const api = { read, apply };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Written = api;
})(typeof window !== 'undefined' ? window : globalThis);
