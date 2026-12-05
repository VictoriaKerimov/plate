/* ---------- Intermittent fasting ----------
   profile.food.fast = { id, start, end }   eating window in hours (8.5 = 8:30 AM); end < start means it crosses midnight
   profile.food.fastDay = { day, pause } or { day, open, until }   today-only changes, ignored on any other day
   Logging is never blocked or warned about. There is no fasting score or streak. */
const FASTS = [
  { id: '', name: 'No fasting' },
  { id: '12:12', name: '12:12', start: 8, end: 20 },
  { id: '14:10', name: '14:10', start: 9, end: 19 },
  { id: '16:8', name: '16:8', start: 12, end: 20 },
  { id: '18:6', name: '18:6', start: 12, end: 18 },
  { id: 'custom', name: 'Custom' }
];
const FAST_PRESETS = FASTS.filter(x => x.id && x.id !== 'custom');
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
const durText = ms => { const m = Math.max(1, Math.round(ms / MIN)), h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m}m`; };

/* ---------- Home pill ---------- */
function renderFast(){
  const pill = $('#fastPill'); if (!pill || !profile) return;
  const s = fastState();
  if (!s || s.paused){ pill.hidden = true; return; }
  pill.hidden = false; pill.classList.toggle('eating', !s.fasting);
  $('#fastText').textContent = s.fasting ? `Fasting, window opens in ${durText(s.end - Date.now())}` : `Eating window closes in ${durText(s.end - Date.now())}`;
  $('#fastBar').style.width = (s.progress * 100).toFixed(1) + '%';
  pill.setAttribute('aria-label', $('#fastText').textContent + '. Change fasting window.');
}
let noteTimer = null;
function fastLoggedNote(){
  if (inFastingWindow() !== true) return;
  const n = $('#fastNote'); n.hidden = false; n.textContent = 'Logged outside your window';
  clearTimeout(noteTimer); noteTimer = setTimeout(() => { n.hidden = true; }, 6000);
}

/* ---------- Window sheet (Home pill and Settings) ---------- */
function drawFastSheet(){
  const w = fastCfg(), on = !!w, o = fastOverride(Date.now()), s = fastState();
  $('#fOn').checked = on; $('#fBody').hidden = !on;
  const id = w ? (w.id === 'custom' || !FAST_PRESETS.some(p => p.id === w.id) ? 'custom' : w.id) : '';
  const box = $('#fPresets'); box.innerHTML = '';
  FASTS.filter(x => x.id).forEach(x => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'schip' + (x.id === id ? ' on' : '');
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', x.id === id);
    const t = document.createElement('span'); t.textContent = x.name; b.append(t);
    if (x.start != null){ const sm = document.createElement('small'); sm.textContent = `${hourText(x.start)} to ${hourText(x.end)}`; b.append(sm); }
    b.onclick = () => { const cur = fastCfg() || { start: 12, end: 20 }; saveFast({ fast: x.id === 'custom' ? { id: 'custom', start: cur.start, end: cur.end } : { id: x.id, start: x.start, end: x.end } }); drawFastSheet(); };
    box.append(b);
  });
  $('#fCustom').hidden = id !== 'custom';
  if (w){ $('#fStart').value = toTime(w.start); $('#fEnd').value = toTime(w.end); }
  $('#fNow').textContent = !s ? '' : s.paused ? 'Paused for today. The timer comes back tomorrow.' : s.fasting ? `Fasting until ${new Date(s.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : `Eating window open until ${new Date(s.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`;
  $('#fEarly').hidden = !s || s.paused || !s.fasting;
  $('#fPause').textContent = o && o.pause ? 'Resume today' : 'Pause for today';
  $('#fReset').hidden = !(o && o.open);
  fastSummary();
}
function fastSummary(){ const w = fastCfg(), el = $('#sFastSum'); if (el) el.textContent = w ? `${w.id === 'custom' ? 'Custom' : w.id}, eat ${hourText(w.start)} to ${hourText(w.end)}` : 'Off'; }
function openFastSheet(){ drawFastSheet(); $('#fastDlg').showModal(); }
(function(){
  if (!$('#fastDlg')) return;
  $('#fastPill').onclick = openFastSheet;
  $('#sFastBtn').onclick = openFastSheet;
  $('#openSettings').addEventListener('click', fastSummary);
  $('#fastClose').onclick = () => $('#fastDlg').close();
  $('#fOn').onchange = e => { saveFast(e.target.checked ? { fast: { id: '16:8', start: 12, end: 20 }, fastDay: null } : { fast: null, fastDay: null }); drawFastSheet(); };
  const custom = () => {
    const a = fromTime($('#fStart').value), b = fromTime($('#fEnd').value);
    if (a == null || b == null) return;
    if (a === b){ $('#fErr').textContent = 'Start and end need to be different times.'; return; }
    $('#fErr').textContent = ''; saveFast({ fast: { id: 'custom', start: a, end: b } }); drawFastSheet();
  };
  $('#fStart').onchange = custom; $('#fEnd').onchange = custom;
  $('#fEarly').onclick = () => { openEarly(); drawFastSheet(); };
  $('#fReset').onclick = () => { saveFast({ fastDay: null }); drawFastSheet(); };
  $('#fPause').onclick = () => { const o = fastOverride(Date.now()); saveFast({ fastDay: o && o.pause ? null : { day: dayKey(), pause: true } }); drawFastSheet(); };
  setInterval(() => { if (!document.hidden) renderFast(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderFast(); });
})();
