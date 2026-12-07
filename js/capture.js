/* ---------- Phase 2 logging: in-app camera, the white Describe page, and the meal summary ----------
   Both flows end on the meal summary (js/meal.js), which holds the meal type in its time sheet. */
(function(){
const isFutureDay = () => !!activeDay && activeDay > dayKey();
/* where the person is eating: the location pill (js/where.js); waits up to 2 s while it is still finding */
const hallNow = () => window.whereApi ? whereApi.hall() : Promise.resolve(asks() ? ($('#where').value || '') : '');

/* Both flows go to the meal summary (js/meal.js). The Describe page or the camera stays open behind it. */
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
  const bc = cam.classList.contains('bc');
  $('#camGuide').hidden = s !== 'live' || bc;
  $('#camBcFrame').hidden = s !== 'live' || !bc;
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
function openCamera(keep){
  if (isFutureDay()) selectDay(dayKey());
  cam.showModal();
  if (!keep && window.whereApi && !$('#descDlg').open) whereApi.start();   // a new logging session: detect again
  /* No key: photos need the AI, but barcode scanning doesn't, so the bar (with the barcode button) stays. */
  if (!aiKey() && !cam.classList.contains('bc')){ stopCam(); camState('msg'); return keyMsg($('#camMsg')); }
  if (!stream) startCam();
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
/* The barcode button switches to barcode scanning (js/barcode.js). */
window.camStart = startCam;
window.camPlate = () => { if (!aiKey()){ stopCam(); camState('msg'); keyMsg($('#camMsg')); } else if (stream) camState('live'); else startCam(); };
$('#camFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { review(await shrink(f)); } catch (err) { camMsg(err.message, 'Back to camera', startCam); }
};
$('#camRetake').onclick = startCam;
let camSending = false;
$('#camUse').onclick = async () => {
  if (!shot || camSending) return;
  camSending = true; $('#camUse').disabled = true;
  try { await openMeal({ src: 'cam', img: shot, hall: await hallNow(), done: closeAll }); }
  finally { camSending = false; $('#camUse').disabled = false; }
};
$('#camClose').onclick = () => cam.close();
cam.addEventListener('close', () => { stopCam(); shot = null; const st = window.mealState && mealState(); if (st && (st.src === 'cam' || st.src === 'barcode')) mealDrop(); });
cam.addEventListener('cancel', e => { if (cam.dataset.state === 'busy') e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stopCam(); else if (!document.hidden && cam.open && cam.dataset.state === 'live') startCam(); });

/* =================== Describe =================== */
const desc = $('#descDlg'), ta = $('#descText');
/* Must run inside the tap so iPhone brings the keyboard up. */
function openDescribe(keep){
  if (isFutureDay()) selectDay(dayKey());
  if (!keep && window.whereApi && !cam.open) whereApi.start();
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
const syncSend = () => { $('#descSend').disabled = sending || !ta.value.trim(); };
ta.addEventListener('input', () => { syncSend(); $('#descErr').textContent = ''; });
/* Send is disabled from the tap until the sheet has filled in, so a double tap can never add the meal twice. */
let sending = false;
$('#descSend').onclick = async () => {
  const text = ta.value.trim(); if (!text || sending) return;
  sending = true; $('#descSend').disabled = true;
  $('#descErr').textContent = '';
  ta.blur();
  const st = window.mealState && mealState(), adding = !!(st && st.adding);
  try {
    const run = openMeal({ src: adding ? st.src : 'desc', text, hall: await hallNow(), done: () => { ta.value = ''; syncSend(); closeAll(); } });
    if (adding){ ta.value = ''; }
    await run;
  } finally { sending = false; syncSend(); }
};
/* "+" on My meal: back to an empty Describe text area with the keyboard up (must run inside the tap). */
window.describeMore = () => {
  if (!desc.open){ $('#descKey').hidden = true; ta.hidden = false; $('#descSend').hidden = false; document.documentElement.classList.add('desc-open'); desc.showModal(); }
  ta.value = ''; syncSend(); ta.focus({ preventScroll: true }); fitSend();
};
$('#descClose').onclick = () => desc.close();
desc.addEventListener('close', () => {
  const st = window.mealState && mealState();   // closed while adding a food to a scanned meal: back to that meal
  if (st && st.adding){ if (st.src === 'cam' && cam.open) mealReopen(); else mealDrop(); }
  else if (st && st.src === 'desc') mealDrop(); $('#descErr').textContent = ''; document.documentElement.classList.remove('desc-open'); desc.style.height = desc.style.top = ''; });

window.openCamera = openCamera;
window.openDescribe = openDescribe;
window.closeCapture = closeAll;
syncSend();
})();
