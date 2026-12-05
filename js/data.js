/* ---------- Data tab: sections the user can reorder and hide ---------- */
(function(){
  const KEY = 'plate.dataLayout', box = $('#dataSecs');
  const DEFAULT = [...box.querySelectorAll('.dsec')].map(s => s.dataset.sec);
  const secs = () => [...box.querySelectorAll('.dsec')];
  const sec = k => box.querySelector(`.dsec[data-sec="${k}"]`);
  let editing = false;

  function load(){
    const L = store.get(KEY, null) || {};
    const order = (Array.isArray(L.order) ? L.order : []).filter(k => DEFAULT.includes(k));
    /* A section added in a later version goes right after the section it follows by default. */
    DEFAULT.forEach((k, i) => { if (order.includes(k)) return; const prev = DEFAULT.slice(0, i).reverse().find(p => order.includes(p)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k); });
    order.forEach(k => box.append(sec(k)));
    const hidden = Array.isArray(L.hidden) ? L.hidden : [];
    secs().forEach(s => { const off = hidden.includes(s.dataset.sec); s.classList.toggle('off', off); s.querySelector('.dsec-vis').checked = !off; });
    syncArrows();
  }
  function save(){
    store.set(KEY, { order: secs().map(s => s.dataset.sec), hidden: secs().filter(s => s.classList.contains('off')).map(s => s.dataset.sec) });
    syncArrows();
  }
  function syncArrows(){
    const all = secs();
    all.forEach((s, i) => { s.querySelector('[data-mv="-1"]').disabled = i === 0; s.querySelector('[data-mv="1"]').disabled = i === all.length - 1; });
  }
  function setEdit(on){
    editing = on; box.classList.toggle('editing', on); $('#layoutBar').hidden = !on;
    $('#layoutBtn').textContent = on ? 'Done' : 'Edit layout'; $('#layoutBtn').setAttribute('aria-pressed', on);
    secs().forEach(s => s.querySelectorAll('.dsec-ctl button, .dsec-ctl input').forEach(el => el.tabIndex = on ? 0 : -1));
  }
  $('#layoutBtn').onclick = () => setEdit(!editing);
  $('#layoutReset').onclick = () => { store.set(KEY, null); load(); };

  secs().forEach(s => {
    s.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => {
      const all = secs(), i = all.indexOf(s), j = i + +b.dataset.mv;
      if (j < 0 || j >= all.length) return;
      j > i ? all[j].after(s) : all[j].before(s);
      save(); b.focus();
    });
    s.querySelector('.dsec-vis').onchange = e => { s.classList.toggle('off', !e.target.checked); save(); };

    /* Drag to reorder with the grip. Pointer events cover touch, mouse and pen. */
    const grip = s.querySelector('.dsec-grip');
    grip.addEventListener('pointerdown', e => {
      if (!editing) return;
      e.preventDefault();
      s.classList.add('drag');
      let lastY = e.clientY, raf = 0;
      const move = ev => {
        lastY = ev.clientY;
        for (const o of secs()){
          if (o === s) continue;
          const r = o.getBoundingClientRect(), mid = r.top + r.height / 2;
          const before = s.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_PRECEDING;
          if (before && lastY < mid){ o.before(s); break; }
          if (!before && lastY > mid){ o.after(s); }
        }
        /* Scroll the page when dragging near the top or bottom edge. */
        cancelAnimationFrame(raf);
        const edge = 70, h = innerHeight - 90;
        if (lastY < edge || lastY > h) raf = requestAnimationFrame(function step(){ scrollBy(0, lastY < edge ? -8 : 8); raf = requestAnimationFrame(step); });
      };
      const up = () => {
        cancelAnimationFrame(raf); s.classList.remove('drag');
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        save();
      };
      /* Listen on window: moving the section in the DOM drops pointer capture on the grip. */
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  });

  /* Open the Data tab at one section (used by the streak button). Shows the section if it was hidden. */
  window.showDataSection = k => {
    const s = sec(k); if (!s) return;
    if (s.classList.contains('off')){ s.classList.remove('off'); s.querySelector('.dsec-vis').checked = true; save(); }
    goTab('data');
    requestAnimationFrame(() => s.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  $('#qHome').onclick = () => showDataSection('quality');

  load(); setEdit(false);
})();
