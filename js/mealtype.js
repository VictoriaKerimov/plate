/* Which meal a food goes in when the person has not picked one (spec 4b, Meal type): the first meal before noon is
   Breakfast, then Lunch, from 5 PM Dinner, and snack foods go in Snack. Runs in the browser and in Node (tests/mealtype.test.js). */
(function(root){
const n = v => { const x = parseFloat(v); return isFinite(x) ? x : 0; };
const NOON = 12, DINNER = 17, MORNING = 4;      // hours; before 4 AM is still last night, so it is a snack
const SAME_MEAL = 45 * 60000;                   // foods logged this close together are one meal
const SMALL_KCAL = 150;                         // a food this small on its own is a snack
const LIGHT_MAX = 500;                          // a bigger plate of light foods (a large smoothie bowl) is a meal

/* What a food is, from its name. The first match wins, so the exceptions come first:
   dessert (always a snack), snack (chips, nuts), light (fruit, yogurt, a bar, a drink), meal. */
const KINDS = [
  ['meal', /\b(fish (and|&|n) chips|popcorn (chicken|shrimp)|(pot|shepherd'?s|cottage|pizza) pies?|(crab|fish|potato) cakes?|english muffins?|muffins?, english|cracker barrel|(carrots?|peas and carrots),.*cooked|egg rolls?|mcmuffin|(grape|cherry|roma|sliced) tomato(es)?|banana peppers?|vinaigrette|dressing|cream cheese|slaw|((roasted|braised|glazed|sauteed|steamed).*(carrots?|cabbage|cauliflower)))\b/i],
  ['dessert', /\b(ice cream|frozen yogurt|froyo|(rice|bread) pudding|rice krispies? treats?|swedish fish|(candy|chocolate) bars?|cookies?|brownies?|cupcakes?|gingerbread|banana split|(caramel|fudge|chocolate) sauce)\b/i],
  ['snack', /\b(jerky|goldfish|rice cakes?|popcorn|(potato|tortilla|corn|pita|veggie|bagel|banana|plantain|kale) chips|crackers?|cheez[- ]its?|(string|stick) cheese|cheese sticks?|(snack|party) mix)\b/i],
  ['light', /\b(fruit (salad|cup|bowl)|(chocolate|almond|coconut|cashew) milk|banana bread|hot (chocolate|cocoa)|(granola|protein|cereal|breakfast|energy|clif|kind|nut) bars?|protein shakes?|(chocolate chip|blueberry|banana( nut)?) muffins?)\b/i],
  ['meal', /\b(sandwich(es)?|subs?|hoagie|burgers?|cheeseburgers?|hot dogs?|wraps?|pizzas?|calzone|pastas?|spaghetti|penne|macaroni|mac|lasagna|noodles?|ramen|pho|salads?|soups?|chili|stews?|curry|burritos?|tacos?|quesadillas?|enchiladas?|nachos|omelet(te)?s?|frittata|pancakes?|waffles?|toast|bread|bagels?|oatmeal|porridge|grits|cereals?|chicken|beef|steaks?|pork|ham|turkey|lamb|meatballs?|meatloaf|fish|salmon|tuna|cod|tilapia|shrimp|crab|tofu|tempeh|rice|quinoa|couscous|casserole|potato(es)?|fries|tots|stir[- ]fry|sushi|dumplings?|bacon|sausages?|gyros?|falafel|bowls?|sauce|tortillas?|biscuits?|breakfast|dinner)\b/i],
  ['dessert', /\b(blondies?|cakes?|cheesecakes?|shortcakes?|pies?|cobbler|(apple|fruit|berry|peach) crisp|pudding|gelato|sorbet|sherbet|sundaes?|milkshakes?|popsicles?|cand(y|ies)|chocolates?|truffles?|fudge|caramels?|toffee|marshmallows?|gumm(y|ies)|jell[- ]?o|desserts?|tiramisu|eclairs?|macarons?|oreos?|m&ms?|skittles|snickers|twix|kit ?kat|reese'?s|sour patch( kids)?|starburst|haribo|twizzlers|hershey'?s)\b/i],
  ['snack', /\b(chips|crisps|pretzels?|trail mix|nuts?|almonds?|cashews?|peanuts?|pistachios?|walnuts?|pecans?|(sunflower|pumpkin) seeds|seaweed|doritos|cheetos|takis|fritos|pringles|lays|sun ?chips|fruit snacks?|fruit leather|snacks?)\b/i],
  ['light', /\b(apples?|bananas?|oranges?|clementines?|mandarins?|tangerines?|grapes?|(straw|blue|rasp|black)?berr(y|ies)|melons?|watermelon|cantaloupe|honeydew|pineapples?|mango(es)?|peach(es)?|pears?|plums?|kiwis?|cherries|grapefruits?|raisins|dates|applesauce|fruits?|yogh?urts?|parfaits?|granola|cottage cheese|muffins?|do(ugh)?nuts?|scones?|croissants?|danish|pastr(y|ies)|cinnamon rolls?|smoothies?|shakes?|juice|lemonade|soda|cola|coke|pepsi|sprite|coffee|latte|cappuccino|mocha|espresso|cold brew|teas?|chai|matcha|milk|energy drink|celsius|red bull|monster|gatorade|kombucha|hummus|edamame|(baby )?carrots?|celery)\b/i]
];
/* For names that say nothing: the food database's category, then what the AI called it. */
const CATS = { sweets: 'dessert', snacks: 'snack', 'nuts and seeds': 'snack', fruit: 'light', drinks: 'light' };
const AI_KINDS = new Set(['meal', 'snack', 'dessert', 'light']);
function foodKind(e){
  const hit = KINDS.find(([, words]) => words.test(String((e && e.name) || '')));
  if (hit) return hit[0];
  return (e && CATS[e.cat]) || (e && AI_KINDS.has(e.kind) ? e.kind : 'meal');
}

/* The kind of everything eaten together: one real food makes it a meal. */
function groupKind(foods){
  const parts = [];
  foods.forEach(e => {
    const ings = Array.isArray(e.ing) ? e.ing : [];
    /* a food named after its ingredients, like a yogurt bowl, is judged by them */
    if (ings.length > 1 && e.autoName) ings.forEach(g => parts.push(g)); else parts.push(e);
  });
  if (!parts.length) return 'meal';
  const total = parts.reduce((a, e) => a + n(e.kcal), 0), kcal = { dessert: 0, snack: 0, light: 0, meal: 0 }, seen = new Set();
  parts.forEach(e => { const k = foodKind(e); seen.add(k); kcal[k] += n(e.kcal); });
  if (seen.has('meal')){
    /* one small food (an egg, a slice of cheese); dining hall plates are logged a food at a time, so not those */
    const small = parts.length === 1 && total > 0 && total <= SMALL_KCAL && !(foods[0].hall && foods[0].hall !== 'none');
    return small ? 'light' : 'meal';
  }
  if (seen.size === 1 && !seen.has('light')) return [...seen][0];
  const top = ['dessert', 'snack', 'light'].reduce((a, b) => kcal[b] > kcal[a] ? b : a);
  if (top !== 'light') return top;
  return total > LIGHT_MAX ? 'meal' : 'light';
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
/* When a logged food was eaten. Copies of a favorite can carry an old "at", so it only counts on the right day. */
function eatenAt(e, day){
  const at = n(e.at), id = n(e.id);
  if (at && (!day || sameDay(new Date(at), day))) return at;
  return id > 1e12 ? id : 0;
}
/* A morning coffee or an apple does not use up breakfast. */
const isMeal = e => String(e.meal || '').toLowerCase() !== 'snack' && !(foodKind(e) === 'light' && n(e.kcal) < 100);

/* foods: what is being logged together ([] = unknown, treated as a meal). when: Date. entries: that day's logged foods. */
function suggestMeal(foods, when, entries){
  const hour = when.getHours(), t = when.getTime();
  if (hour < MORNING) return 'Snack';
  const kind = groupKind(foods || []);
  if (kind === 'dessert') return 'Snack';
  const before = (entries || []).filter(e => { const at = eatenAt(e, when); return at && at <= t && isMeal(e); })
    .sort((a, b) => eatenAt(a, when) - eatenAt(b, when));
  const last = before[before.length - 1];
  const near = last && t - eatenAt(last, when) <= SAME_MEAL ? last.meal : '';
  if (kind !== 'meal'){
    if (near) return near;                       // chips or fruit alongside a meal are part of it
    return kind === 'light' && hour < NOON && !before.length ? 'Breakfast' : 'Snack';
  }
  if (hour >= DINNER) return 'Dinner';
  if (near === 'Breakfast' || (hour < NOON && !before.length)) return 'Breakfast';
  return 'Lunch';
}

/* Before Dec 23, 2026 the clock alone chose the meal. */
function oldMeal(d){ const m = d.getHours() * 60 + d.getMinutes(); return m < 630 ? 'Breakfast' : m < 900 ? 'Lunch' : m < 1260 ? 'Dinner' : 'Snack'; }
/* Sorts foods logged under the old rule again. A meal that differs from the old rule was picked by the person and
   stays, and so does a planned meal. Edits days in place; returns { food id: old meal } for the ones that moved. */
function resortDays(days){
  const was = {};
  Object.entries(days || {}).forEach(([k, d]) => {
    const [y, m, dd] = k.split('-').map(Number), day = new Date(y, m - 1, dd);
    const list = ((d && d.entries) || []).filter(e => { const at = eatenAt(e, day); return at && sameDay(new Date(at), day); })
      .sort((a, b) => eatenAt(a, day) - eatenAt(b, day));
    const groups = [];
    list.forEach(e => {
      const g = groups[groups.length - 1];       // foods of one logged meal share a time (or have ids 1 ms apart)
      if (g && eatenAt(e, day) - eatenAt(g[g.length - 1], day) < 100) g.push(e); else groups.push([e]);
    });
    const done = [];
    groups.forEach(g => {
      const when = new Date(eatenAt(g[0], day));
      if (g.every(e => !e.yum && e.meal === oldMeal(when))){
        const meal = suggestMeal(g, when, done);
        g.forEach(e => { if (e.meal !== meal){ was[e.id] = e.meal; e.meal = meal; } });
      }
      done.push(...g);
    });
  });
  return was;
}

const api = { foodKind, groupKind, suggestMeal, resortDays };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
