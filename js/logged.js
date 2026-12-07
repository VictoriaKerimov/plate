/* ---------- Logged summary screen (spec 8d) ----------
   After a meal is logged (meal summary Log, a dining hall visit, a favourite), a full page slides up: the pet plays one
   happy reaction with a short line, the meal's kcal counts up with a meal-type and time chip, then Today (ring, left
   or over by), Macros (this meal and today's totals) and the foods. When the meal (over 25 kcal) was eaten inside the
   running fast, an "End your fast?" card replaces Done with End fast and Keep fasting (spec 4, Eating ends the fast).
   Done or dragging down closes it. Not shown for edits, water, weight, workouts or deletes. */
(function(){
const D = $('#lgDlg'), SC = $('#lgScroll');
const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = n => Math.round(n).toLocaleString();
const LINES = ['Yum!', 'Good choice!', 'Tasty!', 'Nice one!', 'Mmm!'];
const MAC = [['c', 'Carbs', '#f5c542'], ['f', 'Fat', '#5b9bf0'], ['p', 'Protein', '#4cc28a']];
const R = 52, C = 2 * Math.PI * R;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let fastAt = 0, timers = [];

function pic(e){
  const src = window.FoodDB && e.fid ? FoodDB.picture(e.fid, e.cat) : '';
  return `<div class="mi-pic">${src ? `<img src="${src}" alt="">` : ico('dining')}</div>`;
}
function amount(e){
  if (e.base && e.base.unit){ const q = +(num(e.portion) || 1) * (num(e.base.qty) || 1); return `${+q.toFixed(2)} ${e.base.unit}`; }
  return e.amount || '';
}
function countUp(el, to, ms){
  if (reduce() || !to){ el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / ms), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = fmt(v); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* entries: the foods just logged (already saved). */
function showLogged(entries){
  if (!entries || !entries.length || typeof profile === 'undefined' || !profile) return;
  timers.forEach(clearTimeout); timers = [];
  const kcal = entries.reduce((a, e) => a + num(e.kcal), 0);
  const ts = entries.map(e => num(e.at) || num(e.id)).filter(t => t > 1e12 && t < 1e13), at = ts.length ? Math.max(...ts) : Date.now();
  const meal = entries[0].meal || mealFor(new Date(at));
  $('#lgChip').textContent = `${meal} · ${new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

  /* Today: the day the meal was logged to (today, normally) */
  const dk = dayKey(new Date(at)), d = days[dk] || { entries: [] };
  const sum = { kcal: 0, p: 0, c: 0, f: 0 }; (d.entries || []).forEach(e => { for (const k in sum) sum[k] += num(e[k]); });
  const G = dayGoal(d, dk), goal = G.goal, left = G.nogoal ? 0 : goal - sum.kcal;
  /* A "No goal" cheat day: the day's calories, no goal. */
  $('#lgLeft').innerHTML = G.nogoal ? `<b>${fmt(sum.kcal)}</b> today` : left >= 0 ? `<b>${fmt(left)}</b> left` : `over by <b>${fmt(-left)}</b>`;
  $('#lgLeft').classList.toggle('over', left < 0);
  $('#lgOf').textContent = G.nogoal ? 'Cheat day' : `of ${fmt(goal)} kcal`;
  $('#lgRing').innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${R}" class="lg-trk"/><circle cx="60" cy="60" r="${R}" class="lg-arc" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${C.toFixed(2)}"/></svg>`;
  const frac = G.nogoal ? 0 : Math.max(0, Math.min(1, sum.kcal / goal));

  const T = macroGoals(goal), m = { p: 0, c: 0, f: 0 }; entries.forEach(e => { for (const k in m) m[k] += num(e[k]); });
  $('#lgMacs').innerHTML = MAC.map(([k, n, col]) => `<div class="lg-mac"><div class="lg-mrow"><span>${n}</span><span><b>${fmt(m[k])} g</b><small> · ${fmt(sum[k])}${G.nogoal ? '' : ` of ${fmt(T[k])}`} g today</small></span></div><i><b data-w="${G.nogoal ? 0 : Math.min(100, sum[k] / (T[k] || 1) * 100).toFixed(1)}" style="background:${col}"></b></i></div>`).join('');
  $('#lgFoods').innerHTML = entries.map(e => `<div class="lg-food">${pic(e)}<div class="lg-fi"><strong>${esc(e.name || 'Food')}</strong><small>${esc(amount(e))}</small></div><span class="lg-fk">${fmt(num(e.kcal))}<small> kcal</small></span></div>`).join('');

  /* Eating ends the fast: more than 25 kcal, eaten after the fast started and not in the future. One prompt. */
  const f = typeof fastRunning === 'function' && fastRunning() ? curFast() : null;
  fastAt = f && kcal > 25 && at > f.start && at <= Date.now() + 6e4 ? Math.min(at, Date.now()) : 0;
  $('#lgFast').hidden = !fastAt;
  if (fastAt) $('#lgFastTxt').textContent = `You fasted ${durTxt(fastAt - f.start)} before this meal.`;
  $('#lgDone').hidden = !!fastAt; $('#lgFastBtns').hidden = !fastAt;

  /* motion: cards slide up 60ms apart, the number counts up, the ring fills and the bars grow */
  D.classList.toggle('still', reduce());
  D.style.transform = ''; SC.scrollTop = 0;
  const cards = [...D.querySelectorAll('.lg-in')].filter(c => !c.hidden);
  cards.forEach(c => c.classList.remove('go'));
  $('#lgKcal').textContent = reduce() ? fmt(kcal) : '0';
  if (!D.open) D.showModal();
  if (window.fx) fx.chime();
  if (window.petOnce) petOnce($('#lgPet'), $('#lgBubBox'), $('#lgBub'), LINES[Math.floor(Math.random() * LINES.length)]);
  const go = () => {
    cards.forEach((c, i) => timers.push(setTimeout(() => c.classList.add('go'), reduce() ? 0 : 80 + i * 60)));
    timers.push(setTimeout(() => {
      countUp($('#lgKcal'), kcal, 700);
      const arc = D.querySelector('.lg-arc'); if (arc) arc.style.strokeDashoffset = (C * (1 - frac)).toFixed(2);
      D.querySelectorAll('.lg-mac i b').forEach(b => { b.style.width = b.dataset.w + '%'; });
    }, reduce() ? 0 : 160));
  };
  requestAnimationFrame(() => requestAnimationFrame(go));
}
const durTxt = ms => { const mn = Math.max(0, Math.floor(ms / 6e4)); return `${Math.floor(mn / 60)}h ${mn % 60}m`; };
window.showLogged = showLogged;

function close(){ if (D.open) D.close(); }
$('#lgDone').onclick = close;
$('#lgKeep').onclick = close;
/* End fast: ends it at the meal's logged time, then the normal end-fast screen plays. */
$('#lgEnd').onclick = () => { const t = fastAt; close(); if (t && curFast()) endFast(t); };
D.addEventListener('close', () => { timers.forEach(clearTimeout); timers = []; fastAt = 0; D.style.transform = ''; });
D.addEventListener('cancel', e => { if (fastAt){ e.preventDefault(); close(); } });

/* Drag the screen down (from the top of its scroll) to close it. */
(function drag(){
  let y0 = 0, dy = 0, on = false;
  D.addEventListener('touchstart', e => { on = SC.scrollTop <= 0 && !e.target.closest('button'); y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
  D.addEventListener('touchmove', e => {
    if (!on) return; dy = e.touches[0].clientY - y0;
    if (dy > 0){ D.style.transition = 'none'; D.style.transform = `translateY(${dy}px)`; } else { on = false; D.style.transform = ''; }
  }, { passive: true });
  D.addEventListener('touchend', () => {
    if (!on) return; on = false; D.style.transition = '';
    if (dy > 120) close(); else D.style.transform = '';
  });
})();
})();
