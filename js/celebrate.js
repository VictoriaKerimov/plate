/* ---------- Full-page celebrations (spec section 4: streak and ending a fast) ----------
   Cover the whole screen above everything (bottom bar included) on a softly dimmed backdrop, stay about 3 seconds,
   then fade away by themselves. A tap anywhere dismisses early. With "reduce motion" on, a still version shows for
   about 1.5 seconds. Positive only: nothing plays for a broken streak or a missed goal. */
(function(){
const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur = null;
function petOf(mood){
  const p = (typeof profile !== 'undefined' && profile && profile.pet) || {};
  return typeof petSVG === 'function' ? petSVG(p.species || 'fox', mood, p.name || 'Your pet') : '';
}
function show(cls, html, after){
  if (cur) cur.remove();
  const el = document.createElement('div');
  el.className = 'celeb ' + cls + (reduce() ? ' still' : '');
  el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<div class="celeb-in">${html}</div>`;
  /* A dialog that is open sits in the top layer, so the overlay goes inside it to stay on top. */
  const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  host.append(el); cur = el;
  let gone = false;
  const close = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => { el.remove(); if (cur === el) cur = null; }, 300); };
  el.addEventListener('pointerdown', close);
  requestAnimationFrame(() => el.classList.add('in'));
  if (after && !reduce()) after(el);
  setTimeout(close, reduce() ? 1500 : 3000);
}

/* Streak: plays when the streak goes up, and the first time the app is opened each day with a streak of 1 or more,
   at most once a day in total. The number counts up from the old value to the new one. */
const SKEY = 'plate.streakAnim';
let opened = false;
function streakCheck(){
  const opening = !opened; opened = true;
  if (typeof streakCount !== 'function' || typeof profile === 'undefined' || !profile){ opened = false; return; }
  const n = streakCount(), st = store.get(SKEY, {}), today = dayKey();
  const seen = st.n || 0;
  if (st.day !== today && n >= 1 && (opening || n > seen)){
    store.set(SKEY, { day: today, n });
    if (!opening && n > seen && window.fx) fx.jingle();   // a streak gained by logging (never at app start)
    playStreak(n > seen ? seen : 0, n);
  } else if (n !== seen) store.set(SKEY, Object.assign(st, { n }));
}
function playStreak(from, to){
  const embers = [0, 1, 2, 3, 4, 5].map(i => `<i style="--x:${(i - 2.5) * 22}px;--d:${(i % 3) * .25}s"></i>`).join('');
  show('celeb-streak', `<div class="celeb-row"><div class="celeb-fire">${ico('fire')}<div class="celeb-embers" aria-hidden="true">${embers}</div></div><div class="celeb-pet">${petOf('excited')}</div></div>
    <p class="celeb-big"><b class="celeb-n">${reduce() ? to : from}</b> day streak!</p>`, el => {
    const b = el.querySelector('.celeb-n'), t0 = performance.now() + 350, dur = 900;
    const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / dur)); b.textContent = Math.round(from + (to - from) * k); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
window.streakCheck = streakCheck;

/* End fast: right after END. Goal reached: confetti, a big green check, "Fast complete!" and the length.
   Ended early: a calm version, no confetti, "Nice work, 11h 5m". */
function fastEnded(x){
  if (window.fx) fx.chime();
  const len = x.end - x.start, m = Math.max(0, Math.floor(len / 6e4)), txt = `${Math.floor(m / 60)}h ${m % 60}m`;
  const done = !(x.goal > 0) || len >= x.goal * 36e5 - 3e4;
  if (done){
    const cols = ['#7a5cff', '#ffc94d', '#5db7f2', '#ff7b6b', '#5cc08a'];
    const conf = Array.from({ length: 28 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}vw;--r:${Math.round(Math.random() * 360)}deg;--d:${(Math.random() * .6).toFixed(2)}s;background:${cols[i % cols.length]}"></i>`).join('');
    show('celeb-fast done', `<div class="celeb-conf" aria-hidden="true">${conf}</div><div class="celeb-row"><div class="celeb-check">${ico('check')}</div><div class="celeb-pet">${petOf('excited')}</div></div>
      <p class="celeb-big">Fast complete!</p><p class="celeb-sub">${txt}</p>`);
  } else {
    show('celeb-fast calm', `<div class="celeb-row"><div class="celeb-pet solo">${petOf(typeof isCheatDay === 'function' && isCheatDay(dayKey()) ? 'happy' : 'gentle')}</div></div><p class="celeb-big">Nice work, ${txt}</p>`);
  }
}
window.onFastEnded = fastEnded;
})();
