/* ---------- Barcode scanning (spec 8c) ----------
   Inside Scan food: the barcode button swaps the plate circle for a wide frame and reads EAN-13, UPC-A, UPC-E and
   EAN-8 by itself, about 8 times a second. No AI and no API key. The browser's BarcodeDetector is used where it
   exists; iPhone Safari has none, so the bundled ZXing reader (vendor/zxing.min.js, loaded on first use) reads a
   scaled-down middle crop from a canvas. A code counts only when it is read twice in a row with a valid check digit.
   The product is looked up in the free Open Food Facts database (only the barcode number is sent) and opens the
   My meal sheet (js/meal.js) as one food. */
(function(){
const cam = $('#camDlg'), video = $('#camVideo'), btn = $('#camBarcode');
const FORMATS = ['ean_13', 'upc_a', 'upc_e', 'ean_8'];
let on = false, timer = 0, busy = false, last = '', lastAt = 0, usedCode = '', usedAt = 0, reader = null;

/* ---- check digits ---- */
const upcE2A = c => {   // UPC-E (8 digits) to UPC-A (12)
  const n = c.slice(1, 7), sys = c[0], chk = c[7], x = n[5];
  const body = x <= '2' ? n.slice(0, 2) + x + '0000' + n.slice(2, 5) : x === '3' ? n.slice(0, 3) + '00000' + n.slice(3, 5) : x === '4' ? n.slice(0, 4) + '00000' + n[4] : n.slice(0, 5) + '0000' + x;
  return sys + body + chk;
};
function checkOk(c){
  if (!/^\d+$/.test(c)) return false;
  if (c.length === 8 && (c[0] === '0' || c[0] === '1') && !gtinOk(c)) return gtinOk(upcE2A(c));
  return [8, 12, 13].includes(c.length) && gtinOk(c);
}
function gtinOk(c){
  const d = c.split('').map(Number), chk = d.pop();
  const sum = d.reverse().reduce((a, v, i) => a + v * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === chk;
}
/* Open Food Facts stores UPC-A with a leading 0 (13 digits); UPC-E is expanded first. */
const offCode = c => c.length === 12 ? '0' + c : (c.length === 8 && !gtinOk(c) ? '0' + upcE2A(c) : c);

/* ---- the reader ---- */
function loadZXing(){
  if (window.ZXing) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/zxing.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
}
async function makeReader(){
  if (reader) return reader;
  if ('BarcodeDetector' in window){
    try {
      const sup = await BarcodeDetector.getSupportedFormats(), fm = FORMATS.filter(f => sup.includes(f));
      if (fm.length){ const bd = new BarcodeDetector({ formats: fm }); return reader = async cv => { const r = await bd.detect(cv); return r[0] ? r[0].rawValue : ''; }; }
    } catch {}
  }
  await loadZXing();
  const Z = ZXing, hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.EAN_8]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  const mf = new Z.MultiFormatReader(); mf.setHints(hints);
  return reader = async cv => {
    try { return mf.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText(); }
    catch { return ''; }
  };
}
/* The middle of the video (where the frame is), scaled to about 800px wide. */
const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
function grab(){
  const vw = video.videoWidth, vh = video.videoHeight; if (!vw || !vh) return null;
  const w = Math.round(vw * 0.9), hh = Math.round(Math.min(vh * 0.6, w * 0.6)), s = Math.min(1, 800 / w);
  cv.width = Math.round(w * s); cv.height = Math.round(hh * s);
  cx.drawImage(video, (vw - w) / 2, (vh - hh) / 2, w, hh, 0, 0, cv.width, cv.height);
  return cv;
}
async function tick(){
  if (!on || busy || !cam.open || cam.dataset.state !== 'live') return;
  const c = grab(); if (!c) return;
  busy = true;
  let code = '';
  try { code = await (await makeReader())(c); } catch {}
  busy = false;
  if (!on || !code) return;
  code = String(code).trim();
  if (!checkOk(code)) { last = ''; return; }
  if (code === usedCode && Date.now() - usedAt < 3000) return;   // the phone held still on the same code
  if (code !== last || Date.now() - lastAt > 1500){ last = code; lastAt = Date.now(); return; }   // needs two reads in a row
  last = ''; usedCode = code; usedAt = Date.now();
  found(code);
}

/* ---- the screen ---- */
function setMode(bc){
  on = bc; cam.classList.toggle('bc', bc);
  const live = cam.dataset.state === 'live';
  $('#camBcFrame').hidden = !bc || !live; $('#camGuide').hidden = bc || !live;
  $('#camHint').textContent = bc ? 'Point at a barcode' : 'Fit your plate in the circle';
  btn.innerHTML = ico(bc ? 'dining' : 'barcode'); btn.setAttribute('aria-label', bc ? 'Back to plate photo' : 'Scan a barcode');
  $('#camLook').hidden = true;
  clearInterval(timer); timer = 0;
  if (bc){ timer = setInterval(tick, 125); if (!window.ZXing && !('BarcodeDetector' in window)) loadZXing().catch(() => {}); }
}
window.barcodeMode = setMode;
btn.onclick = () => {
  const bc = !on;
  setMode(bc);
  if (bc && cam.dataset.state !== 'live' && window.camStart) camStart();   // e.g. from the no-key message
  else if (!bc && window.camPlate) camPlate();
};
cam.addEventListener('close', () => setMode(false));
/* "+" on the My meal sheet: back to the barcode camera for the next item. */
window.barcodeMore = () => { setMode(true); if (!cam.open) openCamera(true); else if (cam.dataset.state !== 'live' && window.camStart) camStart(); };
/* The My meal sheet closed without logging: the barcode camera behind it reads again. */
$('#msDlg').addEventListener('close', () => setTimeout(() => { if (cam.open && cam.classList.contains('bc') && !on && cam.dataset.state === 'live') setMode(true); }));

/* ---- the lookup ---- */
const CACHE_KEY = 'plate.offCache';
async function fetchProduct(code){
  const cache = store.get(CACHE_KEY, []), hit = cache.find(x => x.code === code);
  if (hit) return hit.p;
  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=code,product_name,brands,quantity,serving_size,serving_quantity,nutriments`;
  let res = null;
  for (let n = 0; n < 2; n++){
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 8000);
    try { res = await fetch(url, { signal: ac.signal }); } catch { res = null; } finally { clearTimeout(tm); }
    if (res && res.status < 500) break;
    if (n === 0) await new Promise(r => setTimeout(r, 2000));   // one retry, only on a network failure or 5xx
  }
  if (!res || res.status >= 500) throw new Error('net');
  if (res.status === 404) return null;
  const j = await res.json().catch(() => null);
  const p = j && j.status === 1 && j.product ? j.product : null;
  store.set(CACHE_KEY, [{ code, p }, ...cache.filter(x => x.code !== code)].slice(0, 50));
  return p;
}
/* Open Food Facts product -> a Plate entry (per serving when the label has it, otherwise per gram from 100 g). */
function entryOf(p, code){
  const nm = p.nutriments || {}, brand = (p.brands || '').split(',')[0].trim(), pn = (p.product_name || '').trim();
  const name = (pn ? (brand && !pn.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${pn}` : pn) : brand) || 'Scanned product';
  const kcalOf = sfx => nm['energy-kcal' + sfx] != null ? num(nm['energy-kcal' + sfx]) : nm['energy-kj' + sfx] != null ? num(nm['energy-kj' + sfx]) / 4.184 : nm['energy' + sfx] != null ? num(nm['energy' + sfx]) / 4.184 : null;
  const perServ = kcalOf('_serving'), per100 = kcalOf('_100g');
  if (perServ == null && per100 == null) return null;
  const g = num(p.serving_quantity);
  const get = (k, sfx, f = 1) => Math.round(num(nm[k + sfx]) * f * 10) / 10;
  let e;
  if (perServ != null){
    /* "1 can (355 mL)" -> unit "can"; otherwise "serving". */
    const m = String(p.serving_size || '').match(/^\s*1\s+([a-z][a-z ]{1,14}?)\s*(\(|$)/i), unit = m ? m[1].toLowerCase().replace(/s$/, '') : 'serving';
    e = { name, kcal: Math.round(perServ), p: get('proteins', '_serving'), c: get('carbohydrates', '_serving'), f: get('fat', '_serving'), fiber: get('fiber', '_serving'), sugar: get('sugars', '_serving'), sodium: Math.round(num(nm.sodium_serving) * 1000),
      ai: { unit, qty: 1, g: g > 0 ? g : 0, units: g > 0 ? [{ u: unit, g }] : [] } };
  } else {
    const q = g > 0 ? g : 100, f = q / 100;
    e = { name, kcal: Math.round(per100 * f), p: get('proteins', '_100g', f), c: get('carbohydrates', '_100g', f), f: get('fat', '_100g', f), fiber: get('fiber', '_100g', f), sugar: get('sugars', '_100g', f), sodium: Math.round(num(nm.sodium_100g) * 1000 * f),
      ai: { unit: 'g', qty: q, g: 1, units: [{ u: 'g', g: 1 }] } };
  }
  return Object.assign(e, { src: 'off', off: code, meal: mealFor(new Date()) });
}
function looking(t){ const l = $('#camLook'); l.textContent = t; l.hidden = !t; }
async function found(code){
  if (window.fx) fx.pop();
  on = false; clearInterval(timer); timer = 0;
  try { video.pause(); } catch {}
  looking('Looking it up...');
  run(code);
}
async function run(code){
  let p;
  try { p = await fetchProduct(offCode(code)); }
  catch { looking(''); return fail('Couldn’t reach the food database. Check your connection.', [['Try again', () => { looking('Looking it up...'); $('#camMsg').hidden = true; run(code); }]]); }
  looking('');
  if (!p) return fail('We could not find this product', null, 'Not every product is in the free database.');
  const e = entryOf(p, code);
  if (!e) return fail('We found it, but it has no nutrition facts.', null, (p.product_name || p.brands || '').trim());
  resume(true);
  openMealItems({ src: 'barcode', entries: [e], done: () => { if (cam.open) cam.close(); } });
}
/* Not found, no nutrition, or offline: a message with Try again, Describe it (uses AI) and Close. */
function fail(title, buttons, sub){
  const box = $('#camMsg'); box.innerHTML = '';
  const p = document.createElement('p'); p.textContent = title; box.append(p);
  if (sub){ const s = document.createElement('p'); s.className = 'cam-steps'; s.textContent = sub; box.append(s); }
  const b = (t, f, cls) => { const x = document.createElement('button'); x.type = 'button'; x.className = cls; x.textContent = t; x.onclick = f; box.append(x); };
  (buttons || [['Try again', () => resume()]]).forEach(([t, f]) => b(t, f, 'btn primary'));
  if (!buttons) b('Describe it', () => { cam.close(); if (window.openDescribe) openDescribe(); }, 'btn');
  b('Close', () => cam.close(), 'linkbtn');
  box.hidden = false; cam.dataset.state = 'msg'; $('#camBcFrame').hidden = true; $('#camHint').hidden = true;
}
/* Back to scanning (camera running again). */
function resume(quiet){
  $('#camMsg').hidden = true; cam.dataset.state = 'live'; $('#camHint').hidden = false;
  video.play().catch(() => {});
  setMode(true);
  if (quiet) { on = false; clearInterval(timer); timer = 0; }   // the sheet is on top; "+" starts scanning again
}
window.barcodeTest = { checkOk, offCode, entryOf, makeReader, fetchProduct };
})();
