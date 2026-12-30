/* A food written as its name, a colon and what is in it ("coffee: oat milk, sugar") is logged as one food made of those
   ingredients (spec 8, "Name: ingredients"), and so is a recipe pasted or photographed without a colon. Finds the names in
   the text, joins the AI's items under them and drops foods the AI counted twice.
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

/* ---------- Which AI items belong to which dish ---------- */
const AMOUNT = /(?:\d|[¼½¾⅓⅔⅛])\s*[a-z%]/i;
const NUTRIENT = /^\W*(calories|protein|(total |saturated |trans )?fat|(total )?carb\w*|fiber|fibre|(added )?sugars?|cholesterol|sodium)\b\W*[\d.,]*\s*(k?cal|m?g)?\W*$/i;
const ASIDE = /\b(plus|also|and then|on the side|with a side)\b/i;       // "coffee: milk, sugar, plus a banana"
const words = s => norm(s).replace(/[^a-z0-9%]+/g, ' ').trim().split(' ').filter(Boolean).map(w => w.length > 3 ? w.replace(/oes$/, 'o').replace(/ies$/, 'y').replace(/([^s])s$/, '$1') : w);
const headOf = it => words(String((it && it.name) || '').split(/[,(]/)[0]);
const keyOf = it => headOf(it).join(' ');
/* "3 eggs, 2 tbsp brown sugar" -> its separate entries; nutrition label lines are not ingredients */
const entriesOf = text => String(text || '').split(/[,;\n()]|\.\s|\band\b|&/i).map(x => x.trim()).filter(x => /[a-z]/i.test(x) && !NUTRIENT.test(x));
const amountsIn = text => entriesOf(text).filter(x => AMOUNT.test(x)).length;
const RECIPE = 3;      // this many ingredients with amounts make a text a recipe

/* How well an item fits a list of entries: 2 = all its words in one entry, 1 = only its main word ("oil"), 0 = not there. */
function fit(it, entries){
  const head = headOf(it), last = head[head.length - 1];
  if (!last) return 0;
  const lists = entries.map(words);
  return lists.some(l => head.every(w => l.includes(w))) ? 2 : lists.some(l => l.includes(last)) ? 1 : 0;
}

/* ---------- "2 eggs with cheddar" ---------- */
const JOIN = /\s(?:with|w\/)\s+/i;
const SIDE_DRINK = /\b(glass|bottle|mug) of\b|\b(coke|cola|soda|sprite|juice|lemonade|coffee|latte|tea|water|beer|wine|smoothie)\s*$/i;
const COUNT = /^(?:about |around |~)?(?:(?:\d+(?:[.,/]\d+)?|[¼½¾⅓⅔⅛])[\s-]*)+(?:(?:cups?|tbsps?|tablespoons?|tsps?|teaspoons?|oz|ounces?|g|grams?|ml|lbs?|slices?|pieces?|servings?|scoops?|handfuls?)\b\.?\s*)?(?:of )?/i;
const CALORIES = /\b(k?cals?|calories?)\b/i;
/* "and a banana" is the next food, "and a splash of milk" is not */
const NEXT = /^an? (?!splash|bit|little|pinch|drizzle|handful|dash|spoon|dollop|touch|tbsp|tablespoon|tsp|teaspoon|slice|scoop)/i;
const uncount = s => s.trim().replace(COUNT, '').replace(ARTICLE, '').trim();

/* Every "food with something" line: { name, called, head, body, all, rest }. head and body are the entries that surely belong together.
   When the foods are written one per line, the whole line is one food. In a single line of text, a comma or "and" before a
   new amount starts the next food ("chicken with 1 cup rice, 1 banana"). */
function withLines(text){
  const lines = hideTimes(text).split('\n').filter(x => x.trim()), found = [];
  lines.forEach((line, i) => {
    if (line.includes(':')) return;
    const aside = line.search(ASIDE), whole = aside >= 0 ? line.slice(0, aside) : line;
    const at = whole.search(JOIN);
    if (at < 0) return;
    /* only the food right before "with": "toast, 2 eggs with cheese" leaves the toast alone */
    const before = whole.slice(0, at).split(/[,;]|\.\s|\band\b|&/i).pop().trim().replace(LEAD_IN, '').replace(/ (served|topped|mixed|cooked|made|filled)$/i, '');
    const head = cleanName(uncount(before).replace(/^(extra large|large|medium|small) /i, ''));
    const all = whole.slice(at).replace(JOIN, '').split(/[,;()]|\.\s|\band\b|&|\swith\s/i).map(x => x.trim()).filter(x => /[a-z]/i.test(x) && !NUTRIENT.test(x) && !CALORIES.test(x));
    const next = all.findIndex((x, k) => k > 0 && (NEXT.test(x) || lines.length === 1 && /^(\d|[¼½¾⅓⅔⅛])/.test(x)));
    const body = (next < 0 ? all : all.slice(0, next)).filter(x => !SIDE_DRINK.test(x));
    if (!head || !body.length) return;
    const parts = body.map(uncount).filter(Boolean), last = parts.pop();
    const full = `${head} with ${parts.length ? parts.join(', ') + ' and ' : ''}${last}`;
    found.push({ name: full.length <= 60 ? full : head, called: [head, before, uncount(before), full, line].map(norm), head: [before], body,
      all: [before, ...all.filter(x => !SIDE_DRINK.test(x))], rest: entriesOf([...lines.slice(0, i), ...lines.slice(i + 1), line.slice(0, at - before.length), line.slice(whole.length)].join('\n')).concat(next < 0 ? [] : all.slice(next)) });
  });
  return found;
}
/* Gives the foods of each such line the same dish. Returns the items it settled. */
function joinWith(list, text){
  const done = new Set();
  withLines(text).forEach(w => {
    const free = list.filter(it => !done.has(it) && (!it.dish || w.called.includes(norm(it.dish))));
    const marked = free.filter(it => it.dish && fit(it, w.rest.filter(x => !w.all.includes(x))) <= fit(it, w.all));
    const mine = new Set(marked);
    const sure = [...w.head, ...w.body];
    free.forEach(it => { if (fit(it, sure) > fit(it, w.rest)) mine.add(it); });
    /* the same food on two lines ("eggs with cheese", "toast with cheese"): one for each */
    sure.forEach(x => {
      if ([...mine].some(it => fit(it, [x]))) return;
      const it = free.find(y => !mine.has(y) && fit(y, [x]) && fit(y, [x]) === fit(y, w.rest));
      if (it) mine.add(it);
    });
    const base = [...mine].some(it => fit(it, w.head)), more = [...mine].some(it => fit(it, w.body));
    if (mine.size < 2 || !base && !marked.length || !more) return;
    mine.forEach(it => { it.dish = w.name; done.add(it); });
  });
  return done;
}

/* Where a dish is written: { body, rest, recipe }, or null when the text doesn't write it as a dish.
   With a colon the ingredients are the rest of that line, or the lines under it when the colon ends the line.
   Without one ("Homemade crepes", then the ingredients) it takes a real recipe: three or more ingredients with amounts. */
function writtenAs(name, text){
  const src = hideTimes(text), low = src.toLowerCase().replace(/[^\S\n]/g, ' ');
  const pattern = norm(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, ' +'), spot = low.search(new RegExp(pattern + ' *:'));
  let from, to;
  if (spot >= 0){
    from = src.indexOf(':', spot) + 1;
    const first = src.slice(from).match(/^[^\n]*/)[0];
    if (/^\s*\([^)]*\)/.test(first)) to = from + first.indexOf(')') + 1;
    else if (first.trim()){
      to = from + first.length;
      while (/,\s*$/.test(src.slice(from, to)) && to < src.length){ const end = src.indexOf('\n', to + 1); to = end < 0 ? src.length : end; }
    } else {
      const start = from + src.slice(from).search(/\S|$/), gap = src.slice(start).search(/\n\s*\n/);
      to = gap < 0 ? src.length : start + gap;
    }
  } else {
    const hit = low.match(new RegExp(pattern));
    if (!hit) return null;
    from = hit.index + hit[0].length; to = src.length;
    /* "eggs, 1 cup milk, ..." is a list of foods, not a recipe called Eggs, and so is "2 eggs with cheddar" with more
       foods on the lines under it: a recipe's name stands on its own, without an amount or another food before it */
    const lead = src.slice(src.lastIndexOf('\n', hit.index) + 1, hit.index);
    if (/^[^\S\n]*\n/.test(src.slice(from)) && (/,|\b(with|and)\b/i.test(lead) || /(\d|[¼½¾⅓⅔⅛])/.test(lead) && !/\b(servings?|batch(es)?|portions?|recipes?) /i.test(lead))) return null;
    if (!/^[^\S\n]*(\n|\(|made\b|from\b|using\b|recipe\b)/i.test(src.slice(from)) || amountsIn(src.slice(from)) < RECIPE) return null;
  }
  const aside = src.slice(from, to).search(ASIDE);
  if (aside >= 0) to = from + aside;
  const body = src.slice(from, to);
  return { colon: spot >= 0, body: entriesOf(body), rest: entriesOf(src.slice(0, from) + '\n' + src.slice(to)), raw: src.slice(from, to), recipe: amountsIn(body) >= RECIPE };
}
/* Does an item the AI left out of the dish belong to it? Only when it is in the ingredients and not named elsewhere as well.
   In a recipe, a mention without an amount ("whisk in the brown sugar") is an instruction, not another food. */
function inside(it, place){
  const other = place.recipe ? place.rest.filter(x => AMOUNT.test(x)) : place.rest;
  return fit(it, place.body) > fit(it, other);
}

/* The AI's items with each one's dish settled ('' = a food of its own) and foods counted twice left out.
   A name the AI marked only counts when the person really wrote it as a dish, or when it was read from a photo. */
function settle(items, text, photo){
  let list = (items || []).filter(it => it && typeof it === 'object').map(it => ({ ...it }));
  const whole = wholeName(text), places = new Map();
  const add = name => { const k = norm(name); if (!places.has(k)) places.set(k, { name, place: writtenAs(name, text) }); return places.get(k); };
  const joined = joinWith(list, text);
  list.forEach(it => {
    if (joined.has(it)) return;
    const name = cleanName(String(it.dish || '').replace(/:\s*$/, ''));
    const found = name ? add(name) : null;
    it.dish = found && (found.place || photo) ? found.name : '';
    /* a food from another line that the AI put in this dish ("coffee ice cream" in the coffee) */
    if (it.dish && found.place && found.place.colon && fit(it, found.place.rest) === 2 && fit(it, found.place.body) < 2 && !isWhole(it, found.name, found.place)) it.dish = '';
  });
  /* the text is one dish: everything in it belongs together, unless it is named outside the ingredients */
  if (whole){
    const place = add(whole).place, name = places.get(norm(whole)).name;
    list.forEach(it => { if (!it.dish && !(place && fit(it, place.rest) > fit(it, place.body) && !isWhole(it, name, place))) it.dish = name; });
  }
  /* an ingredient the AI forgot to mark */
  places.forEach(({ name, place }) => {
    if (!place || !list.some(it => it.dish === name)) return;
    const marked = list.filter(it => it.dish === name);
    list.forEach(it => {
      if (it.dish || isWhole(it, name, place) || !inside(it, place)) return;
      /* without a colon the end of the recipe isn't certain, so it has to sit in a paragraph with a marked ingredient */
      if (!place.colon && !place.raw.split(/\n\s*\n/).map(entriesOf).some(p => fit(it, p) && marked.some(m => fit(m, p)))) return;
      it.dish = name;
    });
    list.forEach(it => { if (!it.dish && isWhole(it, name, place)) it.dish = name; });
  });
  list = dropRepeats(list, places);
  list = dropWholes(list, places);
  /* one food for the whole recipe and, beside it, one or two of its own ingredients: they are already in it */
  [...list].forEach(it => {
    if (it.dish && list.some(x => x !== it && x.dish === it.dish)) return;
    const name = cleanName(String(it.name || '').split(/[,(]/)[0]), place = name && writtenAs(name, text);
    if (!place || !place.recipe || !isWhole(it, name, place)) return;
    const extra = list.filter(x => x !== it && !x.dish && inside(x, place));
    /* the whole recipe has more calories than a few of its ingredients; otherwise these are foods of their own */
    if (list.some(x => x.dish && x.dish !== it.dish)) return;     // a list with a coffee in it is not one recipe
    if (!(n(it.calories) > extra.reduce((a, x) => a + n(x.calories), 0))) return;
    if (extra.length <= place.body.filter(x => AMOUNT.test(x)).length / 2) list = list.filter(x => !extra.includes(x));
  });
  return list;
}
/* An item that is the dish itself ("Crepes" for "Homemade crepes"), not one of its ingredients. */
function isWhole(it, name, place){
  const head = headOf(it), dish = words(name);
  return head.length > 0 && head[head.length - 1] === dish[dish.length - 1] && head.every(w => dish.includes(w)) && !(place && fit(it, place.body) === 2);
}
/* The same ingredient twice in one dish, when it was written only once. */
function dropRepeats(list, places){
  return list.filter((it, i) => {
    if (!it.dish) return true;
    const place = (places.get(norm(it.dish)) || {}).place, head = headOf(it);
    /* without the text to check (a photo), only an identical name is a repeat: "Milk, 2%" and "Milk, fat free" are two */
    const same = x => place ? keyOf(x) === keyOf(it) : norm(x.name) === norm(it.name);
    const before = list.slice(0, i).filter(x => x.dish === it.dish && same(x)).length;
    if (!before) return true;
    const written = place ? place.body.filter(x => { const w = words(x); return head.every(h => w.includes(h)); }).length : 1;
    return before < Math.max(1, written);
  });
}
/* The whole recipe as an item next to its own ingredients. Something the person didn't list, like the coffee in
   "coffee: milk, sugar", is a real ingredient, so it only goes when its calories show it is the same food again. */
function dropWholes(list, places){
  places.forEach(({ name, place }) => {
    const mine = list.filter(it => it.dish === name), top = mine.find(it => isWhole(it, name, place)), parts = mine.filter(it => it !== top);
    if (!top || !parts.length || !place || !place.recipe) return;
    const listed = place.body.filter(x => AMOUNT.test(x)).length, sum = parts.reduce((a, x) => a + n(x.calories), 0), kcal = n(top.calories);
    if (parts.length <= listed / 2 && kcal > sum){ list = list.filter(it => !parts.includes(it)); return; }
    if (parts.length < 2 || !(sum > 0) || kcal < sum * .8 || kcal > sum * 1.25) return;
    /* the calories typed for the whole recipe move to its ingredients */
    const said = n(top.said_calories);
    if (said > 0 && !parts.some(x => n(x.said_calories) > 0)) parts.forEach(x => { x.said_calories = said * n(x.calories) / sum; });
    list = list.filter(it => it !== top);
  });
  return list;
}

/* parts: [{ name, qty, unit, src, kcal, ... }] -> the ingredient list and its totals. */
function combine(parts){
  const total = {};
  KEYS.forEach(k => { const v = parts.reduce((a, x) => a + n(x[k]), 0); total[k] = k === 'kcal' ? Math.round(v) : Math.round(v * 10) / 10; });
  return { ...total, ing: parts };
}

const api = { cleanName, wholeName, settle, combine };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Dish = api;
})(typeof window !== 'undefined' ? window : globalThis);
