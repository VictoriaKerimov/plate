/* ---------- Guess the dining hall from the phone's location ----------
   Runs only if the user turned on "Guess dining hall from location" in settings.
   Coordinates never leave the phone: they are compared with the hall list in config.js, and only a rounded
   position (about 10 km) is kept for sunrise and sunset times. */
const GEO_RADIUS = 200;          // meters; farther than this from every hall = no guess
let geoBusy = false, geoLast = 0;

const distM = (a, b) => {
  const R = 6371000, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

function geoNote(t){ const n = $('#whereNote'); if (n) n.textContent = t || ''; }

function nearestHall(me){
  let best = null, bd = Infinity;
  ((SCHOOLS[schoolOf(profile)] || {}).halls || []).forEach(h => {
    if (typeof h.lat !== 'number' || typeof h.lng !== 'number') return;
    const d = distM(me, h);
    if (d < bd){ bd = d; best = h; }
  });
  return { best, bd };
}

function geoOn(){ return !!(profile && profile.geo !== false && asks() && navigator.geolocation); }

/* force = ignore the 1 minute cooldown */
function guessHall(force){
  const sel = $('#where');
  if (!geoOn() || geoBusy || !sel) return;
  if (!force && Date.now() - geoLast < 60000) return;
  geoBusy = true;
  navigator.geolocation.getCurrentPosition(pos => {
    geoBusy = false; geoLast = Date.now();
    /* A rough position (about 10 km) for sunrise and sunset times. It stays on this phone. */
    store.set('plate.sunLoc', { lat: Math.round(pos.coords.latitude * 10) / 10, lng: Math.round(pos.coords.longitude * 10) / 10 });
    if (sel.dataset.touched === '1') return;   // the person already picked one by hand
    const { best, bd } = nearestHall({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    if (best && bd <= GEO_RADIUS){
      sel.value = best.id;
      geoNote(`Looks like you're at ${best.name}.`);
    } else geoNote('');
  }, err => {
    geoBusy = false; geoLast = Date.now();
    geoNote(err && err.code === 1 ? 'Location is blocked for this app. Allow it in your phone settings to use this.' : '');
  }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 });
}

/* a manual pick wins over the guess until the next log */
$('#where').addEventListener('change', () => { $('#where').dataset.touched = '1'; geoNote(''); });

/* turning the switch on in settings asks for permission right away */
$('#sGeo').addEventListener('change', () => {
  const h = $('#geoHint');
  if (!$('#sGeo').checked){ h.textContent = ''; return; }
  if (!navigator.geolocation){ h.textContent = 'This browser can’t share location.'; $('#sGeo').checked = false; return; }
  h.textContent = 'Asking for permission…';
  navigator.geolocation.getCurrentPosition(
    () => { h.textContent = 'Location is on.'; },
    err => { h.textContent = err && err.code === 1 ? 'Permission was denied. Allow location for this app in your phone settings.' : 'Couldn’t get a location right now. It will try again when you log food.'; if (err && err.code === 1) $('#sGeo').checked = false; },
    { enableHighAccuracy: false, timeout: 8000 });
});
