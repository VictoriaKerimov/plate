/* ---------- Bottom tab bar and the log sheet ---------- */
(function(){
  const tabs = document.querySelectorAll('.tab'), btns = document.querySelectorAll('.tabbar [data-go]');
  function go(id){
    tabs.forEach(t => t.hidden = t.dataset.tab !== id);
    document.body.dataset.tab = id;
    /* A day picked in Home's week strip only applies on Home. */
    if (id !== 'home' && activeDay){ activeDay = null; if (profile) render(); }
    btns.forEach(b => { const on = b.dataset.go === id; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    if (id === 'data' && typeof renderCal === 'function') renderCal();
  }
  window.goTab = go;
  document.body.dataset.tab = 'home';
  btns.forEach(b => b.onclick = () => go(b.dataset.go));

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
