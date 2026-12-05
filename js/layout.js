/* ---------- Reorderable, hideable sections (Data tab sections and Home cards) ----------
   opts: box (container of .dsec children), key (localStorage key), btn (Edit/Done button), bar (help + reset row),
   reset (Reset button), hiddenByDefault (keys hidden until the user shows them), labels ([editText, doneText]) */
function makeLayout(o){
  const box = o.box, KEY = o.key, HID = o.hiddenByDefault || [];
  const DEFAULT = [...box.querySelectorAll(':scope > .dsec')].map(s => s.dataset.sec);
  const secs = () => [...box.querySelectorAll(':scope > .dsec')];
  const sec = k => box.querySelector(`:scope > .dsec[data-sec="${k}"]`);
  let editing = false;
  const api = {};

  function load(){
    const L = store.get(KEY, null) || {};
    const order = (Array.isArray(L.order) ? L.order : []).filter(k => DEFAULT.includes(k));
    /* A section added in a later version goes right after the section it follows by default. */
    DEFAULT.forEach((k, i) => { if (order.includes(k)) return; const prev = DEFAULT.slice(0, i).reverse().find(p => order.includes(p)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k); });
    order.forEach(k => box.append(sec(k)));
    const hidden = Array.isArray(L.hidden) ? L.hidden : HID.filter(k => !(L.shown || []).includes(k));
    secs().forEach(s => { const off = hidden.includes(s.dataset.sec); s.classList.toggle('off', off); s.querySelector('.dsec-vis').checked = !off; });
    syncArrows();
  }
  function save(){
    store.set(KEY, { order: secs().map(s => s.dataset.sec), hidden: secs().filter(s => s.classList.contains('off')).map(s => s.dataset.sec) });
    syncArrows(); if (o.onChange) o.onChange();
  }
  function syncArrows(){
    const all = secs().filter(s => !s.classList.contains('gated'));
    secs().forEach(s => { const i = all.indexOf(s); s.querySelector('[data-mv="-1"]').disabled = i <= 0; s.querySelector('[data-mv="1"]').disabled = i < 0 || i === all.length - 1; });
  }
  function setEdit(on){
    editing = on; box.classList.toggle('editing', on); o.bar.hidden = !on;
    const [a, b] = o.labels || ['Edit layout', 'Done'];
    o.btn.textContent = on ? b : a; o.btn.setAttribute('aria-pressed', on);
    secs().forEach(s => s.querySelectorAll('.dsec-ctl button, .dsec-ctl input').forEach(el => el.tabIndex = on ? 0 : -1));
  }
  o.btn.onclick = () => setEdit(!editing);
  o.reset.onclick = () => { store.set(KEY, null); load(); if (o.onChange) o.onChange(); };

  secs().forEach(s => {
    s.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => {
      const all = secs().filter(x => !x.classList.contains('gated')), i = all.indexOf(s), j = i + +b.dataset.mv;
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
        for (const x of secs()){
          if (x === s || x.classList.contains('gated')) continue;
          const r = x.getBoundingClientRect(), mid = r.top + r.height / 2;
          const before = s.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING;
          if (before && lastY < mid){ x.before(s); break; }
          if (!before && lastY > mid){ x.after(s); }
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

  api.sec = sec;
  api.show = k => { const s = sec(k); if (s && s.classList.contains('off')){ s.classList.remove('off'); s.querySelector('.dsec-vis').checked = true; save(); } return s; };
  api.hide = k => { const s = sec(k); if (s){ s.classList.add('off'); s.querySelector('.dsec-vis').checked = false; save(); } };
  api.sync = syncArrows;
  load(); setEdit(false);
  return api;
}

/* Data tab */
(function(){
  const L = makeLayout({ box: $('#dataSecs'), key: 'plate.dataLayout', btn: $('#layoutBtn'), bar: $('#layoutBar'), reset: $('#layoutReset') });
  /* Open the Data tab at one section (streak, food quality, fibre links). Shows the section if it was hidden. */
  window.showDataSection = k => {
    const s = L.show(k); if (!s) return;
    goTab('data');
    requestAnimationFrame(() => s.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
})();
