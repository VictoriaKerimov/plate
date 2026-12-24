/* Turns an AI answer ("3 chips, about 10 g") into the amount shown and logged for a database food (spec 8c).
   The count the person gave is kept as it is; only the weight of one unit is worked out. */
(function(root){
const WEIGHT_G = { g: 1, oz: 28.35, lb: 453.6, kg: 1000 };
const CUPS = { cup: 1, tbsp: 1 / 16, tsp: 1 / 48, 'fl oz': 1 / 8, ml: 1 / 236.6, l: 1000 / 236.6 };   // one unit, in cups
const ALIAS = { teaspoon: 'tsp', tablespoon: 'tbsp', tbs: 'tbsp', tbl: 'tbsp', ounce: 'oz', gram: 'g', gm: 'g', pound: 'lb', kilogram: 'kg',
  'fluid ounce': 'fl oz', 'fl. oz': 'fl oz', milliliter: 'ml', millilitre: 'ml', liter: 'l', litre: 'l' };
const pos = v => { const n = +v; return n > 0 && isFinite(n) ? n : 0; };

/* "Tablespoons" -> "tbsp", "chips" -> "chip" */
function unitName(unit){
  const u = String(unit || '').trim().toLowerCase().replace(/\.$/, '');
  const one = /(ch|sh|x|ss)es$/.test(u) ? u.slice(0, -2) : /(rr|tt|nd)ies$/.test(u) ? u.slice(0, -3) + 'y' : /[^s]s$/.test(u) ? u.slice(0, -1) : u;
  return ALIAS[one] || one || 'serving';
}
const isWeight = unit => unit in WEIGHT_G;

/* What one spoon, cup or weight unit weighs for a food with these units ({ u, g }); 0 when it can't be known.
   Spoons and cups follow from each other: a food listed only by the tablespoon still has a teaspoon. */
function unitGrams(units, unit){
  if (isWeight(unit)) return WEIGHT_G[unit];
  const exact = units.find(x => x.u === unit);
  if (exact) return exact.g;
  if (!(unit in CUPS)) return 0;
  const near = units.filter(x => x.u in CUPS).sort((a, b) => Math.abs(Math.log(CUPS[a.u] / CUPS[unit])) - Math.abs(Math.log(CUPS[b.u] / CUPS[unit])))[0];
  return near ? near.g * CUPS[unit] / CUPS[near.u] : 0;
}

/* ai: { unit, qty, unit_g, grams }; units: the database food's units. Returns { unit, qty, g, grams, units }. */
function portionOf(ai, units){
  const qty = pos(ai.qty) || 1, unit = unitName(ai.unit), fixed = isWeight(unit) || unit in CUPS;
  const fromAi = pos(ai.grams) / qty || pos(ai.unit_g), fromDb = unitGrams(units, unit);
  /* spoons, cups and ounces have a known weight; how big a chip or a breast is, the AI knows from the description */
  let name = unit, g = fixed ? fromDb || fromAi : fromAi || fromDb;
  if (!g){ const near = units.find(x => x.u.endsWith(' ' + unit)) || units[0]; name = near.u; g = near.g; }
  return { unit: name, qty: +qty.toFixed(3), g, grams: g * qty, units: [{ u: name, g }, ...units.filter(x => x.u !== name)] };
}

const api = { unitName, isWeight, unitGrams, portionOf };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Portion = api;
})(typeof window !== 'undefined' ? window : globalThis);
