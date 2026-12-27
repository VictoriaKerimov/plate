/* Food rating (spec 8e): every food gets a 1 to 100 rating from its own nutrition, locally, with no AI call.
   Also the day's score (calorie-weighted) and the tips (what lowers the score, what is going well), used by Home,
   Data, the Calendar and the Logged summary. Runs in the browser and in Node (tests/rating.test.js). */
(function(root){
const n = v => { const x = parseFloat(v); return isFinite(x) ? x : 0; };
const known = v => v !== undefined && v !== null && v !== '' && isFinite(parseFloat(v));
/* Database categories that get the whole-food bonus; their own sugar (fruit, vegetables) is not counted against them. */
const WHOLE = new Set(['fruit', 'vegetables', 'beans and legumes', 'nuts and seeds', 'eggs', 'fish and seafood', 'poultry']);
const NATURAL_SUGAR = new Set(['fruit', 'vegetables', 'beans and legumes']);

/* Fruit and vegetables that did not come from the USDA database (a dining hall, a favorite, the pantry) are known by name.
   Anything that says it is sweetened, a drink or a dessert is not plain fruit. */
const FRUIT = /\b(apples?|bananas?|oranges?|clementines?|mandarins?|tangerines?|grapes|(straw|blue|rasp|black)?berr(y|ies)|melons?|watermelon|cantaloupe|honeydew|pineapples?|mango(es)?|peach(es)?|pears?|plums?|kiwis?|cherries|grapefruits?|fruit (salad|cup)|carrots?|tomato(es)?|(bell |sweet )?peppers?)\b/i;
const NOT_PLAIN = /\b(juice|pie|crisp|cobbler|cake|bread|muffin|smoothie|shake|yogh?urt|parfait|ice cream|sorbet|candy|candied|gumm(y|ies)|syrup|dried|chips?|jam|jelly|sauce|ketchup|soup|sweetened|glazed|chocolate|split|pudding|bars?|cereal|oatmeal|oats|granola|drink|soda|sparkling|tart|cookies?|pancakes?|waffles?|toast|sandwich|salsa|dressing|cheese|chicken|pork|beef|pizza|pasta|and|with|flavou?red)\b|&|,.*,/i;
const plainFruit = e => { const name = String((e && e.name) || ''); return FRUIT.test(name) && !NOT_PLAIN.test(name); };

/* The parts of a food's rating, worked out per 100 kcal so the portion size does not change it. null = not rated. */
function ratingParts(e){
  const kcal = n(e && e.kcal);
  if (kcal <= 5) return null;
  const per = 100 / kcal, cat = e.src === 'usda' ? String(e.cat || '') : plainFruit(e) ? 'fruit' : '';
  const parts = { protein: 0, fiber: 0, sugar: 0, sodium: 0, whole: 0 };
  if (known(e.p)) parts.protein = Math.min(20, 2 * n(e.p) * per);
  if (known(e.fiber)) parts.fiber = Math.min(15, 3 * n(e.fiber) * per);
  if (known(e.sugar) && !NATURAL_SUGAR.has(cat)) parts.sugar = Math.min(35, 2.5 * Math.max(0, n(e.sugar) * per - 5));
  if (known(e.sodium)) parts.sodium = Math.min(15, Math.max(0, (n(e.sodium) * per - 150) / 25));
  if (WHOLE.has(cat)) parts.whole = 10;
  parts.score = Math.max(1, Math.min(100, Math.round(60 + parts.protein + parts.fiber - parts.sugar - parts.sodium + parts.whole)));
  return parts;
}
const localRating = e => { const r = ratingParts(e); return r ? r.score : 0; };
/* The rating used everywhere: the AI's own rating from Describe or Scan when it gave one (and the numbers were not
   edited by hand), otherwise the local one. Worked out when read, so old foods are rated too. 0 = not rated. */
function foodRating(e){
  if (!e || n(e.kcal) <= 5) return 0;
  if (n(e.health) > 0 && !e.own) return Math.max(1, Math.min(100, Math.round(n(e.health))));
  return localRating(e);
}
const weightOf = e => Math.max(n(e.kcal), 25);
/* The day's score: calorie-weighted average of the ratings (at least 25 kcal of weight per food). 0 = no score yet. */
function dayScore(day){
  let hs = 0, hw = 0;
  ((day && day.entries) || []).forEach(e => { const r = foodRating(e); if (r > 0){ hs += r * weightOf(e); hw += weightOf(e); } });
  return hw ? Math.max(1, Math.min(100, Math.round(hs / hw))) : 0;
}
const scoreWord = s => s >= 85 ? 'Great' : s >= 65 ? 'Good' : s >= 35 ? 'Okay' : 'Low';

/* ---- Tips ---- */
const DRINK = /\b(soda|cola|coke|pepsi|sprite|lemonade|tea|energy drink|juice|slushie|frappuccino|milkshake|celsius|red bull|monster|gatorade|drink|latte|smoothie)\b/i;
const NAMED = [
  { k: /\b(soda|cola|coke|pepsi|sprite|lemonade|sweet tea|energy drink|juice|slushie|frappuccino|milkshake)\b/i, why: 'a sugary drink', fix: () => 'Water or sparkling water would help' },
  { k: /\b(fried|fries|tenders?|nuggets?|chips|tots|onion rings|wings|corn dog|mozzarella sticks)\b/i, why: 'fried', fix: c => c.plain ? 'Something plain and baked would help' : 'A grilled or baked version would help' },
  { k: /\b(cookies?|cake|cupcake|brownie|candy|ice cream|donut|doughnut|chocolate|pastry|pie|muffin|cinnamon roll|dessert|sundae|fudge)\b/i, why: 'a sweet', fix: () => 'A piece of fruit would help' },
  { k: /\b(bacon|sausage|hot dog|pepperoni|salami|ham|bologna|jerky)\b/i, why: 'processed meat', fix: c => c.vegan ? 'Beans or tofu would help' : c.noEgg ? 'Grilled chicken would help' : 'Eggs or grilled chicken would help' },
  { k: /\b(pizza|white bread|bagel|pasta|mac and cheese|ramen|croissant|pancakes?|waffles?|noodles)\b/i, why: 'refined grains', fix: c => c.noGluten ? 'Brown rice would help' : c.plain ? 'Plain brown rice would help' : 'A whole grain version would help' }
];
function context(){
  const p = root.profile || {}, f = p.food || {}, al = (f.allergies || []).map(a => String(a).toLowerCase());
  const diet = f.diet || 'balanced';
  return { plain: n(f.simplicity) > 0 && n(f.simplicity) <= 2, diet, vegan: diet === 'vegan', noEgg: diet === 'vegan' || al.includes('eggs'),
    noDairy: diet === 'vegan' || al.includes('dairy') || al.includes('milk'), noSoy: al.includes('soy'), noGluten: al.includes('gluten') };
}
function proteinFix(c){
  const opts = [];
  if (!c.noEgg) opts.push('eggs');
  if (c.diet === 'balanced' || c.diet === 'halal' || c.diet === 'kosher') opts.push('chicken');
  if (c.diet === 'pescatarian') opts.push('fish');
  if (!c.noDairy) opts.push('yogurt');
  if (!c.noSoy) opts.push('tofu');
  if (opts.length < 2) opts.push('beans');
  const list = opts.slice(0, 4), words = list.length > 1 ? `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}` : list[0];
  return words.charAt(0).toUpperCase() + words.slice(1) + ' would help';
}
const fibreFix = c => c.noGluten ? 'Beans or fruit would help' : 'Oats, beans or fruit would help';
/* The biggest thing that cost a food points, with one gentle fix. */
function reasonFor(e, c){
  const r = ratingParts(e) || { protein: 0, fiber: 0, sugar: 0, sodium: 0 };
  const name = String(e.name || '');
  if (r.sugar >= 5 && r.sugar >= r.sodium) return { why: 'high in sugar', fix: DRINK.test(name) || /\b(can|bottle|ml|fl oz)\b/i.test(String((e.base && e.base.unit) || '')) ? 'Water or sparkling water would help' : 'A piece of fruit would help' };
  if (r.sodium >= 5) return { why: 'high in sodium', fix: 'Pairing it with plain rice or a vegetable would help' };
  const named = NAMED.find(q => q.k.test(name));
  if (named) return { why: named.why, fix: named.fix(c) };
  if (r.protein < 6 && !c.vegan) return { why: 'low in protein', fix: proteinFix(c) };
  return { why: 'low in fibre', fix: fibreFix(c) };
}
/* Up to 3 foods lowering today's score most. A food costs points for keeping the day below "Good" (65):
   weight share x (65 - rating), added up by name; only those costing a point or more. */
function scoreLowerers(day){
  const rated = ((day && day.entries) || []).filter(e => foodRating(e) > 0);
  if (!rated.length) return [];
  const W = rated.reduce((a, e) => a + weightOf(e), 0), c = context(), byName = {};
  rated.forEach(e => {
    const name = String(e.name || 'A food').trim(), cost = weightOf(e) / W * Math.max(0, 65 - foodRating(e));
    const x = (byName[name.toLowerCase()] ||= { name, cost: 0, worst: e });
    x.cost += cost;
    if (foodRating(e) < foodRating(x.worst)) x.worst = e;
  });
  return Object.values(byName).filter(x => x.cost >= 1).sort((a, b) => b.cost - a.cost).slice(0, 3).map(x => {
    const r = reasonFor(x.worst, c), nm = x.name.length > 28 ? x.name.slice(0, 27) + '…' : x.name;
    return { what: `${nm}: `, fix: `${r.why}. ${r.fix}`, why: r.why };
  });
}
/* Keep doing: the one or two best things today. sum = today's totals, T = macro goals (optional). */
function goodThings(day, sum, T, nogoal){
  const es = (day && day.entries) || [], out = [];
  const best = es.filter(e => foodRating(e) >= 85).sort((a, b) => foodRating(b) - foodRating(a));
  if (best[0]) out.push(`${best[0].name} is a great pick`);
  if (T && !nogoal && n(T.p) && n(sum && sum.p) >= n(T.p) * 0.6) out.push('Good protein so far today');
  const fib = T && n(T.fiber) > 0 ? n(T.fiber) : 28;
  if (out.length < 2 && sum && !nogoal && n(sum.fiber) >= fib * 0.5) out.push('Nice amount of fibre today');
  if (out.length < 2 && best[1] && best[1].name !== best[0].name) out.push(`${best[1].name} adds good nutrition`);
  return out.slice(0, 2);
}

const api = { ratingParts, localRating, foodRating, dayScore, scoreWord, scoreLowerers, goodThings };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
