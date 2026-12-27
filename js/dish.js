/* A food written as its name, a colon and what is in it ("coffee: oat milk, sugar") is logged as one food made of those
   ingredients (spec 8, "Name: ingredients"). Finds the names in the text and joins the AI's items under them.
   Runs in the browser and in Node (tests/dish.test.js). */
(function(root){
const KEYS = ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'];
const n = v => { const x = parseFloat(v); return isFinite(x) ? x : 0; };
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

/* "Lunch: eggs and toast" names a meal, not a food, so its foods stay separate. */
const NOT_A_FOOD = /^((for|my|today'?s?|yesterday'?s?|late|early|morning|afternoon|evening|night|post|pre|workout|first|second)[ -]+)*(breakfast|brunch|lunch|dinner|supper|snacks?|desserts?|meals?|foods?|drinks?|today|yesterday|morning|afternoon|evening|night|ingredients?|i (ate|had|drank)|ate|had|drank|menu|total|also|plus|note)( (today|yesterday))?$/;
const LEAD_IN = /^(and |also |then |plus |i (just )?(ate|had|drank|made) |just had |had |ate |drank |made )+/i;
const ARTICLE = /^(an?|my|some|the) /i;

/* The text before a colon as a food name, or '' when it isn't one. */
function cleanName(raw){
  const name = String(raw || '').replace(/\s+/g, ' ').trim().replace(LEAD_IN, '').replace(ARTICLE, '').trim();
  if (!name || name.length > 60 || !/[a-z]/i.test(name) || NOT_A_FOOD.test(norm(name))) return '';
  return name.charAt(0).toUpperCase() + name.slice(1);
}
/* Colons that are part of a clock time ("8:30") don't count. */
const hideTimes = text => String(text || '').replace(/(\d):(?=\d\d)/g, '$1 ');

/* The name when the whole text is clearly one "name: ingredients" food, otherwise ''. */
function wholeName(text){
  const parts = hideTimes(text).trim().split(':');
  if (parts.length !== 2 || /[\n,;.]/.test(parts[0])) return '';
  const rest = parts[1];
  /* another line after the ingredients, or words after the closing bracket, may be another food */
  if (/^[^\S\n]*\S[^\n]*\n\s*\S/.test(rest) || /^\s*\([^)]*\)[\s.]*[^\s.]/.test(rest)) return '';
  return rest.trim() ? cleanName(parts[0]) : '';
}

/* The dish each AI item belongs to ('' = a food of its own). The AI marks them with "dish"; a mark only counts when the
   person really wrote that name with a colon. When the AI marked nothing, a text that is one such food still counts. */
function dishesOf(items, text){
  const written = norm(hideTimes(text)).replace(/ :/g, ':');
  const marks = items.map(it => {
    const name = cleanName(String((it && it.dish) || '').replace(/:\s*$/, ''));
    return name && written.includes(norm(name) + ':') ? name : '';
  });
  if (marks.some(Boolean)) return marks;
  const whole = wholeName(text);
  return items.map(() => whole);
}

/* parts: [{ name, qty, unit, src, kcal, ... }] -> the ingredient list and its totals. */
function combine(parts){
  const total = {};
  KEYS.forEach(k => { const v = parts.reduce((a, x) => a + n(x[k]), 0); total[k] = k === 'kcal' ? Math.round(v) : Math.round(v * 10) / 10; });
  return { ...total, ing: parts };
}

const api = { cleanName, wholeName, dishesOf, combine };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Dish = api;
})(typeof window !== 'undefined' ? window : globalThis);
