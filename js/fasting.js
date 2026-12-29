/* ---------- Intermittent fasting: fasts the user starts and ends ----------
   profile.food.fasting = { on, hours, daily }   hours = default goal length from setup (12 when blank)
     daily = { on, start:'21:00', end:'07:00', since }   optional nightly window, may cross midnight
   plate.fastNow = { start, goal, daily?, until?, auto? }   the fast running now (ms timestamp, goal in hours);
     auto = started by the nightly window and not edited, so it follows changes to the window
   plate.fasts = [{ start, end, goal, daily? }]      every finished fast, kept on the device for Trends (phase 3)
   plate.fastDaily = { last, skip:[] }               last window handled, and windows the user skipped
   No streak, score or warning. Logging food is always allowed. */
const FAST_KEY = 'plate.fastNow', FASTS_KEY = 'plate.fasts', DAILY_KEY = 'plate.fastDaily';
function fastSettings(){
  const f = (profile && profile.food) || {};
  if (f.fasting) return f.fasting;
  /* An eating window saved by the earlier setup flow becomes "on", with its fasting hours as the goal. */
  if (f.fast && f.fast.start != null && f.fast.end != null) return { on: true, hours: Math.round(((f.fast.start - f.fast.end) % 24 + 24) % 24) || 12 };
  return { on: false, hours: 12 };
}
const fastOn = () => !!fastSettings().on;
const fastHours = () => Math.max(1, Math.min(72, +fastSettings().hours || 12));
function curFast(){ const f = store.get(FAST_KEY, null); return f && f.start > 0 ? f : null; }
const fastRunning = () => fastOn() && !!curFast();
function startFast(goal, start){ store.set(FAST_KEY, { start: start || Date.now(), goal: goal || fastHours() }); render(); }
function saveDoneFast(x){ const all = store.get(FASTS_KEY, []); all.push(x); store.set(FASTS_KEY, all.slice(-500)); }
/* at: when the fast ended (a meal's logged time when eating ends it); now by default. */
function endFast(at){
  const f = curFast(); if (!f) return;
  const end = at > f.start && at <= Date.now() ? at : Date.now();
  const x = Object.assign({ start: f.start, end, goal: f.goal }, f.daily ? { daily: true } : {});
  saveDoneFast(x); store.set(FAST_KEY, null); render();
  if (typeof onFastEnded === 'function') onFastEnded(x);   // full-page animation, no confirmation step
}
function deleteFast(){ store.set(FAST_KEY, null); render(); }
/* A nightly fast keeps its end time: editing the start changes its goal, changing the goal moves its end. */
function setFastPatch(p){
  const f = curFast(); if (!f) return;
  Object.assign(f, p); delete f.auto;
  if (f.until){ if (p.start != null && p.goal == null) f.goal = Math.round((f.until - f.start) / 36e5 * 100) / 100; else if (p.goal != null) f.until = f.start + f.goal * 36e5; }
  store.set(FAST_KEY, f); render();
}
function storeFastSettings(s){ profile.food = Object.assign({}, profile.food || {}, { fasting: Object.assign({}, fastSettings(), s) }); delete profile.food.fast; store.set('plate.profile', profile); }
function saveFastSettings(s){ storeFastSettings(s); syncDailyFast(); render(); }
/* The nightly window was switched or its times changed. When it is already that time of night, tonight's fast shows at
   once and follows the new times. One the user ended tonight only comes back when they switch the window on again. */
function saveFastWindow(on, start, end){
  const old = fastSettings().daily, turnedOn = on && !(old && old.on), now = Date.now(), f = curFast();
  const followed = !!(on && f && f.auto);
  if (followed) store.set(FAST_KEY, null);
  storeFastSettings({ daily: Object.assign(dailyPatch(old, on, start, end), { since: on ? now : null }) });
  const x = tonightWin(now);
  if (x && x.start <= now){
    const st = store.get(DAILY_KEY, {}), ended = store.get(FASTS_KEY, []).some(d => d.end > x.start && d.end <= now);
    st.last = turnedOn || followed || !ended ? Math.min(st.last || 0, x.start - 1) : Math.max(st.last || 0, x.start);
    store.set(DAILY_KEY, st);
  }
  syncDailyFast(now); render();
}

/* New daily settings. `since` is when the window was switched on or changed, so nights that ended before that are never filled in. */
function dailyPatch(old, on, start, end){ old = old || {}; return { on: !!on, start: start || old.start || '21:00', end: end || old.end || '07:00', since: on ? (old.on && old.since ? old.since : Date.now()) : null }; }

/* ---------- Daily night window ----------
   Worked out from timestamps every time, so a closed app still shows the right fast when opened. */
const hhmm = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? [+m[1], +m[2]] : null; };
function dailyWin(){
  const d = fastSettings().daily, a = d && hhmm(d.start), b = d && hhmm(d.end);
  return fastOn() && d && d.on && a && b && (a[0] !== b[0] || a[1] !== b[1]) ? { a, b, since: d.since || 0 } : null;
}
/* The window that starts on the day `off` days from the day of `now`. */
function winOn(w, now, off){
  const d = new Date(now), y = d.getFullYear(), m = d.getMonth(), day = d.getDate() + off;
  const start = new Date(y, m, day, w.a[0], w.a[1]).getTime();
  const cross = w.b[0] * 60 + w.b[1] <= w.a[0] * 60 + w.a[1];
  return { start, end: new Date(y, m, day + (cross ? 1 : 0), w.b[0], w.b[1]).getTime() };
}
/* "Tonight": the window running now, otherwise the next one to start. */
function tonightWin(now = Date.now()){
  const w = dailyWin(); if (!w) return null;
  for (let k = -1; k <= 1; k++){ const x = winOn(w, now, k); if (now < x.end) return x; }
  return winOn(w, now, 2);
}
function nextNightStart(now = Date.now()){
  const w = dailyWin(); if (!w) return null;
  const skip = store.get(DAILY_KEY, {}).skip || [];
  for (let k = 0; k <= 2; k++){ const x = winOn(w, now, k); if (x.start > now && !skip.includes(x.start)) return x.start; }
  return null;
}
const skippedTonight = () => { const t = tonightWin(); return !!t && (store.get(DAILY_KEY, {}).skip || []).includes(t.start); };
function skipTonight(undo){
  const t = tonightWin(); if (!t) return;
  const st = store.get(DAILY_KEY, {}); let skip = (st.skip || []).filter(s => s > Date.now() - 3 * 864e5 && s !== t.start);
  if (!undo){
    skip.push(t.start);
    const f = curFast(); if (f && f.daily) store.set(FAST_KEY, null);
  } else if (t.start <= Date.now() && (st.last || 0) >= t.start && !curFast()){
    st.last = t.start - 1;   // tonight's window is already running: let it start now
  }
  st.skip = skip; store.set(DAILY_KEY, st); syncDailyFast(); render();
}
/* Starts tonight's fast at the window's start and ends it at the window's end.
   A manual fast that is already running is kept, never doubled. Returns true when something changed. */
function syncDailyFast(now = Date.now()){
  const w = dailyWin(); let f = curFast(), changed = false;
  if (f && f.daily && f.until && now >= f.until){
    saveDoneFast({ start: f.start, end: f.until, goal: f.goal, daily: true }); store.set(FAST_KEY, null); f = null; changed = true;
  }
  if (!w) return changed;
  const st = store.get(DAILY_KEY, {}), skip = st.skip || [], done = store.get(FASTS_KEY, []);
  let last = st.last || 0;
  for (let k = -14; k <= 0; k++){
    const x = winOn(w, now, k);
    if (x.end <= w.since || x.start <= last || x.start > now) continue;   // switched on mid-window: tonight still counts
    last = x.start;
    if (skip.includes(x.start)) continue;
    if (now >= x.end){
      /* The whole window passed while the app was closed: save it, unless another fast already covered it. */
      if (!done.some(d => d.start <= x.start && x.start < d.end) && !(f && f.start <= x.start)){ saveDoneFast({ start: x.start, end: x.end, goal: Math.round((x.end - x.start) / 36e5 * 100) / 100, daily: true }); changed = true; }
    } else if (!f){
      /* From the window's start, or from the end of a fast already finished tonight, so no hour counts twice. */
      const from = done.reduce((t, d) => d.end <= now ? Math.max(t, d.end) : t, x.start);
      f = { start: from, goal: Math.round((x.end - from) / 36e5 * 100) / 100, until: x.end, daily: true, auto: true };
      store.set(FAST_KEY, f); changed = true;
    }
  }
  if (last !== (st.last || 0)){ st.last = last; st.skip = skip.filter(s => s > now - 3 * 864e5); store.set(DAILY_KEY, st); }
  return changed;
}
setInterval(() => { if (!document.hidden && typeof profile !== 'undefined' && profile && syncDailyFast()) render(); }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && typeof profile !== 'undefined' && profile && syncDailyFast()) render(); });
/* Kept for the pet: true while a fast is running, false when fasting is on but not running, null when off. */
function inFastingWindow(){ return fastOn() ? !!curFast() : null; }
function fastToGoal(now = Date.now()){ const f = curFast(); return f ? f.start + f.goal * 36e5 - now : null; }

const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v, i) => i ? pad(v) : String(v).padStart(2, '0')).join(':'); };
const clockText = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
/* "Sat, 2:31 PM" (spec example): always the short weekday, so Started and Goal read the same way. */
const whenText = t => { const d = new Date(t); return d.toLocaleDateString([], { weekday: 'short' }) + ', ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
/* "16h", or "15h 44m" when a fast's end time was edited to a part hour. */
const goalText = h => { const m = Math.round(h * 60); return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`; };
/* Fast length chips (spec: 12h, 16h, 18h and Custom). Custom takes a number of hours; blank means 12h. */
const FAST_CHIPS = [12, 16, 18];
