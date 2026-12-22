/* ---------- Location button on Describe and Scan food (spec: Location button) ----------
   A pill in the top row says where the person is eating and decides whether dining hall food is used.
   It fills itself in from the phone's location (compared with the halls on the phone, nothing kept),
   can be changed by hand for the rest of that logging session, and never blocks logging.
   Backup: an iPhone Shortcut that copies "lat,lng" (run only from a tap on the pill). */
(function(){
const LIMIT = 5000, NEAR = 200, ROUGH = 500, PENDING = 'plate.locPending';
const ws = { hall: null, state: 'idle', manual: false, err: '', wait: null };   // hall: id | 'none' | null (unknown)
const dlg = $('#whereDlg');
const shortName = h => { const n = (HALLS.find(x => x.id === h) || {}).name || ''; const m = n.match(/\(([^)]+)\)/); return m ? m[1] : n; };
const halls = () => ((SCHOOLS[schoolOf(profile)] || {}).halls || []);
const scName = () => String((profile && profile.locShortcut) || '').trim();
const geoAllowed = () => !!(profile && profile.geo !== false && navigator.geolocation);

function label(){
  if (ws.state === 'finding') return 'Finding you...';
  if (ws.hall && ws.hall !== 'none') return shortName(ws.hall);
  if (ws.hall === 'none') return 'Not at a dining hall';
  return scName() && ws.err ? 'Tap to locate' : 'Pick where you are';
}
function paint(){
  document.querySelectorAll('[data-where]').forEach(b => { b.hidden = !asks(); b.querySelector('.wp-t').textContent = label(); b.classList.toggle('finding', ws.state === 'finding'); });
  if (dlg.open) drawSheet();
}
/* the phone's location, giving up after 5 seconds ourselves (iPhone web apps can hang without ever timing out) */
function position(){
  return new Promise((res, rej) => {
    let done = false;
    const t = setTimeout(() => { if (!done){ done = true; rej({ code: 3 }); } }, LIMIT);
    try {
      navigator.geolocation.getCurrentPosition(p => { if (!done){ done = true; clearTimeout(t); res(p); } },
        e => { if (!done){ done = true; clearTimeout(t); rej(e || { code: 2 }); } },
        { enableHighAccuracy: true, timeout: LIMIT - 200, maximumAge: 60000 });
    } catch (e) { done = true; clearTimeout(t); rej({ code: 2 }); }
  });
}
function useCoords(lat, lng){   // compare with the halls, keep nothing
  let best = null, bd = Infinity;
  halls().forEach(h => { if (typeof h.lat !== 'number') return; const d = distM({ lat, lng }, h); if (d < bd){ bd = d; best = h; } });
  ws.hall = best && bd <= NEAR ? best.id : 'none'; ws.err = ''; ws.state = 'set';
}
/* Run from the person's tap (opening Describe or Scan, or "Use my location") so iOS is willing to ask. */
function locate(){
  if (!asks()) return Promise.resolve();
  if (!geoAllowed()){ ws.state = 'set'; ws.hall = null; ws.err = navigator.geolocation ? 'off' : 'none'; paint(); return Promise.resolve(); }
  ws.state = 'finding'; ws.err = ''; paint();
  const p = position().then(pos => {
    if (ws.manual) return;
    if (pos.coords.accuracy > ROUGH){ ws.hall = null; ws.err = 'rough'; ws.state = 'set'; return; }
    useCoords(pos.coords.latitude, pos.coords.longitude);
  }, e => { if (ws.manual) return; ws.hall = null; ws.state = 'set'; ws.err = e && e.code === 1 ? 'blocked' : 'timeout'; })
   .then(() => { if (ws.wait === p) ws.wait = null; paint(); });
  ws.wait = p; return p;
}
/* A new logging session: detect again (a manual pick lasts until the screens close or the meal is logged). */
function startSession(){ ws.manual = false; ws.hall = null; ws.err = ''; return locate(); }
/* What to use when sending: waits up to 2 seconds while it still says "Finding you...". */
async function hallForLog(){
  if (!asks()) return '';
  if (ws.state === 'finding' && ws.wait) await Promise.race([ws.wait, new Promise(r => setTimeout(r, 2000))]);
  return ws.hall && ws.hall !== 'none' ? ws.hall : 'none';
}

const ERR = {
  blocked: 'Location is blocked for this app. On your iPhone open Settings > Privacy & Security > Location Services > Safari Websites and choose While Using the App, with Precise Location on.',
  timeout: 'Couldn’t get your location right now.',
  rough: 'Your location is too rough to tell which hall you’re at. Pick one below.',
  off: 'Guessing from location is off in Settings.',
  none: 'This browser can’t share location.'
};
function drawSheet(){
  const box = $('#whereList'); box.innerHTML = '';
  const row = (text, on, fn, icon) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'where-row' + (on ? ' on' : '');
    if (icon != null){ b.setAttribute('role', 'button'); } else { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on ? 'true' : 'false'); }
    b.innerHTML = `${icon ? ico(icon) : ''}<span>${text}</span>${icon == null ? '<i class="where-chk" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg></i>' : ''}`;
    b.onclick = fn; box.append(b);
  };
  const pick = h => () => { ws.manual = true; ws.hall = h; ws.state = 'set'; ws.err = ''; paint(); dlg.close(); };
  halls().forEach(h => row(shortName(h.id), ws.hall === h.id, pick(h.id)));
  row('Not at a dining hall', ws.hall === 'none', pick('none'));
  row(ws.state === 'finding' ? 'Finding you...' : 'Use my location', false, () => { ws.manual = false; locate(); }, 'pin');
  const n = $('#whereNote2'); n.textContent = ws.err ? ERR[ws.err] || '' : ''; n.hidden = !ws.err;
}
function openSheet(){ drawSheet(); if (!dlg.open) dlg.showModal(); }
/* With a Location shortcut set, a tap on the pill runs it at once; pressing and holding (~400ms) opens the hall
   list instead. Without one, a tap opens the hall list. */
document.querySelectorAll('[data-where]').forEach(b => {
  let t = 0, held = false;
  const cancel = () => clearTimeout(t);
  b.addEventListener('pointerdown', () => { held = false; cancel(); if (!scName()) return; t = setTimeout(() => { held = true; if (window.fx) fx.tick(); openSheet(); }, 400); });
  b.addEventListener('pointerup', cancel); b.addEventListener('pointerleave', cancel); b.addEventListener('pointercancel', cancel);
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.onclick = () => { cancel(); if (held){ held = false; return; } if (scName()) runShortcut(); else openSheet(); };
});

/* ---- the Shortcut backup ----
   Runs shortcuts://run-shortcut?name=... and nothing else: no x-callback and no web address to come back to (a link
   always opens a separate Safari copy of the app, never the Home Screen app). The shortcut copies "lat,lng"; the person
   comes back by the "< Yum! Calories" link or the app switcher, and one tap on the banner pastes it. */
function runShortcut(){
  const name = scName(); if (!name) return;
  const desc = $('#descDlg'), cam = $('#camDlg');
  store.set(PENDING, { t: Date.now(), screen: cam.open && !desc.open ? 'cam' : 'desc', text: $('#descText').value || '' });
  location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(name)}`;
}
const parseLL = t => {
  const m = String(t || '').trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/); if (!m) return null;
  const lat = +m[1], lng = +m[2];
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 ? { lat, lng } : null;
};
const banner = $('#locPaste'), safari = $('#locSafari');
/* the banner sits in whatever is on top (an open dialog covers anything under it) */
function showBanner(n){ const top = [...document.querySelectorAll('dialog[open]')].pop() || document.body; if (n.parentNode !== top) top.append(n); n.hidden = false; }
/* ll = coordinates from the clipboard, or null when the shortcut failed. */
function resume(ll){
  const p = store.get(PENDING, null); localStorage.removeItem(PENDING); banner.hidden = true;
  if (ll){ useCoords(ll.lat, ll.lng); ws.manual = true; }
  else { ws.hall = null; ws.err = ws.err || 'timeout'; ws.state = 'set'; }
  const screen = p && p.screen, desc = $('#descDlg'), cam = $('#camDlg');
  if (screen === 'cam' && window.openCamera && !cam.open){ openCamera(true); }
  else if (screen === 'desc' && window.openDescribe && !desc.open){ openDescribe(true); $('#descText').value = p.text || ''; $('#descText').dispatchEvent(new Event('input')); }
  paint();
  /* the shortcut failed, or it worked but no hall is within 200 m: the hall list opens once to pick by hand */
  if (!ll || ws.hall === 'none') setTimeout(openSheet, 150);
}
const standalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
function checkReturn(){
  const pending = store.get(PENDING, null), fresh = pending && Date.now() - pending.t < 120000;
  if (!fresh){ if (pending) localStorage.removeItem(PENDING); return; }
  if (!standalone()){ showBanner(safari); return; }   // opened in a Safari tab: say so, leave the clipboard alone
  showBanner(banner);
}
function homeMsg(t){ if (typeof homeToast === 'function') homeToast(t); }
$('#locPasteGo').onclick = async () => {
  let ll = null;
  try { ll = parseLL(await navigator.clipboard.readText()); } catch {}   // only from this tap; iOS shows its Paste bubble
  if (!ll){ homeMsg('That didn’t look like a location. Run the shortcut again.'); resume(null); return; }
  resume(ll);
};
$('#locPasteX').onclick = () => resume(null);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkReturn(); });
window.addEventListener('pageshow', checkReturn);

/* Settings: the shortcut name and its guide; the guessing switch defaults to on */

window.whereApi = { start: startSession, hall: hallForLog, label, paint, now: () => ws.hall };
paint();
setTimeout(checkReturn, 0);
})();
