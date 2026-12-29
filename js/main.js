/* ---------- Start ---------- */
(function init(){
  /* The AI coach was removed: clear anything it left on this device (chat, reminders, usage count, settings). */
  ['plate.chat', 'plate.unread', 'plate.nudges', 'plate.usage'].forEach(k => localStorage.removeItem(k));
  if (profile && ('coach' in profile || 'coachName' in profile)){ delete profile.coach; delete profile.coachName; store.set('plate.profile', profile); }
  migrateWater();
  fillWhere();
  setMeal(mealFor(new Date()));
  if (!profile) openSetup();
  else { applyTheme(profile.theme); if (typeof planRecalc === 'function') planRecalc(); render(); }   // the smart plan keeps the goal current
})();
document.addEventListener('visibilitychange', () => { if (!document.hidden) guessHall(); });

/* Focus rings show only while someone is using a keyboard, so a tap or an opening sheet never leaves one behind. */
addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.classList.add('kbd'); });
addEventListener('pointerdown', () => document.documentElement.classList.remove('kbd'));

/* A new day starts at 0. A home-screen app can sit in the background for days, so re-check the date whenever it
   comes back (visibilitychange, pageshow, focus) and at the next local midnight while open, and re-render Home. */
let shownDay = dayKey();
function checkNewDay(){
  if (!profile) return;
  const k = dayKey();
  const newDay = k !== shownDay;
  if (newDay || activeDay){ shownDay = k; activeDay = null; }
  render();
  /* An open Settings page (the Goal page) still shows yesterday. */
  if (newDay && window.settingsRefresh) settingsRefresh();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewDay(); });
addEventListener('pageshow', checkNewDay);
addEventListener('focus', checkNewDay);
(function atMidnight(){
  const n = new Date(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 2);
  setTimeout(() => { checkNewDay(); atMidnight(); }, next - n);
})();

/* The day's burn and goal climb with the time, so what is on screen follows every few minutes. */
setInterval(() => { if (profile && !document.hidden && !document.querySelector('dialog[open]')) checkNewDay(); }, 5 * 60000);

/* Keeps a copy of the app on the phone so it opens without internet (sw.js). */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
