/* ---------- Start ---------- */
(function init(){
  fillWhere();
  setMeal(mealFor(new Date()));
  if (!profile) openSetup();
  else { applyTheme(profile.theme, profile.light); render(); }
})();
renderLimit(); nudgeCheck(); setInterval(nudgeCheck, 600000);
document.addEventListener('visibilitychange', () => { if (!document.hidden){ renderLimit(); nudgeCheck(); guessHall(); } });
