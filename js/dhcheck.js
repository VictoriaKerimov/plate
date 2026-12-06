/* ---------- Phase 2: AI sanity check for dining hall foods ----------
   Menu foods logged during one visit to the dining hall pages are checked together, once, when the
   page closes (one AI call per logged meal, never per search result). The AI gives its own estimate
   for each dish and portion; where it differs a lot from the menu, a note on Home asks which version
   to keep (the existing "Numbers don't match" choice). A big calorie gap switches the whole food,
   a macro-only gap switches just that macro. With no API key the check is skipped ("not checked").
   Foods the person added themselves and build-your-own stations are not checked. */
(function(){
const CSYS = `You double-check dining hall nutrition inside a calorie tracking app. For each numbered food, the user gives the dish name and the amount eaten. Give your own honest estimate for that dish and amount, as if you had not seen any menu numbers. Reply with ONLY a JSON object, no prose and no code fences: {"items":[{"i":1,"calories":0,"protein_g":0,"carbs_g":0,"fat_g":0,"health":0}]}. health is a whole number from 1 to 100 rating how healthy that food is: about 90 to 100 for vegetables, fruit, legumes, whole grains, fish and lean protein; 60 to 80 for decent mixed meals; 30 to 50 for refined carbs, processed meats and rich desserts; 5 to 25 for fried food, candy, soda and heavily ultra-processed items.`;
let pending = [];   // [{ day, id }]
const find = (k, id) => ((days[k] || {}).entries || []).find(e => e.id === id);

window.dhCheck = {
  /* returns false when the check can't run (no key), so the toast can say "not checked" */
  add(e){
    if (!aiKey()){ e.check = 'not checked'; saveDays(); return false; }
    pending.push({ day: activeDay || dayKey(), id: e.id }); return true;
  },
  async run(){
    const list = pending; pending = [];
    if (!list.length || !aiKey()) return;
    const items = list.map(x => ({ ...x, e: find(x.day, x.id) })).filter(x => x.e);
    if (!items.length) return;
    try {
      const text = items.map((x, n) => `${n + 1}. ${x.e.name}, ${x.e.composed && x.e.ing ? 'made of ' + x.e.ing.map(g => `${g.qty} ${g.unit} ${g.name}`).join(', ') : amtText(x.e) || '1 serving'}${x.e.hall ? ` (${hallName(x.e.hall)} dining hall)` : ''}`).join('\n');
      const raw = await callAI(CSYS, [{ type: 'text', text }], 600);
      const out = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
      const diffs = [];
      (out.items || []).forEach(o => {
        const x = items[Math.round(num(o.i)) - 1]; if (!x) return;
        const e = x.e, h = Math.round(num(o.health));
        if (h >= 1 && h <= 100 && !(num(e.health) > 0)) e.health = h;   // menu foods have no rating of their own
        e.check = 'checked';
        const ai = { ...e, kcal: Math.round(num(o.calories)), p: num(o.protein_g), c: num(o.carbs_g), f: num(o.fat_g) };
        const c = compareEntries(e, ai);
        if (c) diffs.push({ ...c, day: x.day, id: e.id, ai: { kcal: ai.kcal, p: ai.p, c: ai.c, f: ai.f } });
      });
      saveDays(); render();
      if (diffs.length){ store.set('plate.dhDiffs', store.get('plate.dhDiffs', []).concat(diffs)); showNote(); }
    } catch { /* a failed check never blocks or undoes logging */ }
  }
};

/* ---- the note on Home, and the choice ---- */
function showNote(){
  const d = store.get('plate.dhDiffs', []).filter(x => find(x.day, x.id));
  const n = $('#dhCheckNote'); n.hidden = !d.length;
  if (d.length) n.querySelector('span').textContent = d.length === 1 ? 'One dining hall food’s numbers look off. Tap to choose which to keep.' : `${d.length} dining hall foods’ numbers look off. Tap to choose which to keep.`;
}
$('#dhCheckNote').onclick = async () => {
  const d = store.get('plate.dhDiffs', []).map(x => ({ ...x, e: find(x.day, x.id) })).filter(x => x.e);
  if (!d.length){ store.set('plate.dhDiffs', []); return showNote(); }
  const made = d.map(x => x.e), keep = made.map(e => ({ ...e }));
  const diffs = d.map((x, idx) => ({ kind: x.kind, macros: x.macros, idx, menu: x.e, ai: { ...x.e, ...x.ai } }));
  const ok = await resolveDiffs(made, diffs);
  if (!ok) return;   // Cancel keeps the note so they can decide later
  made.forEach((m, i) => {
    const e = d[i].e;
    if (m !== e){ ['kcal', 'p', 'c', 'f'].forEach(k => { e[k] = m[k]; }); e.check = 'AI estimate (menu differed)'; }
    else if (['p', 'c', 'f'].some(k => e[k] !== keep[i][k])) e.check = 'Some macros from AI';
  });
  store.set('plate.dhDiffs', []); saveDays(); render(); showNote();
};
showNote();
})();
