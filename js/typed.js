/* Calories the person typed with a food ("1 tbsp jam (25 cal)") win over the menu, the pantry, the food database and the
   AI's estimate (spec 8, "Typed calories"). The AI says which food each number belongs to ("said_calories", for the whole
   portion); a number only counts when it can be found in the text, so the AI can never pass off its own guess as typed.
   Runs in the browser and in Node (tests/typed.test.js). */
(function(root){
const NUTRIENTS = ['p', 'c', 'f', 'fiber', 'sugar', 'sodium'];
const NUM = '(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)';
const AFTER = new RegExp(`(?<![\\d.,/])${NUM}[\\s-]*(?:k?cals?|kilocalories|calories|calorie)\\b`, 'gi');     // "25 cal"
const BEFORE = new RegExp(`\\b(?:k?cals?|calories)\\s*[:=]\\s*${NUM}(?![\\d/]|\\s*k?cal)`, 'gi');              // "calories: 25"
const LABEL = new RegExp(`\\bcalories\\s+${NUM}(?=[^\\S\\n]*(?:\\n|$))`, 'gi');                                    // "Calories 1,010" on a line of its own
const NOT_FOOD = /^\W*(left|remaining|goal|budget|limit|deficit|burned|burnt|under|over)\b/i;                  // "500 cal left"
const EACH = /^[\s),.]*(each|apiece)\b/i;                                                                     // "3 cookies, 50 cal each"
const PER = /^[\s)]*(per\b|\/)/i;                                                                             // "90 cal per 100 g"
const PACK = /^\d[\d,.]*[\s-]*calorie\s+[a-z]/i;                                                              // "a 100-calorie pack"
const near = (a, b) => Math.abs(a - b) < .51;
const known = v => v !== null && v !== undefined && v !== '' && isFinite(+v) && +v >= 0;
const sum = list => list.reduce((a, b) => a + b, 0);

/* Every calorie number in the text: { n, kind } where kind is 'plain', 'each' or 'per' (a rate the AI has to work out). */
function numbers(text){
  const s = String(text || ''), found = [];
  for (const m of s.matchAll(AFTER)) found.push({ m, rest: s.slice(m.index + m[0].length), pack: PACK.test(s.slice(m.index)) });
  for (const m of s.matchAll(BEFORE)) found.push({ m, rest: s.slice(m.index + m[0].length), pack: false });
  for (const m of s.matchAll(LABEL)) if (!/\d\s*$/.test(s.slice(0, m.index))) found.push({ m, rest: '', pack: false });
  return found.filter(x => !NOT_FOOD.test(x.rest)).sort((a, b) => a.m.index - b.m.index).map(x => ({
    n: parseFloat(x.m[1].replace(/,/g, '')),
    kind: EACH.test(x.rest) ? 'each' : PER.test(x.rest) || x.pack && !/^\s*(total|altogether)\b/i.test(x.rest) ? 'per' : 'plain'
  }));
}
/* The text without "(120 cal)", so a dish written "coffee (120 cal): milk, sugar" is still called Coffee. */
const strip = text => String(text || '').replace(/\s*\([^()]*\)/g, part => {
  return new RegExp(`^\\s*\\((about |around |~)?${NUM}[\\s-]*(k?cals?|kilocalories|calories|calorie)( total)?\\)$`, 'i').test(part) ? '' : part;
});

/* Splits a total over foods in proportion to their weights, in whole calories that add up to exactly the total. */
function share(total, weights){
  const all = sum(weights), parts = weights.map(w => Math.round(all > 0 ? total * w / all : total / weights.length));
  const big = parts.indexOf(Math.max(...parts));
  parts[big] += Math.round(total) - sum(parts);
  return parts;
}

/* The typed calories of each AI item, for its whole portion; null where none were typed. */
function caloriesOf(items, text){
  const typed = numbers(text), out = items.map(() => null);
  if (!typed.length || !items.length) return out;
  const qty = it => +it.qty > 0 ? +it.qty : 1, guess = i => +items[i].calories > 0 ? +items[i].calories : 0;
  const plain = typed.filter(x => x.kind === 'plain'), each = typed.filter(x => x.kind === 'each');

  /* one food and one number: nothing to work out */
  if (items.length === 1 && typed.length === 1 && typed[0].kind !== 'per') return [Math.round(typed[0].n * (typed[0].kind === 'each' ? qty(items[0]) : 1))];

  const claims = items.map((it, i) => ({ i, v: known(it.said_calories) ? +it.said_calories : null })).filter(x => x.v !== null);
  const used = new Set(), rest = [];
  const byNumber = new Map();
  claims.forEach(({ i, v }) => {
    const e = each.find(x => near(v, x.n) || near(v, x.n * qty(items[i])));
    if (e){ out[i] = Math.round(e.n * qty(items[i])); return; }
    if (plain.some(x => near(v, x.n))){ const key = plain.find(x => near(v, x.n)).n; byNumber.set(key, [...(byNumber.get(key) || []), i]); return; }
    rest.push({ i, v });
  });
  byNumber.forEach((who, n) => {
    used.add(n);
    const times = plain.filter(x => x.n === n).length;
    /* one number given to several foods is their total, not the calories of each */
    const parts = who.length > times ? share(n * times, who.map(guess)) : who.map(() => Math.round(n));
    who.forEach((i, k) => { out[i] = parts[k]; });
  });
  /* a total for several foods ("chicken and rice, 500 cal") comes back as shares that add up to it */
  const left = plain.filter(x => !used.has(x.n)), said = sum(rest.map(x => x.v));
  /* all the numbers together, or one of them: a pasted recipe can mention other calories too */
  const total = [sum(left.map(x => x.n)), ...left.map(x => x.n)].find(v => Math.abs(said - v) <= Math.max(2, v * .05));
  if (left.length && rest.length && total !== undefined){
    share(total, rest.map(x => x.v)).forEach((v, k) => { out[rest[k].i] = v; });
  } else if (typed.some(x => x.kind === 'per')) rest.forEach(({ i, v }) => { if (v > 0) out[i] = Math.round(v); });
  return out;
}

/* Puts typed calories on a food. Its other nutrients follow in proportion, so they still fit the calories. */
function apply(food, kcal){
  const was = +food.kcal;
  if (was > 0) NUTRIENTS.forEach(k => { food[k] = Math.round((+food[k] || 0) * kcal / was * 10) / 10; });
  food.kcal = kcal;
  return food;
}

const api = { numbers, strip, caloriesOf, apply };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Typed = api;
})(typeof window !== 'undefined' ? window : globalThis);
