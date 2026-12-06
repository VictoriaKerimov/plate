/* ---------- Bundled food database (spec 8c): USDA FoodData Central, built by scripts/build_food_db.py ----------
   Loaded the first time a logging screen opens (never at app start), kept in the browser cache so it works offline,
   searched in memory. Numbers are per 100 g; portions are [n, unit, grams]. */
(function(){
const URL_ = 'data/foods.json.gz', IMG = 'data/food-images.json', CACHE = 'plate-food-db', AGE = 7 * 864e5;
let foods = null, cats = [], loading = null, imgs = { ids: new Set(), cats: new Set() };
const STATE = new Set(['cooked', 'raw', 'fried', 'baked', 'roasted', 'boiled', 'grilled', 'steamed', 'toasted', 'scrambled', 'canned', 'dry', 'plain', 'fresh', 'regular']);
const STOP = new Set(['and', 'with', 'or', 'of', 'the', 'a', 'in', 'without', 'nfs', 'ns']);
const stem = w => w.length > 3 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w;
/* USDA's "not specified" wording ("NS as to fat", "no added fat", "NFS") means the plain version: ignore it when ranking */
const NEUTRAL = /\bns as to [^,]+|\bno added fat\b|\bnot further specified\b|\bnfs\b|\bas ingredient\b/g;
const toks = s => String(s || '').toLowerCase().replace(NEUTRAL, ' ').split(/[^a-z0-9%]+/).filter(w => w && !STOP.has(w)).map(stem);

async function getBytes(url){
  let res = null;
  if (window.caches){
    try {
      const c = await caches.open(CACHE); res = await c.match(url);
      const old = +(localStorage.getItem('plate.fooddbAt') || 0);
      if (!res){ const r = await fetch(url, { cache: 'no-cache' }); if (r.ok){ await c.put(url, r.clone()); localStorage.setItem('plate.fooddbAt', Date.now()); res = r; } }
      else if (Date.now() - old > AGE) fetch(url, { cache: 'no-cache' }).then(r => r.ok && c.put(url, r).then(() => localStorage.setItem('plate.fooddbAt', Date.now()))).catch(() => {});
    } catch { res = null; }
  }
  if (!res) res = await fetch(url);
  if (!res.ok) throw new Error('Food database not found');
  return new Uint8Array(await res.arrayBuffer());
}
async function unzip(u){
  if (u[0] !== 0x1f || u[1] !== 0x8b) return new TextDecoder().decode(u);   // already decoded by the server
  const s = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(s).text();
}
function index(doc){
  cats = doc.cats || [];
  foods = doc.foods.map(r => {
    const name = r[1], alias = r[2] || '';
    return { id: r[0], name, alias, cat: cats[r[3]] || 'other', k: r[4], c: r[5], f: r[6], p: r[7], fib: r[8], common: r[9], por: r[10] || [],
      nt: toks(name), at: toks(alias), len: name.length };
  });
}
function load(){
  if (foods) return Promise.resolve(true);
  if (!loading) loading = (async () => {
    const doc = JSON.parse(await unzip(await getBytes(URL_)));
    index(doc);
    try { const r = await fetch(IMG, { cache: 'no-cache' }); if (r.ok){ const j = await r.json(); imgs = { ids: new Set((j.ids || []).map(String)), cats: new Set(j.cats || []) }; } } catch {}
    return true;
  })().catch(err => { loading = null; throw err; });
  return loading;
}

/* score one food for query tokens: every token must prefix-match a word of the name (or of the hidden USDA alias) */
function score(fd, q){
  let s = 0, whole = 0;
  for (const t of q){
    let hit = 0;
    for (const w of fd.nt){ if (w === t){ hit = 3; break; } if (w.startsWith(t)) hit = Math.max(hit, 2); }
    if (!hit) for (const w of fd.at){ if (w === t){ hit = 1.2; break; } if (w.startsWith(t)) hit = Math.max(hit, 1); }
    if (!hit) return 0;
    s += hit; if (hit === 3) whole++;
  }
  if (fd.nt[0] === q[0]) s += q.length > 1 ? .3 : 1.5;   // name starts with the (only) word
  s += fd.common * .5;                             // common foods (what people eat) ahead of rare ones
  s -= Math.min(2, fd.len / 40);                   // shorter names first
  for (const w of fd.nt) if (!q.includes(w)) s -= STATE.has(w) ? .1 : .5;   // words the query did not ask for
  return s + whole * .01;
}
function search(q, limit = 20){
  if (!foods) return [];
  const qt = toks(q); if (!qt.length) return [];
  const out = [];
  for (const fd of foods){ const s = score(fd, qt); if (s > 0) out.push([s, fd]); }
  out.sort((a, b) => b[0] - a[0]);
  return out.slice(0, limit).map(x => x[1]);
}
/* A confident match: every word that matters (not "cooked", "raw" ...) is a whole word of the food's name. */
function confident(fd, q){
  const key = toks(q).filter(t => !STATE.has(t));
  return key.length > 0 && key.every(t => fd.nt.includes(t));
}
function match(terms, name){
  if (!foods) return null;
  for (const q of [terms, name].filter(Boolean)){
    const top = search(q, 8).find(fd => confident(fd, q));
    if (top){
      const want = toks(q).filter(t => STATE.has(t));            // prefer the same cooking state when there is a choice
      if (want.length){ const better = search(q, 8).find(fd => confident(fd, q) && want.every(t => fd.nt.includes(t))); if (better) return better; }
      return top;
    }
  }
  return null;
}
const byId = id => foods ? foods.find(f => f.id === id) || null : null;
/* the picture slot: its own photo, then its category's, then nothing (the placeholder) */
function picture(fid, cat){
  if (fid != null && imgs.ids.has(String(fid))) return `img/foods/${fid}.jpg`;
  if (cat && imgs.cats.has(cat)) return `img/foods/category-${cat.replace(/\s+/g, '-')}.jpg`;
  return '';
}
/* natural units for a database food: its USDA portions (no duplicate units, weight units left to the weight toggle) */
const SIZES = /^(extra small|small|medium|large|extra large|jumbo|mini|regular)$/;
function units(fd){
  const seen = new Set(), out = [], noun = stem((fd.name.split(/[ ,]/)[0] || '').toLowerCase());
  fd.por.forEach(([n, u, g]) => {
    if (!(n > 0 && g > 0) || /^(oz|g|lb|fl oz)$/.test(u)) return;
    if (SIZES.test(u)) u = u + ' ' + noun;                 // "medium" -> "medium apple"
    if (seen.has(u)) return; seen.add(u); out.push({ u, g: g / n });
  });
  out.sort((a, b) => (a.u === 'serving') - (b.u === 'serving'));   // a real unit before "serving"
  if (!out.length) out.push({ u: 'serving', g: 100 });
  return out;
}
window.FoodDB = { load, ready: () => !!foods, search, match, confident, byId, picture, units, count: () => foods ? foods.length : 0 };
})();
