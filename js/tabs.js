/* ---------- Bottom tab bar, Home pager, + button ---------- */
(function(){
  const tabs = document.querySelectorAll('.tab'), btns = document.querySelectorAll('.tabbar [data-go]');
  function go(id){
    tabs.forEach(t => t.hidden = t.dataset.tab !== id);
    btns.forEach(b => { const on = b.dataset.go === id; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
  }
  btns.forEach(b => b.onclick = () => go(b.dataset.go));

  /* Two-page swipe on Home: native scroll-snap, dots follow the scroll position. */
  const pager = $('#pager'), dots = document.querySelectorAll('.dots button');
  const page = () => Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth));
  function syncDots(){
    const i = page();
    dots.forEach((d, j) => { d.classList.toggle('on', i === j); d.setAttribute('aria-selected', i === j); });
    const pages = document.querySelectorAll('.page');
    pages.forEach((p, j) => p.inert = i !== j);
    /* Fit the pager to the page in view so a short page doesn't leave a blank scroll area. */
    if (pages[i]) pager.style.height = pages[i].offsetHeight + 'px';
  }
  pager.addEventListener('scroll', () => requestAnimationFrame(syncDots), { passive: true });
  dots.forEach(d => d.onclick = () => pager.scrollTo({ left: +d.dataset.page * pager.clientWidth, behavior: 'smooth' }));
  window.addEventListener('resize', () => pager.scrollLeft = page() * pager.clientWidth);
  if (window.ResizeObserver){ const ro = new ResizeObserver(syncDots); ro.observe($('#page1')); ro.observe($('#page2')); }
  syncDots();

  /* Centre + opens the logging sheet from any tab. */
  const dlg = $('#logDlg');
  $('#plusBtn').onclick = () => {
    const h = new Date().getHours();
    if (!$('#food').value && !photo) $('#meal').value = h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 21 ? 'Dinner' : 'Snack';
    if (!dlg.open) dlg.showModal();
  };
  $('#logClose').onclick = () => dlg.close();
  /* Close the sheet once food is actually logged, and show Home so the result is visible. */
  const commit = commitLog;
  commitLog = function(){ const r = commit.apply(this, arguments); if (dlg.open) dlg.close(); go('home'); return r; };
  const qa = quickAdd;
  quickAdd = function(){ const r = qa.apply(this, arguments); if (dlg.open) dlg.close(); go('home'); return r; };

  /* Re-check the pet's mood now and then (hungry depends on the clock). */
  setInterval(() => { if (profile && !document.hidden) render(); }, 300000);
})();
