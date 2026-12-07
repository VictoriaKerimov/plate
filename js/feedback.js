/* ---------- Sound effects and haptics (spec 11b) ----------
   One function per moment, so every screen calls the same code. Each does nothing when its Settings switch is off
   and never throws. Sounds are made with the Web Audio API (no files), quiet, and only after a tap. Haptics use the
   hidden iOS switch trick (iOS 18+): clicking a <label> for an <input type="checkbox" switch> gives a system tick.
   Android uses navigator.vibrate; anything else simply does nothing. */
(function(){
const soundOn = () => !(typeof profile !== 'undefined' && profile && profile.sound === false);
const hapticsOn = () => !(typeof profile !== 'undefined' && profile && profile.haptics === false);
const VOL = 0.3;

let ctx = null;
function audio(){
  try {
    if (!ctx){
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}
/* The audio context starts on the first tap (browsers only allow sound after one). */
addEventListener('pointerdown', () => { if (soundOn()) audio(); }, { capture: true, once: true });

function note(freq, at, length, volume, wave = 'sine', slideTo = 0){
  const c = audio();
  if (!c) return;
  const start = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume * VOL, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(start);
  osc.stop(start + length + 0.03);
}
function play(fn){
  if (!soundOn()) return;
  try { fn(); } catch {}
}
const SOUNDS = {
  tick: () => note(1900, 0, 0.035, 0.35, 'triangle'),
  pop: () => note(420, 0, 0.09, 0.8, 'sine', 980),
  chime: () => { note(880, 0, 0.35, 0.6); note(1318.5, 0.12, 0.5, 0.55); },
  jingle: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, i * 0.09, i === 3 ? 0.45 : 0.16, 0.55)); }
};

/* Haptics. The switch lives in whichever dialog is on top (anything outside an open modal is inert). */
function hostNow(){
  const open = [...document.querySelectorAll('dialog[open]')];
  const focused = document.activeElement && document.activeElement.closest && document.activeElement.closest('dialog[open]');
  return focused || open[open.length - 1] || document.body;
}
let sw = null;
function hapticTick(){
  if (!hapticsOn()) return;
  try {
    if (navigator.vibrate && !/iPhone|iPad|iPod/.test(navigator.userAgent)){ navigator.vibrate(10); return; }
    if (!sw){
      sw = document.createElement('div');
      sw.className = 'fx-haptic';
      sw.setAttribute('aria-hidden', 'true');
      sw.innerHTML = '<input type="checkbox" switch id="fxHapticSwitch" tabindex="-1"><label for="fxHapticSwitch"></label>';
    }
    const host = hostNow();
    if (sw.parentNode !== host) host.append(sw);
    sw.querySelector('label').click();
  } catch {}
}
function doubleTick(){
  hapticTick();
  setTimeout(hapticTick, 80);
}

window.fx = {
  /* tab switches, switches, the card "+" buttons, picking a choice */
  tick(){ play(SOUNDS.tick); hapticTick(); },
  /* water added, the pet petted */
  pop(){ play(SOUNDS.pop); hapticTick(); },
  /* a meal logged, a fast ended, a daily goal reached */
  chime(){ play(SOUNDS.chime); doubleTick(); },
  /* a streak gained, an award unlocked */
  jingle(){ play(SOUNDS.jingle); doubleTick(); },
  /* one step on a ruler input: a light haptic tick only (no sound while scrolling), at most every 35ms */
  step(){ const n = Date.now(); if (n - (fx._s || 0) < 35) return; fx._s = n; hapticTick(); }
};

/* Taps that always tick: choice chips, the card "+" buttons, and every switch. */
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('.schip, .cplus, .cuptype, .petpick');
  if (t && !t.disabled) fx.tick();
}, true);
document.addEventListener('change', e => {
  if (e.target.matches && e.target.matches('.sw input') && e.target.id !== 'fxHapticSwitch') fx.tick();
}, true);
})();
