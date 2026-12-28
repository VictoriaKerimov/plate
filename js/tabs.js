/* ---------- Bottom tab bar and the log sheet ---------- */
(function(){
  const tabs = document.querySelectorAll('.tab'), btns = document.querySelectorAll('.tabbar .tb[data-go]');
  const ORDER = ['home', 'data', 'work', 'meals'];   // the same order as the bar, for swiping
  let cur = 'home';
  function go(id){
    const from = ORDER.indexOf(cur), to = ORDER.indexOf(id);
    tabs.forEach(t => t.hidden = t.dataset.tab !== id);
    document.body.dataset.tab = id;
    drawHeader();
    /* Home always shows today. */
    if ((id === 'meals' || id === 'work') && activeDay){ activeDay = null; if (profile) render(); }
    btns.forEach(b => { const on = b.dataset.go === id; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    if (id !== cur){
      if (cur && window.fx) fx.tick();
      window.scrollTo(0, 0);
      const page = document.querySelector(`.tab[data-tab="${id}"]`);
      page.classList.remove('in-l', 'in-r');
      void page.offsetWidth; page.classList.add(to > from ? 'in-r' : 'in-l');
    }
    cur = id;
    if (id === 'meals') drawMealsHalls();
    if (id === 'data' && typeof renderCal === 'function') renderCal();
  }
  window.goTab = go;
  /* The Meals tab shows the dining halls and the connected meal planner. With neither, it has nothing to show and is hidden. */
  const mealsShown = () => asks() || !!(window.yumApi && yumApi.linked('planner'));
  window.syncMealsTab = () => {
    const on = mealsShown();
    document.querySelector('.tb[data-go="meals"]').hidden = !on; $('#mealsHalls').hidden = !asks();
    if (!on && cur === 'meals') go('home');
  };
  document.body.dataset.tab = 'home';
  btns.forEach(b => b.onclick = () => go(b.dataset.go));

  /* Swipe sideways on the page to move between tabs, in bar order, with no wrap-around.
     Skipped when the swipe starts on something that already uses sideways gestures. */
  const SKIP = '.lgrip, input, select, textarea, .tabbar, dialog';
  const scrollsX = el => { for (; el && el !== document.body; el = el.parentElement){ const ox = getComputedStyle(el).overflowX; if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth) return true; } return false; };
  let sx = null, sy = 0, st = 0;
  const main = document.querySelector('main');
  main.addEventListener('touchstart', e => {
    const t = e.touches[0];
    if (e.touches.length !== 1 || e.target.closest(SKIP) || scrollsX(e.target)){ sx = null; return; }
    sx = t.clientX; sy = t.clientY; st = Date.now();
  }, { passive: true });
  main.addEventListener('touchend', e => {
    if (sx == null) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - st > 800) return;
    let i = ORDER.indexOf(cur) + (dx < 0 ? 1 : -1);
    if (ORDER[i] === 'meals' && !mealsShown()) i += dx < 0 ? 1 : -1;
    if (i >= 0 && i < ORDER.length) go(ORDER[i]);
  }, { passive: true });
  main.addEventListener('touchcancel', () => { sx = null; }, { passive: true });

  /* The logging sheet (Describe / photo). The + in the bar opens the quick menu (home.js), which leads here. */
  const dlg = $('#logDlg');
  window.openLogSheet = () => {
    if (!$('#food').value && !photo) setMeal(mealFor(new Date()));
    if (!dlg.open) dlg.showModal();
  };
  $('#logClose').onclick = () => dlg.close();
  /* Close the sheet once food is actually logged, and show Home so the result is visible. */
  const commit = commitLog;
  commitLog = function(){ const r = commit.apply(this, arguments); if (dlg.open) dlg.close(); go('home'); if (typeof afterLog === 'function') afterLog(); return r; };
  const qa = quickAdd;
  quickAdd = function(){ const r = qa.apply(this, arguments); if (dlg.open) dlg.close(); go('home'); if (typeof afterLog === 'function') afterLog(); return r; };

  /* Redraw now and then, so anything that depends on the clock stays right. */
  setInterval(() => { if (profile && !document.hidden) render(); }, 300000);
})();
