/* ---------- Bottom tab bar and the log sheet ---------- */
(function(){
  const tabs = document.querySelectorAll('.tab'), btns = document.querySelectorAll('.tabbar .tb[data-go]');
  const dots = document.querySelectorAll('.pgdots [data-go]'), ORDER = ['meals', 'work', 'home', 'data'], ind = document.querySelector('.tb-ind');
  let cur = 'home';
  /* The filled circle slides to the selected tab. */
  function moveInd(){
    const b = document.querySelector('.tabbar .tb.on'), bar = document.querySelector('.tabbar');
    if (!b || !ind) return;
    const r = b.getBoundingClientRect(), rb = bar.getBoundingClientRect();
    ind.style.transform = `translateX(${r.left - rb.left + r.width / 2}px)`;
  }
  function go(id){
    const from = ORDER.indexOf(cur), to = ORDER.indexOf(id);
    tabs.forEach(t => t.hidden = t.dataset.tab !== id);
    document.body.dataset.tab = id;
    /* A day picked in the week strip applies on Home and Data only. */
    if ((id === 'meals' || id === 'work') && activeDay){ activeDay = null; if (profile) render(); }
    dots.forEach(d => { const on = d.dataset.go === id; d.classList.toggle('on', on); on ? d.setAttribute('aria-current', 'page') : d.removeAttribute('aria-current'); });
    btns.forEach(b => { const on = b.dataset.go === id; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    moveInd();
    if (id !== cur){
      window.scrollTo(0, 0);
      const page = document.querySelector(`.tab[data-tab="${id}"]`);
      page.classList.remove('in-l', 'in-r'); void page.offsetWidth; page.classList.add(to > from ? 'in-r' : 'in-l');
    }
    cur = id;
    if (id === 'data' && typeof renderCal === 'function') renderCal();
  }
  window.goTab = go;
  document.body.dataset.tab = 'home';
  btns.forEach(b => b.onclick = () => go(b.dataset.go));
  dots.forEach(d => d.onclick = () => go(d.dataset.go));
  addEventListener('resize', moveInd);
  requestAnimationFrame(() => { moveInd(); requestAnimationFrame(() => ind && ind.classList.add('ready')); });

  /* Swipe sideways on the page to move between tabs, in bar order, with no wrap-around.
     Skipped when the swipe starts on something that already uses sideways gestures. */
  const SKIP = '.pgdots, .wk-days, .lgrip, input, select, textarea, .tabbar, dialog, .pet';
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
    const i = ORDER.indexOf(cur) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < ORDER.length) go(ORDER[i]);
  }, { passive: true });
  main.addEventListener('touchcancel', () => { sx = null; }, { passive: true });

  /* The logging sheet (Describe / photo). The corner + opens the quick menu (home.js), which leads here. */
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

  /* Re-check the pet's mood now and then (hungry depends on the clock). */
  setInterval(() => { if (profile && !document.hidden) render(); }, 300000);
})();
