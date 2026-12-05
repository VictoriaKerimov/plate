/* ---------- Bottom tab bar and + button ---------- */
(function(){
  const tabs = document.querySelectorAll('.tab'), btns = document.querySelectorAll('.tabbar [data-go]');
  function go(id){
    tabs.forEach(t => t.hidden = t.dataset.tab !== id);
    document.body.dataset.tab = id;   // the fasting clock in the header shows on Home only
    btns.forEach(b => { const on = b.dataset.go === id; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    if (id === 'data' && typeof renderCal === 'function') renderCal();
  }
  window.goTab = go;
  document.body.dataset.tab = 'home';
  btns.forEach(b => b.onclick = () => go(b.dataset.go));

  /* The corner + opens the logging sheet from any tab. */
  const dlg = $('#logDlg');
  $('#plusBtn').onclick = () => {
      if (!$('#food').value && !photo) setMeal(mealFor(new Date()));
    if (!dlg.open) dlg.showModal();
  };
  $('#logClose').onclick = () => dlg.close();
  /* Close the sheet once food is actually logged, and show Home so the result is visible. */
  const commit = commitLog;
  commitLog = function(){ const r = commit.apply(this, arguments); if (dlg.open) dlg.close(); go('home'); if (typeof fastLoggedNote === 'function') fastLoggedNote(); return r; };
  const qa = quickAdd;
  quickAdd = function(){ const r = qa.apply(this, arguments); if (dlg.open) dlg.close(); go('home'); if (typeof fastLoggedNote === 'function') fastLoggedNote(); return r; };

  /* Re-check the pet's mood now and then (hungry depends on the clock). */
  setInterval(() => { if (profile && !document.hidden) render(); }, 300000);
})();
