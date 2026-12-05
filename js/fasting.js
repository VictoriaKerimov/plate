/* ---------- Intermittent fasting: fasts the user starts and ends ----------
   profile.food.fasting = { on, hours }     hours = default goal length from setup (12 when blank)
   plate.fastNow = { start, goal }          the fast running now (ms timestamp, goal in hours)
   plate.fasts = [{ start, end, goal }]     every finished fast, kept on the device for Trends (phase 3)
   No daily windows, no streak, score or warning. Logging food is always allowed. */
const FAST_KEY = 'plate.fastNow', FASTS_KEY = 'plate.fasts';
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
function endFast(){
  const f = curFast(); if (!f) return;
  const all = store.get(FASTS_KEY, []); all.push({ start: f.start, end: Date.now(), goal: f.goal }); store.set(FASTS_KEY, all.slice(-500));
  store.set(FAST_KEY, null); render();
}
function deleteFast(){ store.set(FAST_KEY, null); render(); }
function setFastPatch(p){ const f = curFast(); if (f){ store.set(FAST_KEY, Object.assign(f, p)); render(); } }
function saveFastSettings(s){ profile.food = Object.assign({}, profile.food || {}, { fasting: s }); delete profile.food.fast; store.set('plate.profile', profile); render(); }
/* Kept for the pet: true while a fast is running, false when fasting is on but not running, null when off. */
function inFastingWindow(){ return fastOn() ? !!curFast() : null; }
function fastToGoal(now = Date.now()){ const f = curFast(); return f ? f.start + f.goal * 36e5 - now : null; }

const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v, i) => i ? pad(v) : String(v).padStart(2, '0')).join(':'); };
const whenText = t => { const d = new Date(t), same = dayKey(d) === dayKey(); return (same ? 'Today' : d.toLocaleDateString([], { weekday: 'short' })) + ', ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const goalText = h => (Math.round(h * 10) / 10) + 'h';
