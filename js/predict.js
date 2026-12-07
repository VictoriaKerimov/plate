/* ---------- Weight prediction card on the Goal page (spec 11b, Goal item 4) ----------
   The line starts at "Now" (the latest weekly average of logged weights, else the setup weight) and steps one week at
   a time: weight change = (the baseline goal at that weight - maintenance at that weight) x 7 / 3,500 lb. Calculated
   goals follow the plan (a straight line at the pace); My own number keeps the typed calories, so the line flattens.
   It stops at the target for Lose and Gain. Left of "Now" the last 3 weekly averages are drawn in ink. When the line
   is longer than about 26 weeks the chart scrolls sideways with a thumb bar and a "Now" button. Tap, or press and hold
   and drag, to read a week.
   Drawn as plain SVG, no chart library. Workouts and cheat days are ignored. */
(function(){
const NS = 'http://www.w3.org/2000/svg', WK = 7 * 864e5, VIEW_WEEKS = 26, H = 200, PAD_T = 22, PAD_B = 26, YW = 44;
const INK = '#2b2240';
const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
const sv = (tag, a) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); return n; };
const metricU = () => typeof isMetric === 'function' && isMetric();
const wt = lb => metricU() ? Math.round(lb * 0.45359237 * 10) / 10 : Math.round(lb);
const unit = () => metricU() ? 'kg' : 'lb';
const wtTxt = lb => `${wt(lb).toLocaleString()} ${unit()}`;
const md = t => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
/* Weeks start on Sunday, like the streak calendar. */
const weekStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay()); return d.getTime(); };

/* Weekly averages of the weight log, oldest first: [{ ws, t (mean time), lb }]. Kept for good; Trends uses them too. */
function weeklyAverages(){
  const by = {};
  store.get('plate.weights', []).forEach(w => { if (!(w.lb > 0)) return; const k = weekStart(w.t); (by[k] ||= []).push(w); });
  return Object.keys(by).map(Number).sort((a, b) => a - b).map(k => {
    const l = by[k]; return { ws: k, t: l.reduce((a, w) => a + w.t, 0) / l.length, lb: l.reduce((a, w) => a + w.lb, 0) / l.length };
  });
}
window.weeklyWeights = weeklyAverages;

/* The forecast from now: [{ t, lb }], plus what kind of line it is. */
function forecast(){
  const P = profile || {}, b0 = Object.assign({}, P.body || {}), avgs = weeklyAverages(), last = avgs[avgs.length - 1];
  const start = last ? last.lb : num(b0.lb);
  b0.lb = start;
  if (!bodyOk(b0)) return null;
  const g = P.goal || {}, type = g.type === 'lose' || g.type === 'gain' ? g.type : 'maintain', target = num(g.target);
  const calc = smartOn(), own = num(P.calGoal) || 2000, adj = num(P.planAdj);
  const goalAt = lb => {
    const b = Object.assign({}, b0, { lb }), pl = planCalories(b, P.activity, g);
    return { maint: pl.maint, kcal: calc ? (adj ? Math.max(pl.floor, pl.target + adj) : pl.target) : own };
  };
  const now = Date.now(), pts = [{ t: now, lb: start }];
  let lb = start, reached = null;
  const aim = calc ? type : (target && type !== 'maintain' ? type : 'none');
  if (calc && type === 'maintain'){
    for (let i = 1; i <= 12; i++) pts.push({ t: now + i * WK, lb: start });
    return { pts, start, type, calc, flat: true, past: avgs.slice(-3).filter(a => a.ws >= weekStart(now) - 2 * WK) };
  }
  for (let i = 1; i <= 104; i++){
    const { maint, kcal } = goalAt(lb), d = (kcal - maint) * 7 / 3500;
    let nl = lb + d;
    if (target && aim === 'lose' && lb > target && nl <= target){ const f = (lb - target) / (lb - nl); pts.push({ t: now + (i - 1 + f) * WK, lb: target }); reached = now + (i - 1 + f) * WK; break; }
    if (target && aim === 'gain' && lb < target && nl >= target){ const f = (target - lb) / (nl - lb); pts.push({ t: now + (i - 1 + f) * WK, lb: target }); reached = now + (i - 1 + f) * WK; break; }
    lb = nl; pts.push({ t: now + i * WK, lb });
    if (i >= 4 && Math.abs(d) < 0.03) break;   // a typed number that has settled: steady from here
    if (lb < 60 || lb > 900) break;
  }
  if (target && ((aim === 'lose' && start <= target) || (aim === 'gain' && start >= target))) reached = null;
  while (pts[pts.length - 1].t < now + 4 * WK - 1){ const p = pts[pts.length - 1]; pts.push({ t: p.t + WK, lb: p.lb }); if (reached) break; }
  const weekly = (pts[Math.min(4, pts.length - 1)].lb - start) / Math.max(1, (pts[Math.min(4, pts.length - 1)].t - now) / WK);
  return { pts, start, type, calc, target, reached, weekly, past: avgs.slice(-3).filter(a => a.ws >= weekStart(now) - 2 * WK) };
}

function summary(f){
  const n = s => `<b>${s}</b>`;
  if (f.flat) return `Staying around ${n(wtTxt(f.start))}`;
  const per = Math.abs(f.weekly), perU = metricU() ? `${+(per * 0.45359237).toFixed(1)} kg` : `${+(Math.round(per * 4) / 4).toFixed(2)} lb`;
  if (per < 0.05){ return `Staying around ${n(wtTxt(f.pts[f.pts.length - 1].lb))}`; }
  const end = f.pts[f.pts.length - 1];
  if (f.reached) return f.weekly < 0 ? `About ${n(perU + ' a week')}, ${n(wtTxt(f.target))} by about ${n(md(f.reached))}` : `About ${n(perU + ' a week')} up to ${n(wtTxt(f.target))} by about ${n(md(f.reached))}`;
  const settled = Math.abs(end.lb - f.pts[Math.max(0, f.pts.length - 2)].lb) < 0.05;
  return settled ? `About ${n(perU + ' a week')} at first, then steady around ${n(wtTxt(end.lb))}` : `About ${n(perU + ' a week')} ${f.weekly < 0 ? 'down' : 'up'}, ${n(wtTxt(end.lb))} by about ${n(md(end.t))}`;
}

/* The card. Returns an element; drawing waits until it is in the page (it needs its width). */
function predictCard(){
  const card = el('div', 'sx-card sx-pad pr-card');
  card.append(el('h3', 'sx-clbl', 'Prediction'));
  const f = profile && forecast();
  if (!f){
    const b = el('button', 'btn wide pr-add', 'Log your weight'); b.type = 'button';
    b.onclick = () => { if (window.openWeight) openWeight(); };
    card.append(el('p', 'pr-none', 'Add your weight in About you to see a prediction'), b);
    return card;
  }
  const wrap = el('div', 'pr-chart'), yax = el('div', 'pr-y'), sc = el('div', 'pr-scroll'), tip = el('div', 'pr-tip');
  tip.hidden = true; wrap.append(yax, sc, tip);
  const bar = el('div', 'pr-bar'), track = el('div', 'pr-track'), thumb = el('div', 'pr-thumb'), nowB = el('button', 'pr-now');
  nowB.type = 'button'; nowB.setAttribute('aria-label', 'Scroll to now'); nowB.innerHTML = ico('target'); nowB.hidden = true;
  track.append(thumb); bar.append(track, nowB); bar.hidden = true;
  const legend = el('div', 'pr-leg'); legend.innerHTML = `<span><i class="pr-ld"></i>Logged (weekly average)</span><span><i class="pr-lp"></i>Prediction</span>`;
  const sum = el('p', 'pr-sum'); sum.innerHTML = summary(f);
  card.append(wrap, bar, sum, legend, el('p', 'pr-honest', 'This is an estimate. Real results change from week to week.'));
  const go = () => { if (!card.isConnected) return requestAnimationFrame(go); draw(); };
  requestAnimationFrame(go);

  function draw(){
    const now = f.pts[0].t, t0 = f.past.length ? Math.min(f.past[0].t, now - WK) : now - WK, t1 = f.pts[f.pts.length - 1].t;
    const viewW = Math.max(200, sc.clientWidth || 280), spanW = (t1 - t0) / WK;
    const scrolls = spanW > VIEW_WEEKS + 0.5, W = scrolls ? Math.round(viewW * spanW / VIEW_WEEKS) : viewW;
    const all = [...f.pts.map(p => p.lb), ...f.past.map(p => p.lb)]; if (f.target && f.type !== 'maintain') all.push(f.target);
    let lo = Math.min(...all), hi = Math.max(...all); if (f.flat){ lo -= 3; hi += 3; }
    const padY = Math.max(1.5, (hi - lo) * 0.12); lo -= padY; hi += padY;
    const X = t => 8 + (t - t0) / (t1 - t0 || 1) * (W - 24), Y = lb => PAD_T + (hi - lb) / (hi - lo) * (H - PAD_T - PAD_B);
    const svg = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'pr-svg', role: 'img', 'aria-label': `Weight prediction. ${sum.textContent}` });
    /* grid and fixed weight labels */
    yax.innerHTML = '';
    for (let i = 0; i < 4; i++){
      const v = hi - (hi - lo) * (i + 0.5) / 4, y = Y(v);
      svg.append(sv('line', { x1: 0, x2: W, y1: y, y2: y, class: 'pr-grid' }));
      const l = el('span', '', String(wt(v))); l.style.top = y + 'px'; yax.append(l);
    }
    /* dates every 4 weeks from now, both ways */
    for (let t = now - Math.floor((now - t0) / (4 * WK)) * 4 * WK; t <= t1; t += 4 * WK){
      if (t < t0) continue;
      const x = X(t), tx = sv('text', { x, y: H - 6, class: 'pr-dl', 'text-anchor': 'middle' }); tx.textContent = t === now ? 'Now' : md(t); svg.append(tx);
    }
    /* Maintain: a soft band about 2 lb either side */
    if (f.flat) svg.append(sv('rect', { x: X(now), y: Y(f.start + 2), width: X(t1) - X(now), height: Y(f.start - 2) - Y(f.start + 2), class: 'pr-band' }));
    /* target */
    if (f.target && f.type !== 'maintain'){
      const y = Y(f.target); svg.append(sv('line', { x1: 0, x2: W, y1: y, y2: y, class: 'pr-tgt' }));
      const tl = sv('text', { x: 6, y: y - 6, class: 'pr-tl' }); tl.textContent = `Target ${wtTxt(f.target)}`; svg.append(tl);
    }
    /* past: weekly averages in ink, gaps between non-neighbouring weeks dotted */
    const past = f.past.map(p => ({ t: Math.min(p.t, now), lb: p.lb }));
    for (let i = 1; i < past.length; i++){
      const gap = Math.round((f.past[i].ws - f.past[i - 1].ws) / WK) > 1;
      svg.append(sv('line', { x1: X(past[i - 1].t), y1: Y(past[i - 1].lb), x2: X(past[i].t), y2: Y(past[i].lb), class: gap ? 'pr-gap' : 'pr-past' }));
    }
    if (past.length && past[past.length - 1].t < now - 36e5) svg.append(sv('line', { x1: X(past[past.length - 1].t), y1: Y(past[past.length - 1].lb), x2: X(now), y2: Y(f.start), class: 'pr-past' }));
    past.forEach(p => svg.append(sv('circle', { cx: X(p.t), cy: Y(p.lb), r: 4.5, class: 'pr-pd' })));
    /* prediction: a smooth accent line, dashed, drawn in */
    const d = f.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.lb).toFixed(1)}`).join(' ');
    const line = sv('path', { d, class: 'pr-line' }); svg.append(line);
    /* now dot and label, flag at the target */
    svg.append(sv('circle', { cx: X(now), cy: Y(f.start), r: 6, class: 'pr-nowdot' }));
    const nl = sv('text', { x: X(now) + 9, y: Y(f.start) - 9, class: 'pr-nl' }); nl.textContent = `Now, ${wtTxt(f.start)}`; svg.append(nl);
    if (f.reached){
      const fx = X(f.reached), fy = Y(f.target);
      svg.append(sv('path', { d: `M${fx},${fy} v-20 l12,5 l-12,5`, class: 'pr-flag' }));
      const fl = sv('text', { x: fx + 2, y: f.weekly < 0 ? fy + 18 : fy - 28, class: 'pr-fl', 'text-anchor': scrolls || fx < W - 90 ? 'start' : 'end' }); fl.textContent = `Around ${md(f.reached)}`; svg.append(fl);
    }
    /* tap marker */
    const mk = sv('line', { y1: PAD_T - 6, y2: H - PAD_B, class: 'pr-mk' }); mk.style.display = 'none'; svg.append(mk);
    const mdot = sv('circle', { r: 5, class: 'pr-mdot' }); mdot.style.display = 'none'; svg.append(mdot);
    sc.innerHTML = ''; sc.append(svg);

    /* draw-in */
    if (!reduce()){
      const L = line.getTotalLength ? line.getTotalLength() : 0;
      if (L){ line.style.strokeDasharray = `${L} ${L}`; line.style.strokeDashoffset = L;
        requestAnimationFrame(() => requestAnimationFrame(() => { line.style.transition = 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)'; line.style.strokeDashoffset = 0;
          setTimeout(() => { line.style.strokeDasharray = ''; line.style.strokeDashoffset = ''; line.style.transition = ''; }, 650); })); }
    }

    /* Inspect a week: weekly columns (invisible), a tinted band, a guide line, a dot on the line and a label.
       Tap places it; press and hold (~350ms, finger still) starts inspect mode, which locks the chart's and the
       page's scrolling while the finger is down; dragging moves it column by column; near an edge it scrolls. */
    const valueAt = t => {
      const src = t <= now ? [...past, { t: now, lb: f.start }] : f.pts;
      if (!src.length || t < src[0].t - WK / 2 || t > src[src.length - 1].t + WK / 4) return null;
      if (t <= src[0].t) return src[0].lb;
      for (let i = 1; i < src.length; i++) if (t <= src[i].t){ const a = src[i - 1], b = src[i]; return a.lb + (b.lb - a.lb) * (t - a.t) / (b.t - a.t || 1); }
      return src[src.length - 1].lb;
    };
    const colW = X(now + WK) - X(now);
    const band = sv('rect', { y: PAD_T - 8, height: H - PAD_B - PAD_T + 8, width: colW, rx: 6, class: 'pr-colband' }); band.style.display = 'none';
    svg.insertBefore(band, svg.firstChild);
    let col = null;
    const colOf = cx => {
      const t = t0 + (cx - 8) / (W - 24) * (t1 - t0), i = Math.round((t - now) / WK);
      const ti = Math.max(t0, Math.min(t1, now + i * WK));
      return valueAt(ti) == null ? null : { i, t: ti };
    };
    const mark = (cx, fingerY) => {
      const c = colOf(cx); if (!c){ clear(); return false; }
      const changed = !col || col.i !== c.i; col = c;
      const v = valueAt(c.t), x = X(c.t), y = Y(v);
      band.setAttribute('x', x - colW / 2); band.style.display = '';
      mk.setAttribute('x1', x); mk.setAttribute('x2', x); mk.style.display = ''; mdot.setAttribute('cx', x); mdot.setAttribute('cy', y); mdot.style.display = '';
      tip.innerHTML = `${md(c.t)} · <b>${wtTxt(v)}</b> <small>· ${c.t < now - 36e5 ? 'Logged average' : c.i === 0 ? 'Now' : 'Predicted'}</small>`; tip.hidden = false;
      const vx = x - sc.scrollLeft + YW, th = tip.offsetHeight || 26;
      let top = y - 14 - th; if (fingerY != null) top = Math.min(top, fingerY - 56 - th);
      if (top < -34) top = y + 14;   // no room above: below the dot
      tip.style.top = top + 'px';
      tip.style.left = Math.max(0, Math.min(wrap.clientWidth - tip.offsetWidth, vx - tip.offsetWidth / 2)) + 'px';
      return changed;
    };
    const clear = () => { col = null; band.style.display = 'none'; mk.style.display = 'none'; mdot.style.display = 'none'; tip.hidden = true; };
    const cxOf = clientX => clientX - svg.getBoundingClientRect().left, fyOf = clientY => clientY - wrap.getBoundingClientRect().top;
    const page = () => wrap.closest('.sx-scroll');
    /* mouse and pen: a click places the marker */
    svg.addEventListener('click', e => { if (e.pointerType === 'touch' || touched) return; mark(cxOf(e.clientX)); });
    /* touch: tap, or press and hold for inspect mode */
    let touched = false, hold = 0, st = null, inspect = false, edgeRaf = 0, lastX = 0, lastY = 0;
    const stopEdge = () => { cancelAnimationFrame(edgeRaf); edgeRaf = 0; };
    const edge = () => {
      stopEdge(); if (!inspect || !scrolls) return;
      const r = sc.getBoundingClientRect(), dir = lastX < r.left + 32 ? -1 : lastX > r.right - 32 ? 1 : 0; if (!dir) return;
      let prev = performance.now();
      const step = now2 => { if (!inspect) return; const dt = (now2 - prev) / 1000; prev = now2; sc.scrollLeft += dir * 120 * dt; if (mark(cxOf(lastX), fyOf(lastY)) && window.fx) fx.tick(); edgeRaf = requestAnimationFrame(step); };
      edgeRaf = requestAnimationFrame(step);
    };
    const end = () => {
      clearTimeout(hold); stopEdge();
      if (inspect){ inspect = false; wrap.classList.remove('inspect'); const pg = page(); if (pg) pg.classList.remove('pr-lock'); }
      st = null;
    };
    svg.addEventListener('touchstart', e => {
      touched = true; if (e.touches.length > 1){ end(); return; }
      const t = e.touches[0]; st = { x: t.clientX, y: t.clientY, moved: false }; lastX = t.clientX; lastY = t.clientY;
      clearTimeout(hold);
      hold = setTimeout(() => {
        if (!st || st.moved) return;
        inspect = true; wrap.classList.add('inspect'); const pg = page(); if (pg) pg.classList.add('pr-lock');
        if (window.fx) fx.tick();
        mark(cxOf(lastX), fyOf(lastY)); edge();
      }, 350);
    }, { passive: true });
    const onMove = e => {
      if (!st) return;
      const t = e.touches[0]; lastX = t.clientX; lastY = t.clientY;
      if (inspect){ e.preventDefault(); if (mark(cxOf(lastX), fyOf(lastY)) && window.fx) fx.tick(); edge(); return; }
      if (Math.abs(t.clientX - st.x) > 8 || Math.abs(t.clientY - st.y) > 8){ st.moved = true; clearTimeout(hold); }
    };
    svg.addEventListener('touchmove', onMove, { passive: false });
    /* the page's own scroller must not move either while inspecting */
    const pg0 = page(); if (pg0 && !pg0._prLock){ pg0._prLock = true; pg0.addEventListener('touchmove', e => { if (pg0.classList.contains('pr-lock')) e.preventDefault(); }, { passive: false }); }
    svg.addEventListener('touchend', () => {
      const tap = st && !st.moved && !inspect; end();
      if (tap){ if (col && col.i === (colOf(cxOf(lastX)) || {}).i) clear(); else mark(cxOf(lastX)); }
    });
    svg.addEventListener('touchcancel', end);
    /* a tap outside the chart clears the marker */
    document.addEventListener('pointerdown', e => { if (col && wrap.isConnected && !wrap.contains(e.target)) clear(); }, true);

    /* scrolling: thumb bar in step with the chart, opens with Now a third from the left */
    bar.hidden = !scrolls;
    if (!scrolls){ sc.scrollLeft = 0; return; }
    const sync = () => {
      const max = W - viewW, tw = track.clientWidth, thw = Math.max(36, tw * viewW / W);
      thumb.style.width = thw + 'px'; thumb.style.transform = `translateX(${max > 0 ? sc.scrollLeft / max * (tw - thw) : 0}px)`;
      const nx = X(now) - sc.scrollLeft; nowB.hidden = nx >= 0 && nx <= viewW;
      if (!tip.hidden && !inspect) clear();
    };
    sc.addEventListener('scroll', sync, { passive: true });
    sc.scrollLeft = Math.max(0, X(now) - viewW / 3);
    nowB.onclick = () => { sc.scrollTo({ left: Math.max(0, X(now) - viewW / 3), behavior: reduce() ? 'auto' : 'smooth' }); };
    let drag = null;
    const toScroll = x => { const tw = track.clientWidth, thw = thumb.offsetWidth, max = W - viewW; sc.scrollLeft = Math.max(0, Math.min(1, x / (tw - thw || 1))) * max; };
    track.addEventListener('pointerdown', e => {
      const r = track.getBoundingClientRect(), tx = new DOMMatrix(getComputedStyle(thumb).transform).m41;
      const onThumb = e.clientX - r.left >= tx && e.clientX - r.left <= tx + thumb.offsetWidth;
      drag = { off: onThumb ? e.clientX - r.left - tx : thumb.offsetWidth / 2 };
      track.setPointerCapture(e.pointerId); toScroll(e.clientX - r.left - drag.off); e.preventDefault();
    });
    track.addEventListener('pointermove', e => { if (drag) toScroll(e.clientX - track.getBoundingClientRect().left - drag.off); });
    const up = () => { drag = null; }; track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
    sync();
  }
  return card;
}
window.predictCard = predictCard;
})();
