/* ---------- Reorderable, hideable sections (Home cards and Data sections) ----------
   The page sections live in `box` (.dsec children with data-sec). Their order and visibility are
   edited in Settings > Widgets > Change order, in the list `list`. opts: box, key (localStorage key), list, reset,
   names ({key: label}), notes ({key: small note}), hiddenByDefault, onChange. */
function makeLayout(o){
  const box = o.box, KEY = o.key, HID = o.hiddenByDefault || [];
  const DEFAULT = [...box.querySelectorAll(':scope > .dsec')].map(s => s.dataset.sec);
  const sec = k => box.querySelector(`:scope > .dsec[data-sec="${k}"]`);
  const name = k => (o.names && o.names[k]) || (sec(k).querySelector('h2') || {}).textContent || k;

  function state(){
    const L = store.get(KEY, null) || {};
    const order = (Array.isArray(L.order) ? L.order : []).filter(k => DEFAULT.includes(k));
    /* An item added in a later version goes right after the item it follows by default. */
    DEFAULT.forEach((k, i) => { if (order.includes(k)) return; const prev = DEFAULT.slice(0, i).reverse().find(p => order.includes(p)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k); });
    const hidden = (Array.isArray(L.hidden) ? L.hidden : HID.filter(k => !(L.shown || []).includes(k))).filter(k => DEFAULT.includes(k));
    return { order, hidden };
  }
  function apply(){
    const st = state();
    st.order.forEach(k => box.append(sec(k)));
    DEFAULT.forEach(k => sec(k).classList.toggle('off', st.hidden.includes(k)));
  }
  function save(order, hidden){
    store.set(KEY, { order, hidden });
    apply(); if (o.onChange) o.onChange();
  }
  const rows = () => [...o.list.querySelectorAll('.lrowi')];
  const fromList = () => save(rows().map(r => r.dataset.k), rows().filter(r => !r.querySelector('input').checked).map(r => r.dataset.k));

  function renderList(){
    const st = state(); o.list.innerHTML = '';
    st.order.forEach(k => {
      if (sec(k).hasAttribute('data-soon')) return;   // not built yet: not on the page, so not in the list
      const r = document.createElement('div'); r.className = 'lrowi'; r.dataset.k = k;
      const nm = name(k), note = o.notes && o.notes[k];
      r.innerHTML = `<span class="lgrip" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg></span><span class="lname"><b></b>${note ? '<small></small>' : ''}</span>`
        + `<button type="button" class="icon sm" data-mv="-1">↑</button><button type="button" class="icon sm" data-mv="1">↓</button><label class="sw"><input type="checkbox"><span></span></label>`;
      r.querySelector('b').textContent = nm;
      if (note) r.querySelector('small').textContent = note;
      r.querySelector('[data-mv="-1"]').setAttribute('aria-label', `Move ${nm} up`);
      r.querySelector('[data-mv="1"]').setAttribute('aria-label', `Move ${nm} down`);
      const cb = r.querySelector('input'); cb.checked = !st.hidden.includes(k); cb.setAttribute('aria-label', `Show ${nm}`);
      cb.onchange = fromList;
      r.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => {
        const all = rows(), i = all.indexOf(r), j = i + +b.dataset.mv;
        if (j < 0 || j >= all.length) return;
        j > i ? all[j].after(r) : all[j].before(r);
        fromList(); syncArrows(); b.disabled ? r.querySelector('input').focus() : b.focus();
      });
      /* Drag with the handle. Pointer events cover touch, mouse and pen. */
      r.querySelector('.lgrip').addEventListener('pointerdown', e => {
        e.preventDefault(); r.classList.add('drag');
        const move = ev => {
          for (const x of rows()){
            if (x === r) continue;
            const b2 = x.getBoundingClientRect(), mid = b2.top + b2.height / 2;
            const before = r.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING;
            if (before && ev.clientY < mid){ x.before(r); break; }
            if (!before && ev.clientY > mid) x.after(r);
          }
        };
        const up = () => {
          r.classList.remove('drag');
          removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
          fromList(); syncArrows();
        };
        /* Listen on window: moving the row in the DOM drops pointer capture on the handle. */
        addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
      });
      o.list.append(r);
    });
    syncArrows();
  }
  function syncArrows(){
    const all = rows();
    all.forEach((r, i) => { r.querySelector('[data-mv="-1"]').disabled = i === 0; r.querySelector('[data-mv="1"]').disabled = i === all.length - 1; });
  }
  o.reset.onclick = () => { store.set(KEY, null); apply(); renderList(); if (o.onChange) o.onChange(); };

  const api = {
    sec, renderList, sync(){},
    hidden: k => state().hidden.includes(k),
    show(k){ const st = state(), s = sec(k); if (s && st.hidden.includes(k)) save(st.order, st.hidden.filter(x => x !== k)); return s; },
    hide(k){ const st = state(); if (!st.hidden.includes(k)) save(st.order, st.hidden.concat(k)); }
  };
  apply();
  return api;
}

/* Data tab sections */
(function(){
  const L = makeLayout({ box: $('#dataSecs'), key: 'plate.dataLayout', list: $('#dataList'), reset: $('#dataLayoutReset') });
  window.dataLayout = L;
  /* Open the Data tab at one section (streak and food quality links). Shows the section if it was hidden. */
  window.showDataSection = k => {
    const s = L.show(k); if (!s) return;
    goTab('data');
    requestAnimationFrame(() => s.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
})();
