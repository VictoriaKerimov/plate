/* ---------- Start ---------- */
(function init(){
  /* The AI coach was removed: clear anything it left on this device (chat, reminders, usage count, settings). */
  ['plate.chat', 'plate.unread', 'plate.nudges', 'plate.usage'].forEach(k => localStorage.removeItem(k));
  if (profile && ('coach' in profile || 'coachName' in profile)){ delete profile.coach; delete profile.coachName; store.set('plate.profile', profile); }
  migrateWater();
  fillWhere();
  setMeal(mealFor(new Date()));
  if (!profile) openSetup();
  else { applyTheme(profile.theme, profile.light); render(); }
})();
document.addEventListener('visibilitychange', () => { if (!document.hidden) guessHall(); });
