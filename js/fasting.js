/* ---------- Intermittent fasting ----------
   profile.food.fast = { start, end }   eating window in hours (8.5 = 8:30 AM); end < start means it crosses midnight
   profile.food.fastDay = { day, pause } or { day, open, until }   today-only changes, ignored on any other day
   Logging is never blocked or warned about. There is no fasting score or streak. */
const hourText = h => { const d = new Date(); d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: h % 1 ? '2-digit' : undefined }); };
const toTime = h => `${pad(Math.floor(h))}:${pad(Math.round((h % 1) * 60))}`;
const fromTime = s => { const [a, b] = String(s || '').split(':').map(Number); return Number.isFinite(a) ? a + (b || 0) / 60 : null; };
const MIN = 60000;

function fastCfg(){ const w = profile && profile.food && profile.food.fast; return w && w.start != null && w.end != null && w.start !== w.end ? w : null; }
function fastOverride(t){ const o = profile && profile.food && profile.food.fastDay; return o && o.day === dayKey(new Date(t)) ? o : null; }
function schedEating(t){
  const w = fastCfg(), d = new Date(t), h = d.getHours() + d.getMinutes() / 60;
  return w.start < w.end ? (h >= w.start && h < w.end) : (h >= w.start || h < w.end);
}
function eatingAt(t){
  if (schedEating(t)) return true;
  const o = fastOverride(t);
  return !!(o && o.open && t >= o.open && t < o.until);
}
/* true while fasting, false in the eating window, null when fasting is off or paused today */
function inFastingWindow(date = new Date()){
  if (!fastCfg()) return null;
  const o = fastOverride(+date); if (o && o.pause) return null;
  return !eatingAt(+date);
}
/* Current period with its start and end, found by stepping a minute at a time (handles midnight and today-only changes). */
function fastState(now = Date.now()){
  if (!fastCfg()) return null;
  const o = fastOverride(now); if (o && o.pause) return { paused: true };
  const t0 = Math.floor(now / MIN) * MIN, eating = eatingAt(t0);
  let end = t0 + MIN; while (end < t0 + 2 * 864e5 && eatingAt(end) === eating) end += MIN;
  let start = t0; while (start > t0 - 2 * 864e5 && eatingAt(start - MIN) === eating) start -= MIN;
  return { fasting: !eating, start, end, progress: Math.max(0, Math.min(1, (now - start) / (end - start))) };
}
function saveFast(patch){
  profile.food = Object.assign({}, profile.food || {}, patch);
  store.set('plate.profile', profile); render();
}
/* "End fast early": eating starts now and runs to the next scheduled close, but not past midnight. */
function openEarly(){
  const now = Date.now(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
  let t = Math.ceil(now / MIN) * MIN; while (t < +mid && !(schedEating(t - MIN) && !schedEating(t))) t += MIN;
  saveFast({ fastDay: { day: dayKey(), open: Math.floor(now / MIN) * MIN, until: Math.min(t, +mid) } });
}

/* ---------- Home clock: 24-hour dial, midnight at the top, clockwise ---------- */
const FC_R = 24, FC_C = 30;   // radius and centre in a 60 x 60 viewBox
const ang = h => (h / 24) * 2 * Math.PI;
const pt = h => [FC_C + FC_R * Math.sin(ang(h)), FC_C - FC_R * Math.cos(ang(h))].map(v => v.toFixed(2));
function arcPath(a, b){
  const span = ((b - a) % 24 + 24) % 24 || 24;
  if (span >= 23.99) return `M${FC_C} ${FC_C - FC_R}A${FC_R} ${FC_R} 0 1 1 ${FC_C - 0.01} ${FC_C - FC_R}`;
  const [x1, y1] = pt(a), [x2, y2] = pt(a + span);
  return `M${x1} ${y1}A${FC_R} ${FC_R} 0 ${span > 12 ? 1 : 0} 1 ${x2} ${y2}`;
}
const hrs = d => d.getHours() + d.getMinutes() / 60;
const clockTime = d => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AaPp]\.?\s?[Mm]\.?/, '').trim();
function renderFast(){
  const box = $('#fastClock'); if (!box || !profile) return;
  const w = fastCfg(), s = fastState();
  if (!w || !s || s.paused){ box.hidden = true; return; }
  const now = new Date(), [dx, dy] = pt(hrs(now)), o = fastOverride(+now);
  const early = o && o.open ? `<path d="${arcPath(hrs(new Date(o.open)), hrs(new Date(o.until - 1)) + 1 / 60)}" class="fc-arc"/>` : '';
  const label = `Fasting clock: ${s.fasting ? 'fasting' : 'eating'}, ${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  box.hidden = false; box.setAttribute('aria-label', label + '. Change fasting window.');
  box.innerHTML = `<svg viewBox="0 0 60 60" role="img" aria-labelledby="fcT"><title id="fcT">${label}</title>`
    + `<circle cx="${FC_C}" cy="${FC_C}" r="${FC_R}" class="fc-ring"/>`
    + `<path d="${arcPath(w.start, w.end)}" class="fc-arc"/>${early}`
    + `<circle cx="${dx}" cy="${dy}" r="3.6" class="fc-dot"/>`
    + `<text x="${FC_C}" y="${FC_C}" class="fc-t">${clockTime(now)}</text></svg>`;
}
let noteTimer = null;
function fastLoggedNote(){
  if (inFastingWindow() !== true) return;
  const n = $('#fastNote'); n.hidden = false; n.textContent = 'Logged outside your window';
  clearTimeout(noteTimer); noteTimer = setTimeout(() => { n.hidden = true; }, 6000);
}

/* ---------- Window sheet (Home clock and Settings) ---------- */
function drawFastSheet(){
  const w = fastCfg(), on = !!w, o = fastOverride(Date.now()), s = fastState();
  $('#fOn').checked = on; $('#fBody').hidden = !on;
  if (w){ $('#fStart').value = toTime(w.start); $('#fEnd').value = toTime(w.end); }
  const at = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('#fNow').textContent = !s ? '' : s.paused ? 'Paused for today. The clock comes back tomorrow.' : s.fasting ? `Fasting until ${at(s.end)}.` : `Eating window open until ${at(s.end)}.`;
  $('#fEarly').hidden = !s || s.paused || !s.fasting;
  $('#fPause').textContent = o && o.pause ? 'Resume today' : 'Pause for today';
  $('#fReset').hidden = !(o && o.open);
  fastSummary();
}
function fastSummary(){ const w = fastCfg(), el = $('#sFastSum'); if (el) el.textContent = w ? `Eat ${hourText(w.start)} to ${hourText(w.end)}` : 'Off'; }
function openFastSheet(){ drawFastSheet(); $('#fastDlg').showModal(); }
(function(){
  if (!$('#fastDlg')) return;
  $('#fastClock').onclick = openFastSheet;
  $('#fastClock').onkeydown = e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openFastSheet(); } };
  $('#sFastBtn').onclick = openFastSheet;
  $('#openSettings').addEventListener('click', fastSummary);
  $('#fastClose').onclick = () => $('#fastDlg').close();
  $('#fOn').onchange = e => { saveFast(e.target.checked ? { fast: { start: 12, end: 20 }, fastDay: null } : { fast: null, fastDay: null }); drawFastSheet(); };
  const custom = () => {
    const a = fromTime($('#fStart').value), b = fromTime($('#fEnd').value);
    if (a == null || b == null) return;
    if (a === b){ $('#fErr').textContent = 'Start and end need to be different times.'; return; }
    $('#fErr').textContent = ''; saveFast({ fast: { start: a, end: b } }); drawFastSheet();
  };
  $('#fStart').onchange = custom; $('#fEnd').onchange = custom;
  $('#fEarly').onclick = () => { openEarly(); drawFastSheet(); };
  $('#fReset').onclick = () => { saveFast({ fastDay: null }); drawFastSheet(); };
  $('#fPause').onclick = () => { const o = fastOverride(Date.now()); saveFast({ fastDay: o && o.pause ? null : { day: dayKey(), pause: true } }); drawFastSheet(); };
  /* Move the dot and time once a minute, on the minute. */
  const tick = () => { if (!document.hidden) renderFast(); setTimeout(tick, MIN - Date.now() % MIN + 50); };
  setTimeout(tick, MIN - Date.now() % MIN + 50);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderFast(); });
})();
