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
  /* The accent dot slides to the current page's dot. */
  function moveDot(){
    const cd = document.querySelector('.pgcur'), d = document.querySelector('.pgdots [data-go].on');
    if (cd && d) cd.style.transform = `translateX(${d.offsetLeft + d.offsetWidth / 2}px)`;
  }
  function go(id, opt){
    const from = ORDER.indexOf(cur), to = ORDER.indexOf(id);
    tabs.forEach(t => t.hidden = t.dataset.tab !== id);
    document.body.dataset.tab = id;
    drawHeader();
    /* Home always shows today. */
    if ((id === 'meals' || id === 'work') && activeDay){ activeDay = null; if (profile) render(); }
    dots.forEach(d => { const on = d.dataset.go === id; d.classList.toggle('on', on); on ? d.setAttribute('aria-current', 'page') : d.removeAttribute('aria-current'); });
    btns.forEach(b => { const on = b.dataset.go === id; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    moveInd(); moveDot();
    if (id !== cur){
      if (cur && window.fx) fx.tick();
      window.scrollTo(0, 0);
      const page = document.querySelector(`.tab[data-tab="${id}"]`);
      page.classList.remove('in-l', 'in-r');
      if (!(opt && opt.instant)){ void page.offsetWidth; page.classList.add(to > from ? 'in-r' : 'in-l'); }
    }
    cur = id;
    if (id === 'data' && typeof renderCal === 'function') renderCal();
  }
  window.goTab = go;
  $('#mealsDining').onclick = () => openDining();
  document.body.dataset.tab = 'home';
  btns.forEach(b => b.onclick = () => go(b.dataset.go));
  dots.forEach(d => d.onclick = () => go(d.dataset.go));
  addEventListener('resize', () => { moveInd(); moveDot(); });
  requestAnimationFrame(() => { moveInd(); moveDot(); requestAnimationFrame(() => ind && ind.classList.add('ready')); });

  /* Swipe sideways on the page to move between tabs, in bar order, with no wrap-around.
     Skipped when the swipe starts on something that already uses sideways gestures. */
  const SKIP = '.pgdots, .lgrip, input, select, textarea, .tabbar, dialog';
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

  /* Hold the page dots (~250ms) to scrub, like holding a video progress bar.
     The whole run Meals -> Data takes about 100px of finger travel (33px per tab), measured from where the
     finger is when scrub mode starts. Pages follow the finger directly (no easing), can sit between two tabs,
     the dots and tab circle track along, and release snaps to the nearest tab. While scrubbing the screen is
     locked to sideways movement; every exit path unlocks it. */
  const dotBox = document.querySelector('.pgdots'), dotCur = document.querySelector('.pgcur'), mainEl = document.querySelector('main');
  const HOLD = 250, PER_TAB = 33;
  let hold = null, scrub = null, ate = false, downX = 0;
  const pageOf = id => document.querySelector(`.tab[data-tab="${id}"]`);
  const lerp = (a, b, t) => a + (b - a) * t;
  /* Dot and tab-circle positions for a fractional tab index p. */
  function trackAt(p){
    const i = Math.floor(p), f = p - i, j = Math.min(ORDER.length - 1, i + 1);
    const dc = k => { const d = dots[k]; return d.offsetLeft + d.offsetWidth / 2; };
    if (dotCur) dotCur.style.transform = `translateX(${lerp(dc(i), dc(j), f)}px)`;
    const tbs = [...btns], bar = document.querySelector('.tabbar').getBoundingClientRect();
    const tc = k => { const r = tbs[k].getBoundingClientRect(); return r.left - bar.left + r.width / 2; };
    if (ind) ind.style.transform = `translateX(${lerp(tc(i), tc(j), f)}px)`;
  }
  function startScrub(e){
    hold = null;
    const orig = pageOf(cur);
    scrub = { id: e.pointerId, x0: e.clientX, i0: ORDER.indexOf(cur), p: ORDER.indexOf(cur), w: mainEl.clientWidth,
      top: orig.offsetTop + scrollY, orig, shown: new Set() };
    try { dotBox.setPointerCapture(e.pointerId); } catch {}
    mainEl.style.minHeight = mainEl.offsetHeight + 'px';
    document.body.classList.add('scrubbing');
    ind && ind.classList.remove('ready'); dotCur && dotCur.classList.add('live');
    layoutScrub();
  }
  /* Show the two pages either side of position p, offset by how far p is between them. */
  function layoutScrub(){
    const S = scrub, i = Math.floor(S.p), f = S.p - i, want = new Map([[ORDER[i], -f * S.w]]);
    if (f > 0 && i + 1 < ORDER.length) want.set(ORDER[i + 1], (1 - f) * S.w);
    ORDER.forEach(id => {
      const pg = pageOf(id), x = want.get(id);
      if (x === undefined){
        if (pg === S.orig){ pg.style.visibility = 'hidden'; pg.style.transform = ''; }
        else if (S.shown.has(id)){ pg.hidden = true; pg.classList.remove('peek'); pg.style.cssText = ''; S.shown.delete(id); }
        return;
      }
      if (pg === S.orig){ pg.style.visibility = ''; }
      else if (!S.shown.has(id)){ pg.hidden = false; pg.classList.remove('in-l', 'in-r'); pg.classList.add('peek'); pg.style.top = S.top + 'px'; S.shown.add(id); }
      pg.style.transform = `translateX(${x.toFixed(1)}px)`;
    });
    trackAt(S.p);
    /* Highlight the nearest tab's icon and dot while passing through. */
    const near = ORDER[Math.round(S.p)];
    btns.forEach(b => b.classList.toggle('on', b.dataset.go === near));
    dots.forEach(d => d.classList.toggle('on', d.dataset.go === near));
  }
  function moveScrub(e){
    if (!scrub || e.pointerId !== scrub.id) return;
    scrub.p = Math.max(0, Math.min(ORDER.length - 1, scrub.i0 + (e.clientX - scrub.x0) / PER_TAB));
    layoutScrub();
  }
  function cleanup(S){
    ORDER.forEach(id => { const pg = pageOf(id); if (pg === S.orig){ pg.style.visibility = ''; pg.style.transform = ''; } else if (S.shown.has(id)){ pg.hidden = true; pg.classList.remove('peek'); pg.style.cssText = ''; } });
    mainEl.style.minHeight = '';
    dotCur && dotCur.classList.remove('live');
  }
  function endScrub(){
    clearTimeout(hold); hold = null;
    if (!scrub) return;
    const S = scrub; scrub = null;
    try { dotBox.releasePointerCapture(S.id); } catch {}
    document.body.classList.remove('scrubbing');
    ate = true; setTimeout(() => { ate = false; }, 350);
    const r = Math.round(S.p);
    cleanup(S);
    ind && ind.classList.add('ready');
    go(ORDER[r], { instant: true });
  }
  dotBox.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    clearTimeout(hold); downX = e.clientX;
    hold = setTimeout(() => startScrub(e), HOLD);
  });
  dotBox.addEventListener('pointermove', e => {
    if (scrub) return moveScrub(e);
    /* Sliding off before the hold completes is not a hold. */
    if (hold && Math.abs(e.clientX - downX) > 12){ clearTimeout(hold); hold = null; }
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => dotBox.addEventListener(t, endScrub));
  addEventListener('pointerup', endScrub); addEventListener('pointercancel', endScrub);
  addEventListener('touchend', endScrub); addEventListener('touchcancel', endScrub);
  addEventListener('blur', endScrub); addEventListener('pagehide', endScrub);
  document.addEventListener('visibilitychange', endScrub);
  /* A finished scrub must not also count as a tap on the dot under the finger. */
  dotBox.addEventListener('click', e => { if (ate){ e.stopPropagation(); e.preventDefault(); } }, true);
  /* iOS: block scrolling and the page swipe only while scrubbing. */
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

  /* Redraw now and then, so anything that depends on the clock stays right. */
  setInterval(() => { if (profile && !document.hidden) render(); }, 300000);
})();
