/* ---------- Day and night from real sunrise and sunset ----------
   Uses the phone's rough location only if the person turned on location in settings (rounded to about 10 km,
   kept on this phone). Otherwise it uses College Park, MD, where the dining halls are. */
const SUN_DEFAULT = { lat: 38.99, lng: -76.94 };
function sunLoc(){ const l = store.get('plate.sunLoc', null); return l && typeof l.lat === 'number' && typeof l.lng === 'number' ? l : SUN_DEFAULT; }

/* Sunrise and sunset (as Date objects) for the local calendar day of `date` (NOAA approximation, about a minute off). */
function sunTimes(date, loc){
  const { lat, lng } = loc || sunLoc(), rad = Math.PI / 180;
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const n = Math.floor((day - new Date(day.getFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (n - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = (Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl))) - Math.tan(lat * rad) * Math.tan(decl);
  if (cosH > 1) return { polar: 'night' };
  if (cosH < -1) return { polar: 'day' };
  const ha = Math.acos(cosH) / rad;
  const utcMid = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate());
  const at = m => new Date(utcMid + m * 6e4);
  return { rise: at(720 - 4 * (lng + ha) - eqt), set: at(720 - 4 * (lng - ha) - eqt) };
}

/* True between sunset and the next sunrise. */
function isNight(now){
  now = now || new Date();
  const t = sunTimes(now);
  if (t.polar) return t.polar === 'night';
  return now < t.rise || now >= t.set;
}
