/* ---------- Phase 2 logging: in-app camera, the white Describe page, and the estimate card ----------
   Both flows end on the estimate card (#estDlg), which has the meal type picker. */
(function(){
const isFutureDay = () => !!activeDay && activeDay > dayKey();
const hallNow = () => asks() ? ($('#where').value || '') : '';   // the default location / location guess

/* ---- estimate card: editable items, totals, meal type. Resolves true when logged. ---- */
function showEstimate(r, img){
  return new Promise(res => {
    const dlg = $('#estDlg'), box = $('#estItems');
    $('#estImg').hidden = !img; if (img) $('#estImg').src = img;
    const draw = () => {
      box.innerHTML = '';
      r.made.forEach((e, i) => {
        const row = document.createElement('div'); row.className = 'entry tap';
        row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', 'Edit ' + e.name);
        const open = () => openEdit(e.id, e, draw);
        row.onclick = open; row.onkeydown = ev => { if (ev.key === 'Enter') open(); };
        const info = document.createElement('div'), s = document.createElement('strong'), m = document.createElement('small');
        s.textContent = e.name;
        m.textContent = [amtText(e) || (e.ing && e.ing.length > 1 ? e.ing.length + ' ingredients' : ''), `P ${Math.round(e.p)}g · C ${Math.round(e.c)}g · F ${Math.round(e.f)}g`].filter(Boolean).join(' · ');
        info.append(s, m);
        if (r.tags.has(e.id)){ const tg = document.createElement('small'); tg.textContent = r.tags.get(e.id); info.append(tg); }
        const kc = document.createElement('span'); kc.className = 'kc'; kc.textContent = Math.round(e.kcal) + ' cal';
        const del = document.createElement('button'); del.type = 'button'; del.textContent = '×'; del.setAttribute('aria-label', 'Remove ' + e.name);
        del.onclick = ev => { ev.stopPropagation(); r.made.splice(i, 1); draw(); };
        row.append(info, kc, del); box.append(row);
      });
      const t = r.made.reduce((a, e) => ({ kcal: a.kcal + num(e.kcal), p: a.p + num(e.p), c: a.c + num(e.c), f: a.f + num(e.f) }), { kcal: 0, p: 0, c: 0, f: 0 });
      $('#estKcal').innerHTML = `${Math.round(t.kcal).toLocaleString()}<small> kcal</small>`;
      $('#estMac').textContent = `Protein ${Math.round(t.p)}g · Carbs ${Math.round(t.c)}g · Fat ${Math.round(t.f)}g`;
      const notes = [];
      if (r.w > 0) notes.push(`Also adds ${r.w} oz of water.`);
      const h = r.made.length && r.made[0].hall; if (h && h !== 'none') notes.push(`Location: ${hallName(h)}`);
      $('#estNote').textContent = notes.join(' ');
      $('#estYes').disabled = !r.made.length && !(r.w > 0);
    };
    const m = mealFor(new Date());
    document.querySelectorAll('input[name=estMeal]').forEach(x => x.checked = x.value === m);
    draw();
    let done = false;
    const fin = ok => {
      if (done) return; done = true;
      if (ok){
        const meal = (document.querySelector('input[name=estMeal]:checked') || {}).value || m;
        r.made.forEach(e => { e.meal = meal; });
      }
      if (dlg.open) dlg.close();
      res(ok);
    };
    $('#estYes').onclick = () => fin(true);
    $('#estNo').onclick = () => fin(false);
    dlg.onclose = () => fin(false);
    dlg.showModal();
  });
}

/* Shared: estimate, then show the card, then log. Returns true if logged, false if not; throws on errors. */
async function runEstimate(text, img){
  const r = await estimateFood({ text, photo: img, meal: mealFor(new Date()), hall: hallNow() });
  if (r.cancelled) return false;
  if (!(await showEstimate(r, img))) return false;
  commitLog(r.made, r.w, r.msg);
  return true;
}

/* ---- the "Add an API key" message, shared by the camera and Describe ---- */
function keyMsg(box){
  box.innerHTML = '';
  const p = document.createElement('p'); p.textContent = 'Add an API key to use this';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn'; b.textContent = 'How to get a free key';
  b.onclick = () => { closeAll(); openSetup('key'); };
  box.append(p, b); box.hidden = false;
}
function closeAll(){ ['#camDlg', '#descDlg'].forEach(s => { const d = $(s); if (d.open) d.close(); }); }

/* =================== Camera =================== */
const cam = $('#camDlg'), video = $('#camVideo');
let stream = null, shot = null;
function stopCam(){ if (stream){ stream.getTracks().forEach(t => t.stop()); stream = null; } video.srcObject = null; }
function camState(s){   // live | review | busy | msg
  cam.dataset.state = s;
  $('#camBar').hidden = s === 'review' || s === 'busy';
  $('#camReview').hidden = s !== 'review';
  $('#camBusy').hidden = s !== 'busy';
  $('#camShot').hidden = !(s === 'review' || s === 'busy');
  $('#camGuide').hidden = s !== 'live';
  $('#camHint').hidden = s !== 'live';
  if (s !== 'msg') $('#camMsg').hidden = true;
}
function camMsg(text, btnText, onBtn, extra){
  const box = $('#camMsg'); box.innerHTML = '';
  const p = document.createElement('p'); p.textContent = text; box.append(p);
  if (btnText){ const b = document.createElement('button'); b.type = 'button'; b.className = 'btn primary'; b.textContent = btnText; b.onclick = onBtn; box.append(b); }
  if (extra) box.append(extra);
  box.hidden = false; camState('msg');
}
function deniedMsg(){
  const steps = document.createElement('p'); steps.className = 'cam-steps'; steps.hidden = true;
  steps.textContent = 'On iPhone, open the Settings app, go to Safari (under Apps on newer iPhones), tap Camera and choose Allow. Then come back here.';
  const again = document.createElement('button'); again.type = 'button'; again.className = 'linkbtn'; again.textContent = 'Try again'; again.onclick = startCam;
  const wrap = document.createElement('div'); wrap.append(steps, again);
  camMsg('Allow access to your camera to log and analyze meals', 'Open settings', () => { steps.hidden = false; }, wrap);
}
async function startCam(){
  stopCam(); shot = null; camState('live');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    return camMsg('The camera can’t open here. Use the photo button to pick or take a photo.');
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false });
    if (!cam.open){ stopCam(); return; }
    video.srcObject = stream; await video.play().catch(() => {});
  } catch (err) {
    if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) deniedMsg();
    else camMsg('The camera can’t open right now. Use the photo button to pick or take a photo.');
  }
}
function openCamera(){
  if (isFutureDay()) selectDay(dayKey());
  cam.showModal();
  if (!aiKey()){ camState('msg'); $('#camBar').hidden = true; return keyMsg($('#camMsg')); }
  startCam();
}
function review(img){ shot = img; $('#camShot').src = img; stopCam(); camState('review'); }
$('#camShutter').onclick = () => {
  if (!stream || !video.videoWidth) return;
  const vw = video.videoWidth, vh = video.videoHeight, s = Math.min(1, 1024 / Math.max(vw, vh));
  const cv = document.createElement('canvas'); cv.width = Math.round(vw * s); cv.height = Math.round(vh * s);
  cv.getContext('2d').drawImage(video, 0, 0, cv.width, cv.height);
  review(cv.toDataURL('image/jpeg', .82));
};
$('#camGallery').onclick = () => $('#camFile').click();
$('#camFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { review(await shrink(f)); } catch (err) { camMsg(err.message, 'Back to camera', startCam); }
};
$('#camRetake').onclick = startCam;
$('#camUse').onclick = async () => {
  if (!shot) return;
  camState('busy');
  try {
    const img = shot;
    if (await runEstimate('', img)) closeAll();
    else camState('review');
  } catch (err) { camMsg(err.message, 'Try again', () => camState('review')); $('#camShot').hidden = false; }
};
$('#camClose').onclick = () => cam.close();
cam.addEventListener('close', () => { stopCam(); shot = null; });
cam.addEventListener('cancel', e => { if (cam.dataset.state === 'busy') e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stopCam(); else if (!document.hidden && cam.open && cam.dataset.state === 'live') startCam(); });

/* =================== Describe =================== */
const desc = $('#descDlg'), ta = $('#descText');
/* Must run inside the tap so iPhone brings the keyboard up. */
function openDescribe(){
  if (isFutureDay()) selectDay(dayKey());
  const none = !aiKey();
  ta.hidden = none; $('#descSend').hidden = none; $('#descErr').textContent = '';
  if (none) keyMsg($('#descKey')); else $('#descKey').hidden = true;
  document.documentElement.classList.add('desc-open');   // page and body never scroll while Describe is open
  desc.showModal();
  if (!none){ ta.focus({ preventScroll: true }); }
  fitSend();
}
/* Keep the send button just above the keyboard. */
/* The page is fixed to the visual viewport (its height and offset), so when the keyboard opens nothing scrolls out of
   view: the hint and text stay at the top and only the send button rides above the keyboard. */
function fitSend(){
  if (!desc.open) return;
  const vv = window.visualViewport;
  const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
  if (vv){ desc.style.height = vv.height + 'px'; desc.style.top = vv.offsetTop + 'px'; }
  if (window.scrollY && document.documentElement.classList.contains('desc-open')) desc.scrollTop = 0;
  const safe = kb ? '0px' : 'env(safe-area-inset-bottom)';
  $('#descSend').style.bottom = `calc(14px + ${safe})`;
  $('#descErr').style.bottom = `calc(28px + ${safe})`;
}
if (window.visualViewport){ visualViewport.addEventListener('resize', fitSend); visualViewport.addEventListener('scroll', fitSend); }
const syncSend = () => { $('#descSend').disabled = !ta.value.trim(); };
ta.addEventListener('input', () => { syncSend(); $('#descErr').textContent = ''; });
$('#descSend').onclick = async () => {
  const text = ta.value.trim(); if (!text) return;
  const b = $('#descSend'); b.disabled = true; b.classList.add('busy'); $('#descErr').textContent = 'Estimating…';
  ta.blur();
  try {
    const ok = await runEstimate(text, null);
    if (ok){ ta.value = ''; closeAll(); }
    $('#descErr').textContent = '';
  } catch (err) { $('#descErr').textContent = err.message; }
  finally { b.classList.remove('busy'); syncSend(); }
};
$('#descClose').onclick = () => desc.close();
desc.addEventListener('close', () => { $('#descErr').textContent = ''; document.documentElement.classList.remove('desc-open'); desc.style.height = desc.style.top = ''; });

window.openCamera = openCamera;
window.openDescribe = openDescribe;
window.showEstimate = showEstimate;
syncSend();
})();
