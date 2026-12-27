/* One-tap logging at the top of Favorites: "Same lunch as yesterday" and the foods usually eaten around now
   (js/usuals.js), each followed by a message with Undo. Favorites stays open after a usual, so several can be added. */
(function(){
const dlg = $('#dhDlg'), box = $('#favUsuals'), saved = $('#favSaved');
let added = [];   // logged from here since Favorites opened
const kcalOf = list => Math.round(list.reduce((a, e) => a + num(e.kcal), 0));

function undo(ids){
  const d = today();
  d.entries = d.entries.filter(e => !ids.includes(e.id));
  added = added.filter(e => !ids.includes(e.id));
  saveDays(); render(); if (dlg.open) draw();
}
function log(foods, text){
  const d = today();
  d.entries.push(...foods); added.push(...foods);
  saveDays(); render();
  if (window.fx) fx.chime();
  homeToast(text, { label: 'Undo', run: () => undo(foods.map(e => e.id)) });
}
function row(e){
  const r = h('button', { type: 'button', class: 'us-row', 'aria-label': `Log ${e.name}, ${Math.round(num(e.kcal))} kcal` },
    FoodPics.node(e, 'mi-sm'),
    h('span', { class: 'us-i' }, h('strong', { text: e.name }), h('small', { text: `${amountText(e)} · ${Math.round(num(e.kcal))} kcal` })),
    h('span', { class: 'us-add', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>' }));
  r.onclick = () => {
    const c = Usuals.copyFood(e, chipPicked.dfMeal || mealForFoods([e]), Date.now());
    log([c], `Added to ${c.meal}`);
    draw();
  };
  return r;
}
function draw(){
  const now = new Date(), meal = chipPicked.dfMeal || mealForFoods([]), last = Usuals.lastMeal(days, meal, now), foods = Usuals.usualFoods(days, now);
  box.innerHTML = ''; box.hidden = saved.hidden = !last && !foods.length;
  if (last){
    const day = last.ago === 1 ? 'yesterday' : new Date(now.getTime() - last.ago * 864e5).toLocaleDateString([], { weekday: 'long' });
    const b = h('button', { type: 'button', class: 'us-again' },
      h('span', { class: 'us-i' }, h('strong', { text: `Same ${meal.toLowerCase()} as ${day}` }), h('small', { text: last.foods.map(e => e.name).join(', ') })),
      h('b', { text: `${kcalOf(last.foods).toLocaleString()} kcal` }));
    b.onclick = () => {
      const t = Date.now();
      dlg.close(); $('#lfDlg').close();
      log(last.foods.map((e, i) => Usuals.copyFood(e, meal, t + i)), `${meal} added`);
      finish();
    };
    box.append(b);
  }
  if (foods.length) box.append(h('p', { class: 'us-h', text: 'Your usuals' }), h('div', { class: 'us-list' }, ...foods.map(row)));
}
/* These skip the Logged summary to stay quick, except when the food may end a running fast: it asks there. */
function finish(){
  const foods = added; added = [];
  if (foods.length && fastRunning() && kcalOf(foods) > 25) showLogged(foods);
}
dlg.addEventListener('close', () => finish());
/* "Same lunch" follows the meal picked in Add as (after the chip's own listener has saved it). */
dlg.addEventListener('change', e => { if (e.target.name === 'dfMeal' && !box.hidden) setTimeout(draw); });
window.drawUsuals = () => { added = []; draw(); };
/* The star inside a dining hall opens the plain list. */
window.hideUsuals = () => { box.hidden = saved.hidden = true; };
})();
