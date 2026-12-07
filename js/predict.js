/* ---------- Weight prediction card on the Goal page (spec 11b, Goal item 4) ----------
   The line starts at "Now" (the latest weekly average of logged weights, else the setup weight) and steps one week at
   a time: weight change = (the baseline goal at that weight - maintenance at that weight) x 7 / 3,500 lb. Calculated
   goals follow the plan (a straight line at the pace); My own number keeps the typed calories, so the line flattens.
   It stops at the target for Lose and Gain. Left of "Now" the last 3 weekly averages are drawn in ink. When the line
   is longer than about 26 weeks the chart scrolls sideways with a thumb bar and a "Now" button. Tap to read a point.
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

    /* reading a point: the logged line left of now, the prediction right of it */
    const valueAt = t => {
      const src = t <= now ? [...past, { t: now, lb: f.start }] : f.pts;
      if (!src.length || t < src[0].t - WK / 2 || t > src[src.length - 1].t + WK / 4) return null;
      if (t <= src[0].t) return src[0].lb;
      for (let i = 1; i < src.length; i++) if (t <= src[i].t){ const a = src[i - 1], b = src[i]; return a.lb + (b.lb - a.lb) * (t - a.t) / (b.t - a.t || 1); }
      return src[src.length - 1].lb;
    };
    const mark = cx => {
      const t = t0 + (cx - 8) / (W - 24) * (t1 - t0), v = valueAt(t);
      if (v == null){ clear(); return; }
      const x = X(t), y = Y(v);
      mk.setAttribute('x1', x); mk.setAttribute('x2', x); mk.style.display = ''; mdot.setAttribute('cx', x); mdot.setAttribute('cy', y); mdot.style.display = '';
      tip.innerHTML = `${md(t)} · <b>${wtTxt(v)}</b> <small>${t <= now ? 'Logged avg' : 'Predicted'}</small>`; tip.hidden = false;
      const vx = x - sc.scrollLeft + YW; tip.style.left = Math.max(YW, Math.min(wrap.clientWidth - tip.offsetWidth - 4, vx - tip.offsetWidth / 2)) + 'px';
    };
    const clear = () => { mk.style.display = 'none'; mdot.style.display = 'none'; tip.hidden = true; };
    const cxOf = e => e.clientX - svg.getBoundingClientRect().left;
    let down = null;
    svg.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; if (!scrolls && e.pointerType !== 'touch') mark(cxOf(e)); });
    svg.addEventListener('pointermove', e => { if (!down || scrolls) return; if (Math.abs(e.clientX - down.x) > 4 && Math.abs(e.clientX - down.x) > Math.abs(e.clientY - down.y)) mark(cxOf(e)); });
    svg.addEventListener('pointerup', e => { if (down && Math.abs(e.clientX - down.x) < 8 && Math.abs(e.clientY - down.y) < 8) mark(cxOf(e)); down = null; });
    svg.addEventListener('pointercancel', () => { down = null; });

    /* scrolling: thumb bar in step with the chart, opens with Now a third from the left */
    bar.hidden = !scrolls;
    if (!scrolls){ sc.scrollLeft = 0; return; }
    const sync = () => {
      const max = W - viewW, tw = track.clientWidth, thw = Math.max(36, tw * viewW / W);
      thumb.style.width = thw + 'px'; thumb.style.transform = `translateX(${max > 0 ? sc.scrollLeft / max * (tw - thw) : 0}px)`;
      const nx = X(now) - sc.scrollLeft; nowB.hidden = nx >= 0 && nx <= viewW;
      if (!tip.hidden) clear();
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
