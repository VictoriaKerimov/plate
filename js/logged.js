/* ---------- Logged summary page (spec 8d, redesign) ----------
   After a meal is logged (meal summary Log, a dining hall visit, a favourite), one scrolling page slides up:
   1. a pinned top bar: X, the meal's title and time, and "..." with a small Edit menu (Name & ingredients,
      Date & time, Calories & macros, Delete meal);
   2. the hero: a pale round shape with the foods' pictures, the pet at its bottom-left (one happy reaction with a
      bubble line) and a star that saves the whole meal to Favorites;
   3. Daily progress: "+406 kcal", today against the goal with a bar, then Carbs, Fat, Protein and Fiber rows;
   4. My meal (the foods), 5. Food quality (word, five-part bar), 6. Nutrition tips (from the score, no AI);
   7. "End your fast?" when the meal was eaten inside the running fast (End fast / Keep fasting replace Done).
   Done, X or the shared sheet drag closes it. Not shown for edits, water, weight, workouts or deletes. */
(function(){
const D = $('#lgDlg'), SC = $('#lgScroll'), SH = $('#lgSh'), MENU = $('#lgMenu');
const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = n => Math.round(n).toLocaleString();
const LINES = ['Yum!', 'Good choice!', 'Tasty!', 'Nice one!', 'Mmm!'];
const MAC = [['c', 'Carbs', '#f5c542'], ['f', 'Fat', '#5b9bf0'], ['p', 'Protein', '#4cc28a'], ['fiber', 'Fiber', 'var(--neutral)']];
const NK = ['kcal', 'c', 'f', 'p', 'fiber'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let cur = null, fastAt = 0, timers = [], raf = 0;   // cur = { ids, dk }

/* the logged foods, read fresh from the day they are saved in */
const list = () => cur ? ((days[cur.dk] || { entries: [] }).entries || []).filter(e => cur.ids.includes(e.id)) : [];
const atOf = es => { const ts = es.map(e => num(e.at) || num(e.id)).filter(t => t > 1e12 && t < 1e13); return ts.length ? Math.max(...ts) : Date.now(); };

function pic(e, cls){
  const src = window.FoodDB && e.fid ? FoodDB.picture(e.fid, e.cat) : '';
  return `<div class="mi-pic${cls ? ' ' + cls : ''}">${src ? `<img src="${src}" alt="">` : ico('dining')}</div>`;
}
function amount(e){
  if (e.base && e.base.unit){ const q = +(num(e.portion) || 1) * (num(e.base.qty) || 1); return `${+q.toFixed(2)} ${e.base.unit}`; }
  return e.amount || '';
}
/* "Chicken breast & rice"; three or more: "Chicken breast, rice & 1 more". A name set in Name & ingredients wins. */
function titleOf(es){
  const own = es.find(e => e.mealName); if (own) return own.mealName;
  const n = es.map(e => e.name || 'Food');
  if (n.length <= 2) return n.join(' & ');
  return `${n[0]}, ${n[1].charAt(0).toLowerCase() + n[1].slice(1)} & ${n.length - 2} more`;
}
function whenOf(at){
  const d = new Date(at), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const y = new Date(); y.setDate(y.getDate() - 1);
  const k = dayKey(d), day = k === dayKey() ? 'Today' : k === dayKey(y) ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'long' });
  return `${day}, ${t}`;
}
const word = s => s >= 80 ? 'Great' : s >= 60 ? 'Good' : s >= 40 ? 'Fair' : 'Needs work';

/* Keep doing: the best one or two things going well today (no AI). */
function goodThings(d, sum, T, nogoal){
  const out = [], rated = (d.entries || []).filter(e => num(e.health) >= 85).sort((a, b) => num(b.health) - num(a.health));
  if (rated[0]) out.push(`${rated[0].name} is a great pick`);
  if (!nogoal && T.p && sum.p >= T.p * 0.6) out.push('Good protein so far today');
  if (out.length < 2 && !nogoal && sum.fiber >= fibGoal(T, 0) * 0.5) out.push('Nice amount of fiber today');
  if (out.length < 2 && rated[1] && rated[1].name !== rated[0].name) out.push(`${rated[1].name} adds good nutrition`);
  return out.slice(0, 2);
}
const fibGoal = (T, goal) => num(T.fiber) > 0 ? num(T.fiber) : Math.round(14 * (goal || 2000) / 1000);

function draw(first){
  const es = list();
  if (!es.length){ close(); return null; }
  const at = atOf(es), d = days[cur.dk] || { entries: [] };
  $('#lgTitle').textContent = titleOf(es); $('#lgWhen').textContent = whenOf(at);

  /* hero: the first food large, up to two more smaller */
  $('#lgPics').innerHTML = es.slice(0, 3).map((e, i) => pic(e, i ? `lg-p lg-p${i}` : 'lg-p lg-p0')).join('');
  starState();

  /* Daily progress */
  const kcal = es.reduce((a, e) => a + num(e.kcal), 0);
  const sum = { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 }; (d.entries || []).forEach(e => { for (const k in sum) sum[k] += num(e[k]); });
  const G = dayGoal(d, cur.dk), goal = G.goal, ng = !!G.nogoal, over = !ng && sum.kcal > goal;
  $('#lgOf').textContent = ng ? `${fmt(sum.kcal)} kcal today` : over ? `over by ${fmt(sum.kcal - goal)}` : `${fmt(sum.kcal)} / ${fmt(goal)} kcal`;
  $('#lgOf').classList.toggle('over', over);
  $('#lgCalBar').hidden = ng;
  const T = macroGoals(goal), m = { p: 0, c: 0, f: 0, fiber: 0 }; es.forEach(e => { for (const k in m) m[k] += num(e[k]); });
  const tg = k => k === 'fiber' ? fibGoal(T, goal) : num(T[k]);
  $('#lgMacs').innerHTML = MAC.map(([k, n, col]) => `<div class="lg-mac"><div class="lg-mrow"><span class="lg-mn"><i style="background:${col}"></i>${n} <b>${fmt(m[k])} g</b></span><small>${fmt(sum[k])}${ng ? ' g today' : ` of ${fmt(tg(k))} g today`}</small></div><i class="lg-thin"><b data-w="${ng ? 0 : Math.min(100, sum[k] / (tg(k) || 1) * 100).toFixed(1)}" style="background:${col}"></b></i></div>`).join('');
  const bars = [[$('#lgCalBar b'), ng ? 0 : Math.min(100, sum.kcal / (goal || 1) * 100)], ...[...D.querySelectorAll('.lg-thin b')].map(b => [b, +b.dataset.w])];

  /* My meal */
  $('#lgFoods').innerHTML = es.map(e => `<div class="lg-food">${pic(e)}<div class="lg-fi"><strong>${esc(e.name || 'Food')}</strong><small>${esc([amount(e), `${fmt(num(e.kcal))} kcal`].filter(Boolean).join(' · '))}</small></div></div>`).join('');

  /* Food quality: today's score after this meal; hidden while there is none */
  const s = typeof dayScore === 'function' ? dayScore(d) : 0;
  $('#lgQual').hidden = !s;
  if (s){
    $('#lgQWord').textContent = word(s);
    const seg = Math.min(4, Math.floor(s / 20)), col = s < 40 ? '#ffb347' : (typeof scoreColor === 'function' ? scoreColor(s) : 'var(--accent)');
    [...$('#lgSeg').querySelectorAll('i')].forEach((x, i) => { x.style.background = i === seg ? col : ''; });
    const mk = $('#lgQMark'); mk.textContent = s; mk.style.left = `${Math.max(4, Math.min(96, s))}%`;
  }
  /* Nutrition tips: Keep doing and How to improve, from the same factors as the Home Food quality card */
  const good = goodThings(d, sum, T, ng), low = window.scoreLowerers ? scoreLowerers(d).slice(0, 2) : [];
  $('#lgTips').hidden = !good.length && !low.length;
  $('#lgTipsBody').innerHTML = (good.length ? `<div class="lg-tl">Keep doing</div>${good.map(t => `<div class="lg-tip"><span class="lg-ok">${ico('check')}</span><span>${esc(t)}</span></div>`).join('')}` : '')
    + (low.length ? `<div class="lg-tl">How to improve</div>${low.map(x => `<div class="lg-tip"><span class="lg-bang">!</span><span><b>${esc(x.what)}</b>${esc(x.fix)}</span></div>`).join('')}` : '');

  if (!first){ $('#lgKcal').textContent = fmt(kcal); bars.forEach(([b, w]) => { b.style.width = w + '%'; }); }
  return { kcal, at, bars };
}

/* One requestAnimationFrame timer drives the number and every bar (ease-out, ~700ms), all starting together. */
function grow(kcal, bars){
  cancelAnimationFrame(raf);
  if (reduce()){ $('#lgKcal').textContent = fmt(kcal); bars.forEach(([b, w]) => { b.style.width = w + '%'; }); return; }
  const t0 = performance.now(), MS = 700;
  const step = t => {
    const k = Math.min(1, (t - t0) / MS), e = 1 - Math.pow(1 - k, 3);
    $('#lgKcal').textContent = fmt(kcal * e);
    bars.forEach(([b, w]) => { b.style.width = (w * e).toFixed(2) + '%'; });
    if (k < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

/* entries: the foods just logged (already saved). */
function showLogged(entries){
  if (!entries || !entries.length || typeof profile === 'undefined' || !profile) return;
  timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
  const at0 = atOf(entries);
  cur = { ids: entries.map(e => e.id), dk: dayKey(new Date(at0)) };
  if (!list().length) cur.dk = Object.keys(days).find(k => (days[k].entries || []).some(e => e.id === cur.ids[0])) || cur.dk;
  menu(false);
  $('#lgKcal').textContent = '0';
  D.querySelectorAll('.lg-bar14 b, .lg-thin b').forEach(b => { b.style.width = '0'; });
  const r = draw(true); if (!r) return;

  /* Eating ends the fast: more than 25 kcal, eaten after the fast started and not in the future. One prompt. */
  const f = typeof fastRunning === 'function' && fastRunning() ? curFast() : null;
  fastAt = f && r.kcal > 25 && r.at > f.start && r.at <= Date.now() + 6e4 ? Math.min(r.at, Date.now()) : 0;
  $('#lgFast').hidden = !fastAt;
  if (fastAt) $('#lgFastTxt').textContent = `You fasted ${durTxt(fastAt - f.start)} before this meal.`;
  $('#lgDone').hidden = !!fastAt; $('#lgFastBtns').hidden = !fastAt;

  /* motion: cards slide up 60ms apart, then the number and bars grow together; the pet's reaction starts once the
     page has finished sliding in (petOnce then waits two frames and ~300ms more, spec). */
  D.classList.toggle('still', reduce());
  D.style.transform = ''; SC.scrollTop = 0;
  const cards = [...D.querySelectorAll('.lg-in')].filter(c => !c.hidden);
  cards.forEach(c => c.classList.remove('go'));
  $('#lgPet').innerHTML = ''; $('#lgBubBox').classList.remove('on');
  if (!D.open) D.showModal();
  if (window.fx) fx.chime();
  const line = LINES[Math.floor(Math.random() * LINES.length)];
  const pet = () => { if (D.open && window.petOnce) petOnce($('#lgPet'), $('#lgBubBox'), $('#lgBub'), line); };
  timers.push(setTimeout(pet, reduce() ? 0 : 400));   // the page slide is 380ms
  const go = () => {
    cards.forEach((c, i) => timers.push(setTimeout(() => c.classList.add('go'), reduce() ? 0 : 80 + i * 60)));
    timers.push(setTimeout(() => grow(r.kcal, r.bars), reduce() ? 0 : 80 + cards.length * 60 + 250));
  };
  requestAnimationFrame(() => requestAnimationFrame(go));
}
const durTxt = ms => { const mn = Math.max(0, Math.floor(ms / 6e4)); return `${Math.floor(mn / 60)}h ${mn % 60}m`; };
window.showLogged = showLogged;

function close(){ if (D.open) D.close(); }
$('#lgDone').onclick = close;
$('#lgX').onclick = close;
$('#lgKeep').onclick = close;
/* End fast: ends it at the meal's logged time, then the normal end-fast screen plays. */
$('#lgEnd').onclick = () => { const t = fastAt; close(); if (t && curFast()) endFast(t); };
D.addEventListener('close', () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); fastAt = 0; D.style.transform = ''; menu(false); if (SH.open) SH.close(); cur = null; });

/* ---- star: save the whole meal to Favorites (one tap logs it again from the Favorites list) ---- */
const favList = () => (typeof favs !== 'undefined' ? favs : []);
const savedFav = () => { const id = list().map(e => e.mealFav).find(Boolean); return id && favList().find(f => f.id === id); };
function starState(){
  const on = !!savedFav(), b = $('#lgStar');
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? 'Remove this meal from Favorites' : 'Save this meal to Favorites');
}
function favOf(es){
  const KS = ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium'], id = 'f' + Date.now();
  if (es.length === 1 && typeof favFrom === 'function'){ const f = favFrom(es[0]); f.id = id; if (es[0].mealName) f.name = es[0].mealName; return f; }
  const f = { id, name: titleOf(es), hall: '' };
  KS.forEach(k => { f[k] = es.reduce((a, e) => a + num(e[k]), 0); }); f.kcal = Math.round(f.kcal);
  const w = es.reduce((a, e) => a + (num(e.health) > 0 ? Math.max(num(e.kcal), 25) : 0), 0);
  f.health = w ? Math.round(es.reduce((a, e) => a + (num(e.health) > 0 ? num(e.health) * Math.max(num(e.kcal), 25) : 0), 0) / w) : 0;
  f.ing = es.map(e => {
    const b = e.base, q = b ? +(num(e.portion) || 1) * (num(b.qty) || 1) : (num(e.portion) || 1);
    const o = { name: e.name || 'Food', qty: +q.toFixed(2), unit: b ? b.unit : 'serving' }; KS.forEach(k => { o[k] = num(e[k]); }); return o;
  });
  return f;
}
$('#lgStar').onclick = () => {
  const es = list(); if (!es.length) return;
  const was = savedFav();
  if (was){ favs = favs.filter(f => f.id !== was.id); es.forEach(e => { delete e.mealFav; }); }
  else { const f = favOf(es); favs.push(f); es.forEach(e => { e.mealFav = f.id; }); }
  saveFavs(); saveDays(); if (typeof renderFavs === 'function') renderFavs();
  starState();
  if (!was && window.homeToast) homeToast('Saved to Favorites');
  if (window.fx) fx.tick();
};

/* ---- Edit pills ---- */
$('#lgGoalEdit').onclick = () => { if (window.openCalSheet) openCalSheet(); };
$('#lgMealEdit').onclick = () => editMeal();
/* anything edited on top (a food, the calorie goal) redraws this page when it closes */
['#miDlg', '#sxEdit'].forEach(s => { const x = $(s); if (x) x.addEventListener('close', () => { if (D.open && cur) setTimeout(() => draw(false)); }); });

/* ---- "..." menu ---- */
function menu(on){ MENU.hidden = !on; $('#lgMore').setAttribute('aria-expanded', String(on)); }
$('#lgMore').onclick = ev => { ev.stopPropagation(); menu(MENU.hidden); };
D.addEventListener('click', ev => { if (!MENU.hidden && !MENU.contains(ev.target)) menu(false); });
MENU.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
  menu(false);
  ({ name: editMeal, time: editTime, nums: editNums, del: askDelete })[b.dataset.act]();
});

/* one small sheet (#lgSh) for the menu's editors */
function sheet(title, body, btns){
  $('#lgShT').textContent = title;
  const b = $('#lgShBody'); b.innerHTML = ''; if (body) b.append(body);
  const f = $('#lgShBtns'); f.innerHTML = '';
  btns.forEach(([t, cls, fn]) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn wide ' + cls; x.textContent = t; x.onclick = () => { if (fn() !== false) SH.close(); }; f.append(x); });
  f.classList.toggle('one', btns.length === 1);
  if (!SH.open) SH.showModal();
}
const elx = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
function persist(){ saveDays(); if (typeof render === 'function') render(); if (typeof renderCal === 'function') try { renderCal(); } catch (e) {} draw(false); }

/* Name & ingredients: the meal's name, and each food opens the app's food editor. One food goes straight to it. */
function editMeal(){
  const es = list(); if (!es.length) return;
  if (es.length === 1 && !es[0].mealName && typeof openEdit === 'function'){ openEdit(es[0].id, null, null, cur.dk); return; }
  const box = elx('div', 'lg-ed');
  const f = elx('div', 'field'), lb = elx('label', '', 'Meal name'), inp = elx('input');
  lb.htmlFor = 'lgName'; inp.id = 'lgName'; inp.type = 'text'; inp.maxLength = 60; inp.placeholder = titleOf(es.map(e => ({ ...e, mealName: '' }))); inp.value = es[0].mealName || '';
  f.append(lb, inp); box.append(f);
  const rows = elx('div', 'lg-edlist');
  es.forEach(e => {
    const r = elx('button', 'lg-edrow', `${pic(e)}<span class="lg-fi"><strong>${esc(e.name || 'Food')}</strong><small>${esc([amount(e), `${fmt(num(e.kcal))} kcal`].filter(Boolean).join(' · '))}</small></span>${ico('pencil')}`);
    r.type = 'button'; r.setAttribute('aria-label', `Edit ${e.name || 'food'}`);
    r.onclick = () => { saveName(inp.value); SH.close(); if (typeof openEdit === 'function') openEdit(e.id, null, null, cur.dk); };
    rows.append(r);
  });
  box.append(rows);
  sheet('Name & ingredients', box, [['Done', 'primary', () => { saveName(inp.value); }]]);
}
function saveName(v){
  v = String(v || '').trim().slice(0, 60);
  list().forEach(e => { if (v) e.mealName = v; else delete e.mealName; }); persist();
}

/* Date & time: the same Date, Time and meal-type boxes as the My meal sheet. Moves the foods to the new day. */
function editTime(){
  const es = list(); if (!es.length) return;
  const at = new Date(atOf(es)), loc = new Date(at.getTime() - at.getTimezoneOffset() * 60000).toISOString();
  const meal0 = typeof mealOf === 'function' ? mealOf(es[0]) : (es[0].meal || mealFor(at));
  const box = elx('div', '', `<div class="tdrow"><div class="field"><label for="lgDate">Date</label><input type="date" id="lgDate"></div><div class="field"><label for="lgTime">Time</label><input type="time" id="lgTime"></div></div>
    <div class="seg mealseg ms-meals" role="radiogroup" aria-label="Meal">${['Breakfast', 'Lunch', 'Dinner', 'Snack'].map(m => `<label><input type="radio" name="lgMeal" value="${m}"${m === meal0 ? ' checked' : ''}><span>${m}</span></label>`).join('')}</div>`);
  box.querySelector('#lgDate').value = loc.slice(0, 10); box.querySelector('#lgTime').value = loc.slice(11, 16);
  sheet('When did you eat?', box, [['Done', 'primary', () => {
    const dv = /^(\d{4})-(\d{2})-(\d{2})$/.exec($('#lgDate').value), tv = /^(\d{1,2}):(\d{2})/.exec($('#lgTime').value);
    const meal = (SH.querySelector('input[name=lgMeal]:checked') || {}).value || meal0;
    let n = dv && tv ? new Date(+dv[1], +dv[2] - 1, +dv[3], +tv[1], +tv[2]) : at; if (isNaN(n)) n = at; if (n > new Date()) n = new Date();
    const nk = dayKey(n), items = list();
    if (nk !== cur.dk){
      const src = days[cur.dk]; src.entries = src.entries.filter(e => !cur.ids.includes(e.id));
      (days[nk] ||= { entries: [], water: 0, adds: [] }).entries.push(...items); cur.dk = nk;
    }
    items.forEach(e => { e.at = n.getTime(); e.meal = meal; });
    persist();
  }]]);
}

/* Calories & macros: the meal's totals as the user's own numbers (spread over its foods by their share). */
function editNums(){
  const es = list(); if (!es.length) return;
  const LB = { kcal: 'Calories', c: 'Carbs (g)', f: 'Fat (g)', p: 'Protein (g)', fiber: 'Fiber (g)' };
  const tot = k => es.reduce((a, e) => a + num(e[k]), 0);
  const box = elx('div', 'lg-nums');
  NK.forEach(k => {
    const f = elx('div', 'field'), l = elx('label', '', LB[k]), i = elx('input');
    l.htmlFor = 'lgN' + k; i.id = 'lgN' + k; i.type = 'number'; i.inputMode = 'decimal'; i.min = 0; i.step = k === 'kcal' ? 1 : 0.1;
    i.value = k === 'kcal' ? Math.round(tot(k)) : Math.round(tot(k) * 10) / 10;
    f.append(l, i); box.append(f);
  });
  sheet('Calories & macros', box, [['Save', 'primary', () => {
    NK.forEach(k => {
      const v = Math.max(0, num($('#lgN' + k).value)), old = tot(k);
      es.forEach((e, i) => {
        const share = old > 0 ? num(e[k]) / old : (i === 0 ? 1 : 0), nv = v * share;
        e[k] = k === 'kcal' ? Math.round(nv) : Math.round(nv * 10) / 10;
      });
    });
    es.forEach(e => { e.own = true; delete e.est; });
    persist();
  }]]);
}

/* Delete meal: one confirm, then remove the foods and close the page. */
function askDelete(){
  sheet('Delete this meal?', null, [['Cancel', 'lg-keep', () => {}], ['Delete', 'lg-delbtn', () => {
    const k = cur.dk; days[k].entries = (days[k].entries || []).filter(e => !cur.ids.includes(e.id));
    saveDays(); if (typeof render === 'function') render();
    SH.close(); close(); return false;
  }]]);
}
})();
