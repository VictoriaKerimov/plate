/* The meal planner's pantry as a nutrition source (spec 8c, 16). When someone logs a food that is in their pantry with
   known nutrition, those numbers win over the food database and the AI's estimate. The AI only says which pantry food
   it is and how much of it was used; the numbers always come from the pantry.
   Pantry foods are { name, kcal, p, c, f, fiber, sodium } per 100 g, plus g: one serving in grams, when known.
   Runs in the browser and in Node (tests/pantry.test.js). */
(function(root){
const PortionLib = root.Portion || (typeof require !== 'undefined' ? require('./portion.js') : null);
const KEYS = ['kcal', 'p', 'c', 'f', 'fiber', 'sodium'];
const pos = v => { const n = +v; return n > 0 && isFinite(n) ? n : 0; };
const round1 = v => Math.round(v * 10) / 10;
const key = s => String(s || '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();

/* The synced list, tidied: anything without a name or calories is dropped. */
function clean(list){
  return (Array.isArray(list) ? list : []).filter(x => x && x.name && isFinite(parseFloat(x.kcal))).map(x => {
    const food = { name: String(x.name).slice(0, 80), g: pos(x.g) };
    KEYS.forEach(k => { food[k] = pos(x[k]); });
    return food;
  });
}

/* The part of the AI request that lists the pantry. */
function context(foods){
  if (!foods.length) return '';
  return `\n\nFoods in my pantry at home, as id|name|label serving size:\n` +
    foods.map((x, i) => `${i + 1}|${x.name.replace(/[|\n]/g, ' ')}|${x.g ? x.g + ' g' : 'unknown'}`).join('\n') +
    `\n\nWhen a food I ate is most likely one of these, add "pantry_id" (the id above) and "pantry_g" to that item. pantry_g is how many grams of the pantry product, weighed the way its package is sold, went into my portion: for 1 cup of cooked rice made from a bag of dry rice it is about 60, and when the food is eaten just as it is sold it is the same as grams. When I count in servings of that product, use its label serving size. Keep a pantry product as one item instead of splitting it. Match only the same kind of food: a brand or flavor I left out is fine ("yogurt" can be the Greek yogurt in the pantry), but milk is not oat milk, chicken is not chicken broth, and food from a restaurant or a different brand I named is not from my pantry. If several fit equally well or you are unsure, leave pantry_id out. Still give your own estimate of the calories and macros as usual.`;
}

/* The pantry food for one AI item: the one it named, or one with exactly the same name. */
function find(ai, foods){
  if (ai.pantry_id !== undefined && ai.pantry_id !== null && ai.pantry_id !== '') return foods[Math.round(+ai.pantry_id) - 1] || null;
  const name = key(ai.name);
  return (name && foods.find(x => key(x.name) === name)) || null;
}

/* What the AI's portion of a pantry food comes to: { unit, qty, g, units, kcal, p, c, f, fiber, sodium }, or null when
   its weight can't be known. The count and unit the person gave are kept (js/portion.js). */
function portion(ai, food){
  const isServing = PortionLib.unitName(ai.unit) === 'serving' && food.g > 0;
  if (!isServing && !pos(ai.grams) && !pos(ai.unit_g) && !PortionLib.isWeight(PortionLib.unitName(ai.unit))) return null;
  const said = PortionLib.portionOf(isServing ? { ...ai, grams: 0, unit_g: food.g } : ai, food.g ? [{ u: 'serving', g: food.g }] : []);
  /* Rice, pasta and meat are sold raw and eaten cooked: "dry" is how much package weight one eaten gram stands for. */
  const ratio = pos(ai.pantry_g) && pos(ai.grams) ? ai.pantry_g / ai.grams : 1;
  const dry = isServing || ratio < .15 || ratio > 2 ? 1 : ratio;
  const out = { unit: said.unit, qty: said.qty, g: said.g, units: said.units.map(x => x.u === 'serving' && food.g ? { u: x.u, g: food.g / dry } : x) };
  KEYS.forEach(k => { const v = food[k] * said.grams * dry / 100; out[k] = k === 'kcal' || k === 'sodium' ? Math.round(v) : round1(v); });
  return out;
}

/* Pantry foods for a typed search: every word starts a word of the name. */
function search(q, foods){
  const words = key(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  return foods.filter(x => { const have = key(x.name).split(' '); return words.every(w => have.some(n => n.startsWith(w))); });
}

/* One default helping, for lists: a label serving, or 100 g. */
function helping(food){
  const g = food.g || 100, out = { name: food.name, unit: food.g ? 'serving' : 'g', qty: food.g ? 1 : 100, g: food.g || 1 };
  KEYS.forEach(k => { out[k] = k === 'kcal' || k === 'sodium' ? Math.round(food[k] * g / 100) : round1(food[k] * g / 100); });
  return out;
}

const api = { clean, context, find, portion, search, helping };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Pantry = api;
})(typeof window !== 'undefined' ? window : globalThis);
