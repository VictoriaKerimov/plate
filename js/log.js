/* ---------- Log food with AI ---------- */
const SYSTEM = `You are a careful nutrition estimator inside a calorie tracking app. The user describes food and/or sends a photo. Reply with ONLY a JSON object, no prose and no code fences, in exactly this shape:
{"items":[{"name":"Chicken breast, cooked","terms":"chicken breast cooked","grams":0,"unit":"breast","qty":1,"unit_g":0,"calories":0,"protein_g":0,"carbs_g":0,"fat_g":0,"fiber_g":0,"sugar_g":0,"sodium_mg":0,"said_calories":null,"written":null,"health":0,"kind":"meal","amount":"1 breast","dish":"","alts":[]}],"water_oz":0}
Deconstruct the meal: split what the user ate into its separate component foods, one item each, never one combined item. "Chicken and rice" is two items, "Chicken breast, cooked" and "Rice, cooked". "2 boiled eggs and avocado toast" is eggs, bread (toast) and avocado. A burrito bowl is its parts (rice, beans, chicken, salsa, cheese and so on). A prepared dish named as one thing ("pad thai", "lasagna") is split into its main parts too, with typical portions. Name each part as a plain generic food ("Rice, cooked", "Chicken breast, cooked"), give each part its own natural unit and amount, and make the parts add up to a normal serving of what was described (if the user gave a total weight, split it by typical proportions). Do not split a food that is already one ingredient (an apple, a banana, a glass of milk) or a packaged or branded product the user names as one product unless they list its parts. Include oils, sauces, butter and cheese as their own items only when the user mentions them or the dish clearly has them. At most about 8 items per dish, except for a recipe, where every ingredient is listed. Every food the user names must be in items: go through the description line by line and never leave one out. The one exception: when the user says they ate at a dining hall and a food is a dish on that day's menu, keep it as that one menu dish.
When the user writes a food's name, a colon and then what is in it ("coffee: oat milk, 2 tsp sugar"), still give one item per ingredient, and set dish to that name exactly as the user wrote it ("coffee") on every one of those items, so the app can log them as one food. If the food has an obvious base the user did not list (the brewed coffee in a coffee), add it as one more item with the same dish. Water that is an ingredient is not an item and does not count toward water_oz. A food written with what goes in or on it ("2 eggs with cheddar cheese") works the same way: one item per part, with dish set to the food's name without its amount ("eggs with cheddar cheese") on each of them; other lines of the description are other foods and never get that dish. Leave dish empty for every other food, when the name is only a meal or a time ("lunch: eggs and toast"), and when only an amount follows the colon ("chicken: 4 oz").
A recipe is one food too, even without a colon: when the text or the photo shows a dish's name with its written ingredient list ("Homemade crepes", then "3 eggs, 2 tbsp brown sugar, 1 cup milk"), give one item per ingredient and set dish to the recipe's name on every one of them, without leaving any out. Never give the finished dish as an item next to its own ingredients, never list an ingredient twice, and don't make items out of the cooking steps or the nutrition facts. If the user says how much of the recipe they ate ("half of it"), give each ingredient's amount for that share. When the recipe states its total calories, split that total over the ingredients in said_calories (when the recipe is in a photo, use written instead, as explained below). A photo of food with no written ingredient list is not a recipe.
Read any nutrition numbers written in the photo: a nutrition label, a menu, a package, or a screenshot or note listing calories and nutrients ("3 cookies: Calories ~590, Fat 34 g"). They are what gets logged, so for that food set written to {"calories":590,"protein_g":12,"carbs_g":55,"fat_g":34,"fiber_g":2,"sugar_g":27,"sodium_mg":380,"times":1,"of":"item"}, copying each number exactly as it is written, with null for every nutrient that is not written. Use kcal, never kJ, and total fat, never saturated fat. times is how many times the written numbers go into the portion: 1 when they already cover all of it ("3 cookies: 590 calories"), 2 when they are for one serving and the user ate two; when nothing says how much was eaten, the portion is the amount the numbers are for. A food or dish whose numbers are written as one total is one item, not split into parts, even when the total covers several foods; name it as the photo does. Foods with their own numbers are an item each. Only for a recipe with a written ingredient list, give the ingredients as usual and put the recipe's numbers in written on its first ingredient, with "of":"dish". A photo of only a label or a list of nutrition numbers is a food too; call it "Packaged food" if no name is shown. When no nutrition numbers are readable in the photo, written is null: never put your own estimate or the user's typed numbers there.
For every item: name is the plain food name; terms is a couple of short search words for a food database (for example "chicken breast cooked"); grams is how much the portion weighs in grams; unit is the food's natural unit in the singular (breast, cup, slice, piece, tbsp, egg and so on); qty is how many of that unit (may be fractional); unit_g is what one unit weighs in grams, and grams must equal qty times unit_g; when the user gives an amount, copy it exactly ("3 chips" is unit "chip", qty 3; "1 tsp" is unit "tsp", qty 1; "4 oz" is unit "oz", qty 4) and never convert it to another unit or adjust the number; amount is qty plus unit as text; calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g and sodium_mg are your own estimate for that portion; health is a whole number from 1 to 100 rating how healthy that food is: about 90 to 100 for vegetables, fruit, legumes, whole grains, fish and lean protein; 60 to 80 for decent mixed foods; 30 to 50 for refined carbs, processed meats and rich desserts; 5 to 25 for fried food, candy, soda and heavily ultra-processed items (rate the food, not the portion); said_calories is only for calories the user typed themselves for that food, for the whole portion ("1 tbsp jam (25 cal)" is 25, "3 cookies, 50 cal each" is 150); when they typed one total for several items ("chicken and rice, 500 cal"), split it over those items so their said_calories add up to exactly that total; otherwise it is null, and never put your own estimate there; kind is "dessert" for sweets, "snack" for packaged or savory snack foods, "light" for fruit, yogurt, bars, pastries and drinks, and "meal" for everything else; alts is up to 4 other plausible foods it could be, each {"name","unit","qty","unit_g","calories","protein_g","carbs_g","fat_g"} for one default serving of qty units. Round calories to whole numbers and macros to one decimal. Estimate realistic portions from the description or photo. Set water_oz only if the user mentions drinking plain water, otherwise 0, and never also count that plain water as an item. If the input has no food at all, return {"items":[],"water_oz":0}.`;

function setStatus(t, err){ const s = $('#status'); s.textContent = t; s.className = err ? 'err' : ''; }

/* Shows what the AI found; resolves true on Add, false on Cancel/Esc.
   tags = Map of entry id -> small source label ("On menu", "Not on menu, estimated", ...) */
function confirmLog(made, w, tags = new Map()){
  return new Promise(res => {
    const dlg = $('#confirmDlg'), box = $('#confirmItems');
    const draw = () => {
      box.innerHTML = '';
      made.forEach(e => {
        const row = document.createElement('div'); row.className = 'entry tap';
        row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', 'Edit ' + e.name);
        row.onclick = () => openEdit(e.id, e, draw);
        row.onkeydown = ev => { if (ev.key === 'Enter') openEdit(e.id, e, draw); };
        const info = document.createElement('div'), s = document.createElement('strong'), m = document.createElement('small');
        s.textContent = e.name;
        m.textContent = [amtText(e) || (e.ing && e.ing.length > 1 ? e.ing.length + ' ingredients' : ''), `P ${Math.round(e.p)}g · C ${Math.round(e.c)}g · F ${Math.round(e.f)}g`].filter(Boolean).join(' · ');
        info.append(s, m);
        if (tags.has(e.id)){ const tg = document.createElement('small'); tg.textContent = tags.get(e.id); info.append(tg); }
        const kc = document.createElement('span'); kc.className = 'kc'; kc.textContent = Math.round(e.kcal) + ' kcal';
        row.append(info, kc); box.append(row);
      });
      if (w > 0){ const p = document.createElement('p'); p.className = 'hint'; p.textContent = `Also adds ${w} oz of water.`; box.append(p); }
    };
    draw();
    let done = false;
    const fin = v => { if (done) return; done = true; if (dlg.open) dlg.close(); res(v); };
    $('#confirmYes').onclick = () => fin(true);
    $('#confirmNo').onclick = () => fin(false);
    dlg.oncancel = () => fin(false);
    dlg.showModal();
  });
}
function commitLog(made, w, msg){
  /* After logging from the Log food page, finish on Home; Dining hall keeps its own stay-on-page flow. */
  const lfp = document.getElementById('lfDlg'), dh = document.getElementById('dhDlg');
  if (lfp && lfp.open && !(dh && dh.open)) lfp.close();
  const d = today();
  made.forEach(e => d.entries.push(e));
  saveDays();
  if (w > 0) addWater(w);   // drinks named in a meal go into the water scale
  $('#food').value = ''; resetWhere(); $('#clearPhoto').click(); setStatus(msg); render();
}

/* The meal summary's natural unit and alternatives for one AI item (spec: meal summary, Adjust item). */
function natOf(it){
  const alt = a => ({ name: String(a.name || 'Food').slice(0, 80), unit: String(a.unit || 'serving').slice(0, 24), qty: num(a.qty) > 0 ? num(a.qty) : 1, g: num(a.unit_g),
    kcal: Math.round(num(a.calories)), p: +num(a.protein_g).toFixed(1), c: +num(a.carbs_g).toFixed(1), f: +num(a.fat_g).toFixed(1) });
  return { unit: String(it.unit || 'serving').slice(0, 24), qty: num(it.qty) > 0 ? num(it.qty) : 1, g: num(it.unit_g), grams: num(it.grams),
    alts: (Array.isArray(it.alts) ? it.alts : []).slice(0, 8).map(alt).filter(a => a.name) };
}
window.natOf = natOf;

/* A database food for an AI item: the database's numbers for that weight, with the count and unit the person gave (js/portion.js). */
function applyFood(e, fd, it){
  const portion = Portion.portionOf(it, FoodDB.units(fd));
  const k = portion.grams / 100;
  Object.assign(e, { name: fd.name, kcal: Math.round(fd.k * k), p: +(fd.p * k).toFixed(1), c: +(fd.c * k).toFixed(1), f: +(fd.f * k).toFixed(1), fiber: +(fd.fib * k).toFixed(1), src: 'usda', fid: fd.id, cat: fd.cat });
  delete e.est; delete e.ing; delete e.base; delete e.portion; e.simple = true;
  e.ai = { ...(e.ai || {}), unit: portion.unit, g: portion.g, qty: portion.qty, units: portion.units, fid: fd.id, cat: fd.cat };
}
window.applyFood = applyFood;
/* A food from the meal planner's pantry: the pantry's numbers for that portion. False when the portion's weight isn't known. */
function applyPantry(e, food, it){
  const portion = Pantry.portion(it, food);
  if (!portion) return false;
  ['kcal', 'p', 'c', 'f', 'fiber', 'sodium'].forEach(k => { e[k] = portion[k]; });
  e.sugar = Math.min(num(e.sugar), e.c);   // the pantry has no sugar number, so the AI's stays
  Object.assign(e, { name: food.name, src: 'pantry', simple: true });
  delete e.est; delete e.ing; delete e.base; delete e.portion;
  e.ai = { ...(e.ai || {}), unit: portion.unit, g: portion.g, qty: portion.qty, units: portion.units };
  return true;
}
/* The calories the person typed for this food (js/typed.js); its ingredients, if any, are scaled along. */
function applyTyped(e, kcal){
  if (Array.isArray(e.ing) && e.kcal > 0) e.ing.forEach(g => { if (num(g.kcal) > 0) Typed.apply(g, num(g.kcal) * kcal / e.kcal); });
  Typed.apply(e, kcal);
  delete e.est;
  e.ai = { ...(e.ai || {}), src: 'typed' };
}
/* The numbers written in the photo for this food or dish (js/written.js). */
function applyWritten(e, values){
  Written.apply(e, values);
  if (values.kcal === undefined) return;      // only some nutrients were written, so the calories keep their own source
  delete e.est;
  e.ai = { ...(e.ai || {}), src: 'photo' };
}
const pantryFoods = () => window.yumApi ? yumApi.pantry() : [];

/* Joins the foods of one "name: ingredients" dish into a single food with an ingredient list (js/dish.js). Each ingredient
   keeps the numbers it already got (menu, pantry, database or AI) and where they came from. */
function joinDishes(made, dishes, menuIds){
  const out = [];
  made.forEach((e, i) => {
    const name = dishes[i];
    if (!name) return out.push(e);
    if (dishes.indexOf(name) !== i) return;          // already joined with the first one
    const parts = made.filter((x, j) => dishes[j] === name);
    if (parts.length < 2) return out.push(e);
    const list = parts.map(x => {
      const menu = menuIds.has(x.id) && x.base, a = x.ai || {};
      return { name: x.name, qty: menu ? +(x.base.qty * (x.portion || 1)).toFixed(2) : a.qty || 1, unit: menu ? x.base.unit : a.unit || 'serving',
        ...Object.fromEntries(KEYS.map(k => [k, num(x[k])])), src: ['typed', 'photo'].includes(a.src) ? a.src : x.est ? 'ai' : x.src || 'menu' };
    });
    const est = list.some(g => g.src === 'ai');
    out.push({ id: e.id, meal: e.meal, hall: e.hall, name, ...Dish.combine(list), health: dayScore({ entries: parts }), kind: groupKind(parts), ...(est ? { est: true } : {}),
      ai: { unit: 'serving', qty: 1, g: 0, grams: 0, alts: [], src: est ? 'ai' : ['typed', 'photo'].find(s => list.every(g => g.src === s)) || (list.every(g => g.src === 'menu') ? 'hall' : 'mix') } });
  });
  return out;
}

/* ---------- Menu vs AI estimate ---------- */
const CMP = { kcalAbs: 150, kcalPct: .4, macAbs: 15, macPct: .5 };  // how far apart counts as "considerable"
const MAC = [['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']];
const differs = (a, b, abs, pct) => { const d = Math.abs(a - b); return d >= abs && d >= pct * Math.max(a, b); };
const sumLine = e => `${Math.round(e.kcal)} kcal · P ${Math.round(e.p)}g · C ${Math.round(e.c)}g · F ${Math.round(e.f)}g`;
function compareEntries(menu, ai){
  if (!(ai.kcal > 0)) return null;
  if (differs(menu.kcal, ai.kcal, CMP.kcalAbs, CMP.kcalPct)) return { kind: 'cal' };
  const macros = MAC.filter(([k]) => differs(menu[k], ai[k], CMP.macAbs, CMP.macPct)).map(([k]) => k);
  return macros.length ? { kind: 'mac', macros } : null;
}
function seg(name, a, b, col){
  const w = document.createElement('div'); w.className = 'seg' + (col ? ' col' : '');
  [['menu', a], ['ai', b]].forEach(([v, text], i) => {
    const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span');
    r.type = 'radio'; r.name = name; r.value = v; r.checked = i === 0; s.textContent = text; l.append(r, s); w.append(l);
  });
  return w;
}
/* Asks which version to log; edits `made` in place. Resolves false on Cancel/Esc. */
function resolveDiffs(made, diffs){
  return new Promise(res => {
    const dlg = $('#cmpDlg'), box = $('#cmpItems'); box.innerHTML = '';
    const val = n => (dlg.querySelector(`input[name="${n}"]:checked`) || {}).value;
    diffs.forEach((d, n) => {
      const sec = document.createElement('div'); sec.className = 'field cmp';
      const h = document.createElement('strong'); h.textContent = d.menu.name;
      const p = document.createElement('p'); p.className = 'hint'; sec.append(h, p);
      if (d.kind === 'cal'){
        p.textContent = 'Calories are far apart, so the whole food switches.';
        sec.append(seg(`cmp${n}`, `Menu: ${sumLine(d.menu)}`, `AI: ${sumLine(d.ai)}`, true));
      } else {
        p.textContent = 'Calories are close, but these macros differ. Pick one for each.';
        d.macros.forEach(k => {
          const lb = document.createElement('p'); lb.className = 'hint'; lb.textContent = MAC.find(m => m[0] === k)[1];
          sec.append(lb, seg(`cmp${n}${k}`, `Menu ${Math.round(d.menu[k])}g`, `AI ${Math.round(d.ai[k])}g`));
        });
      }
      box.append(sec);
    });
    let done = false;
    const fin = ok => {
      if (done) return; done = true;
      if (ok) diffs.forEach((d, n) => {
        if (d.kind === 'cal'){ if (val(`cmp${n}`) === 'ai') made[d.idx] = d.ai; }
        else d.macros.forEach(k => { if (val(`cmp${n}${k}`) === 'ai') made[d.idx][k] = d.ai[k]; });
      });
      if (dlg.open) dlg.close(); res(ok);
    };
    $('#cmpYes').onclick = () => fin(true);
    $('#cmpNo').onclick = () => fin(false);
    dlg.oncancel = () => fin(false);
    dlg.showModal();
  });
}

/* Runs the AI estimate (plus dining hall menu matching) for a description and/or photo.
   Used by the camera, the Describe page and the older log sheet.
   Resolves { made, w, msg, tags } or { cancelled: true } if the person backs out of the menu-vs-AI choice. Throws on errors. */
async function estimateFood({ text = '', photo: img = null, meal, hall = '' }){
  const atHall = !!hall && hall !== 'none';
  const mi = atHall ? await menuItems(meal, hall) : [];
  const pantry = atHall ? [] : pantryFoods();   // food at a dining hall isn't from home
  const content = [];
  if (img) content.push({ type:'image', source:{ type:'base64', media_type:'image/jpeg', data: img.split(',')[1] } });
  content.push({ type:'text', text: `Meal: ${meal}\nWhat I ate: ${text || '(see photo)'}${atHall ? `\nI ate at the ${hallName(hall)} dining hall at ${schoolName(hall)}.` : ''}${menuContext(mi, hall, meal)}${Pantry.context(pantry)}` });
  let out;
  try { const raw = await callAI(SYSTEM, content, 6000); out = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)); }
  catch (err) { throw err instanceof SyntaxError ? new Error('Got a confusing reply. Try again.') : err; }
  /* which foods belong to one dish or recipe, without anything counted twice (js/dish.js) */
  out.items = Dish.settle((Array.isArray(out.items) ? out.items : []).map(it => ({ ...it, dish: Typed.strip(it && it.dish) })), Typed.strip(text), !!img);
  /* numbers written in the photo win over every source below, so those foods are not looked up anywhere */
  const written = out.items.map(it => img ? Written.read(it) : null);
  const settled = written.map(w => !!w && !w.dish && w.values.kcal !== undefined);
  const t = Date.now();
  let matched = 0;
  const diffs = [], menuIds = new Set();
  const made = (out.items || []).map((it, i) => {
    const orig = JSON.parse(JSON.stringify(it));   // the AI's own numbers, before the menu overwrites them
    const ings = !settled[i] && Array.isArray(it.ingredients) ? it.ingredients : [];
    let ingHit = false;
    ings.forEach(g => { if (applyMenu(g, mi)){ matched++; ingHit = true; } });
    const hit = !settled[i] && ings.length < 2 && applyMenu(it, mi);
    if (hit) matched++;
    const build = (src, h) => {
      const mg = settled[i] ? {} : mapIng(src), base = h ? src._base : (mg.ing ? null : parseServing(src.amount));
      return {
        id: t + i, meal, hall: hall || '', name: String(src.name || 'Food').slice(0, 80),
        kcal: Math.round(num(src.calories)), p: num(src.protein_g), c: num(src.carbs_g), f: num(src.fat_g),
        fiber: num(src.fiber_g), sugar: num(src.sugar_g), sodium: num(src.sodium_mg), health: Math.max(0, Math.min(100, Math.round(num(src.health)))), ...(src.kind ? { kind: String(src.kind).slice(0, 10).toLowerCase() } : {}), ...mg,
        ...(h ? { portion: src._menu, simple: true } : {}),
        ...(base ? { base, ...(h ? {} : { portion: 1, simple: true }) } : {}),
        ...(h ? {} : { est: true }), ai: natOf(orig)
      };
    };
    const e = build(it, hit);
    if (hit || ingHit){
      menuIds.add(e.id);
      const ai = build(orig, false), c = compareEntries(e, ai);
      if (c) diffs.push({ ...c, idx: i, menu: e, ai });
    }
    return e;
  });
  /* the meal planner's pantry comes first: its numbers are from the package the person has at home */
  const fromPantry = new Set();
  made.forEach((e, i) => {
    const it = (out.items || [])[i], food = settled[i] ? null : Pantry.find(it, pantry);
    if (food && applyPantry(e, food, it)) fromPantry.add(e.id);
  });
  /* spec 8c: look each other AI food up in the bundled database and use its numbers for that weight when the match is confident */
  if (window.FoodDB){
    await FoodDB.load().catch(() => null);
    if (FoodDB.ready()) made.forEach((e, i) => {
      if (settled[i] || menuIds.has(e.id) || fromPantry.has(e.id) || (e.ing && e.ing.length > 1)) return;
      const it = (out.items || [])[i] || {}, fd = FoodDB.match(String(it.terms || ''), String(it.name || e.name));
      if (fd) applyFood(e, fd, it);
    });
  }
  written.forEach((w, i) => { if (w && !w.dish) applyWritten(made[i], w.values); });
  /* calories the person typed ("jam (25 cal)") win over every source above, so there is nothing to compare for those foods */
  const typed = Typed.caloriesOf(out.items || [], text);
  typed.forEach((kcal, i) => { if (kcal !== null) applyTyped(made[i], kcal); });
  const unsettled = diffs.filter(d => !['typed', 'photo'].includes(made[d.idx].ai.src));
  const w = Math.round(num(out.water_oz));
  if (!made.length && w <= 0){ const er = new Error('I couldn’t find a food in that. Try describing it a different way.'); er.noFood = true; throw er; }
  const msg = !atHall ? 'Logged.' : !mi.length ? 'Logged. No menu for today, so I estimated.' : matched ? `Logged. ${matched} matched to the menu.` : 'Logged. Nothing matched the menu, so I estimated.';
  if (unsettled.length && !(await resolveDiffs(made, unsettled))) return { cancelled: true };
  const tags = new Map();
  if (atHall) made.forEach((e, i) => {
    const d = diffs.find(x => x.idx === i);
    tags.set(e.id,
      e.ai.src === 'typed' ? 'Your calories'
      : e.ai.src === 'photo' ? 'From your photo'
      : !mi.length ? 'No menu today, estimated'
      : !menuIds.has(e.id) ? 'Not on menu, estimated'
      : d && d.kind === 'cal' && e === d.ai ? 'AI estimate (menu differed)'
      : d && d.kind === 'mac' && d.macros.some(k => e[k] === d.ai[k]) ? 'On menu, some macros from AI'
      : 'On menu');
  });
  const dishes = out.items.map(it => it.dish), foods = joinDishes(made, dishes, menuIds);
  /* numbers written for a whole recipe go on the joined food, unless calories were typed for it */
  written.forEach((w, i) => {
    if (!w || !w.dish || typed.some((kcal, j) => kcal !== null && (j === i || dishes[i] && dishes[j] === dishes[i]))) return;
    const first = dishes[i] ? dishes.indexOf(dishes[i]) : i, food = foods.find(e => e.id === made[first].id);
    if (food) applyWritten(food, w.values);
  });
  return { made: foods, w, msg, tags };
}

$('#logBtn').onclick = async () => {
  const text = $('#food').value.trim(), meal = $('#meal').value, hall = asks() ? $('#where').value : '';
  if (!text && !photo) return setStatus('Describe what you ate or add a photo.', true);
  if (!aiKey()){ setStatus('Add your API key in settings first.', true); return openSetup('key'); }
  const btn = $('#logBtn'); btn.disabled = true; setStatus('Analyzing…');
  try {
    const r = await estimateFood({ text, photo, meal, hall });
    if (r.cancelled){ setStatus('Not added. Your text is still there if you want to change it.'); return; }
    setStatus('');
    if (profile.confirmLog !== false && r.made.length){
      if (!(await confirmLog(r.made, r.w, r.tags))){ setStatus('Not added. Your text is still there if you want to change it.'); return; }
    }
    commitLog(r.made, r.w, r.msg);
  } catch (err) {
    setStatus(err.message, true);
  } finally { btn.disabled = false; }
};

/* ---------- Workouts ---------- */
function wStatus(t, err, box = '#wStatus'){ const s = $(box); s.textContent = t; s.className = 'hint' + (err ? ' err' : ''); }
function pushWorkout(w){ const d = today(); d.workouts ||= []; d.workouts.push(w); saveDays(); render(); }

$('#wAdd').onclick = async () => {
  const name = $('#wName').value.trim(), cal = Math.round(+$('#wCal').value);
  if (cal > 0){
    if (cal > 5000) return wStatus('That looks too high. Enter calories under 5,000.', true);
    $('#wName').value = ''; $('#wCal').value = ''; wStatus('');
    return pushWorkout({ id: Date.now(), name: (name || 'Workout').slice(0, 60), kcal: cal, src: 'Entered' });
  }
  if (!name) return wStatus('Describe the workout, or enter the calories.', true);
  if (!aiKey()){ wStatus('Add your API key in settings to estimate, or enter the calories.', true); return openSetup('key'); }
  const btn = $('#wAdd'); btn.disabled = true; wStatus('Estimating…');
  try {
    const b = profile.body || {};
    const who = b.lb ? `Body weight about ${b.lb} lb${b.age ? `, age ${b.age}` : ''}${b.sex ? `, ${b.sex === 'm' ? 'male' : 'female'}` : ''}.` : 'Body weight unknown; assume an average adult.';
    const out = await ask(WSYS, `${who}\nWorkout: ${name}`), kcal = Math.round(num(out.calories));
    if (!(kcal > 0)) throw new Error('Couldn’t estimate that one. Add the minutes, or enter the calories.');
    $('#wName').value = ''; wStatus('');
    pushWorkout({ id: Date.now(), name: String(out.name || name).slice(0, 60), kcal, src: 'Estimated' });
  } catch (err) { wStatus(err instanceof SyntaxError ? 'Got a confusing reply. Try again.' : err.message, true); }
  finally { btn.disabled = false; }
};

$('#wPaste').onclick = async () => {
  const say = (t, err) => wStatus(t, err, '#wPasteStatus');
  try {
    const t = await navigator.clipboard.readText(), m = String(t).match(/\d+(\.\d+)?/), kcal = m ? Math.round(+m[0]) : 0;
    if (!(kcal > 0 && kcal <= 5000)) return say('Run your Health shortcut first so the calories are copied, then tap this.', true);
    const d = today(); d.workouts = (d.workouts || []).filter(w => w.src !== 'Apple Health');
    say('');
    pushWorkout({ id: Date.now(), name: 'Apple Health activity', kcal, src: 'Apple Health' });
  } catch { say('Couldn’t read the clipboard. Tap Paste if your phone asks.', true); }
};
