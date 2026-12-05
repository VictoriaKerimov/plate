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

  /* Hold the page dots (~250ms) to scrub: pages follow the finger at 3x its distance, snap on release.
     While scrubbing the screen is locked to sideways movement; every exit path unlocks it. */
  const dotBox = document.querySelector('.pgdots'), HOLD = 250, GAIN = 3;
  let hold = null, scrub = null, ate = false;
  const pageOf = id => document.querySelector(`.tab[data-tab="${id}"]`);
  function startScrub(e){
    hold = null;
    scrub = { id: e.pointerId, x0: e.clientX, i0: ORDER.indexOf(cur), w: Math.min(innerWidth, 460) };
    try { dotBox.setPointerCapture(e.pointerId); } catch {}
    document.body.classList.add('scrubbing');
  }
  function moveScrub(e){
    if (!scrub || e.pointerId !== scrub.id) return;
    const p = Math.max(0, Math.min(ORDER.length - 1, scrub.i0 + GAIN * (e.clientX - scrub.x0) / scrub.w));
    const i = Math.round(p);
    if (ORDER[i] !== cur) go(ORDER[i]);
    /* The page leans toward the next one as the finger moves, then snaps on release. */
    pageOf(cur).style.transform = `translateX(${((i - p) * scrub.w * 0.6).toFixed(1)}px)`;
  }
  function endScrub(){
    clearTimeout(hold); hold = null;
    if (!scrub) return;
    const page = pageOf(cur);
    if (page){ page.style.transition = 'transform .18s ease-out'; page.style.transform = ''; setTimeout(() => { page.style.transition = ''; }, 200); }
    try { dotBox.releasePointerCapture(scrub.id); } catch {}
    scrub = null; ate = true; setTimeout(() => { ate = false; }, 350);
    document.body.classList.remove('scrubbing');
  }
  dotBox.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    clearTimeout(hold);
    hold = setTimeout(() => startScrub(e), HOLD);
  });
  dotBox.addEventListener('pointermove', e => {
    if (scrub) return moveScrub(e);
    /* Moving off before the hold completes is not a hold. */
    if (hold && e.pointerType !== 'mouse' && Math.abs(e.movementX || 0) > 12){ clearTimeout(hold); hold = null; }
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => dotBox.addEventListener(t, endScrub));
  addEventListener('pointerup', endScrub); addEventListener('pointercancel', endScrub);
  addEventListener('touchend', endScrub); addEventListener('touchcancel', endScrub);
  addEventListener('blur', endScrub);
  document.addEventListener('visibilitychange', endScrub);
  /* A finished scrub must not also count as a tap on the dot under the finger. */
  dotBox.addEventListener('click', e => { if (ate){ e.stopPropagation(); e.preventDefault(); } }, true);
  /* iOS: block page scrolling only while scrubbing. */
  document.addEventListener('touchmove', e => { if (scrub) e.preventDefault(); }, { passive: false });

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
