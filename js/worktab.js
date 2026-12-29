/* The lists on the Workouts tab: today's planned workout, today's workouts with their totals, and the ones from the six days before.
   They hold workouts logged here and workouts synced from the workout app (js/workouts.js). */
const WEEK_DAYS = 6;
/* Colour and line drawing for each kind of workout, the same as in the workout app. */
const WORK_PICS = {
  Walk: ['mint', 'M10.2 4a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M12 8.5l-1 6 3 2.5 1 5M11 14.5l-1.5 3.5-2 4M8 12.5l.8-3 3.2-1.2 2 2.7 2.5 1'],
  Run: ['pink', 'M13.2 4a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M5.5 10l3-2.5 4.5 1-2.5 5.5 3.5 2.5-1 5.5M10 15l-1.5 3H4.5M13 8.5l2 3 3.5-.5'],
  Hike: ['butter', 'M9.2 4a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M11 8.5l-1 6 3 2.5 1 5M10 14.5l-1.5 3.5-2 4M7 12.5l.8-3 3.2-1.2 2 2.7 4.5 1M18 9.5v12.5'],
  Bike: ['butter', 'M1.7 16.5a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0M14.7 16.5a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0M5.5 16.5l4-7.5h5.5l3.5 7.5M9.5 9l3 7.5M12.5 16.5L15 9l-1-3h3M8 6.5h3'],
  Swim: ['sky', 'M15 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M3 14.5l7-3.5-2-3 5-2M2.5 18c1.6-1.3 3.2-1.3 4.8 0s3.2 1.3 4.7 0 3.2-1.3 4.8 0 3.2 1.3 4.7 0'],
  Row: ['sky', 'M3 14.5h18l-3 4.5H6zM16.5 14.5L7 5M5 3l3.5 3.5'],
  Yoga: ['lilac', 'M10.2 4.5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M12 8.5v6M12 9.5l-5 5.5M12 9.5l5 5.5M4 19.5c4 0 5-5 8-5s4 5 8 5M8 20.5h8'],
  Dance: ['pink', 'M9 18V6l10-2v12M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M14 16a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0'],
  Class: ['lilac', 'M9.5 6.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M3.2 9a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M17.2 9a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M7 20v-4a5 5 0 0 1 10 0v4M2 19v-2.5a3 3 0 0 1 3-3M22 19v-2.5a3 3 0 0 0-3-3'],
  Strength: ['sky', 'M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11'],
  Sport: ['mint', 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M5.5 5.7c3.5 3.5 3.5 9.1 0 12.6M18.5 5.7c-3.5 3.5-3.5 9.1 0 12.6M3 12h18M12 3v18'],
  Climb: ['mint', 'M2.5 19.5L9 6.5l4.2 7.5 2.3-3 6 8.5z'],
};
const HEALTH_PIC = ['pink', 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'];
const workPic = w => w.src === 'Apple Health' ? HEALTH_PIC : WORK_PICS[w.kind] || WORK_PICS.Strength;

/* `off`: shown, but not counted. Without calories the row has no number. */
function workRow(w, note, onDelete, off){
  const [color, path] = workPic(w), row = h('div', { class: 'wk-row' + (off ? ' off' : '') }), pic = h('span', { class: 'wk-pic' });
  pic.style.cssText = `background:var(--${color});color:var(--${color}-ink)`;
  pic.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
  row.append(pic,
    h('div', { class: 'wk-t' }, h('strong', { text: w.name }), h('small', { text: off ? `${note}, not counted` : note })));
  if (w.kcal != null) row.append(h('div', { class: 'wk-kc' }, Math.round(w.kcal).toLocaleString(), h('small', { text: 'kcal' })));
  if (onDelete){
    const del = h('button', { type: 'button', class: 'wk-del', 'aria-label': 'Delete ' + w.name });
    del.innerHTML = ico('trash'); del.onclick = onDelete;
    row.append(del);
  }
  return row;
}
/* Under a workout on a day with an Apple Health number: whether that number already has this workout in it.
   It sets itself by the times (Workouts.onTop) until the person changes it. */
function healthSwitch(w, list){
  const input = h('input', { type: 'checkbox', 'aria-label': `${w.name} is included in Apple Health` });
  input.checked = !Workouts.onTop(w, list);
  input.onchange = () => { w.extra = !input.checked; saveDays(); render(); };
  return h('div', { class: 'wk-in' }, h('span', { text: 'Included in Apple Health' }), h('label', { class: 'sw' }, input, h('span')));
}
/* A workout's row, with the switch under it when the day has an Apple Health number. */
function workItem(w, list, note, onDelete){
  const row = workRow(w, note, onDelete, !Workouts.counts(w, list));
  return w.src !== 'Apple Health' && Workouts.hasHealth(list) ? h('div', { class: 'wk-item' }, row, healthSwitch(w, list)) : row;
}
function workTile(value, label){ return h('div', {}, h('b', { text: value }), h('span', { text: label })); }

/* Today's workout from the plan in the workout app, until it is done. On a rest day, the next one. */
function renderPlanned(d){
  const box = $('#wPlan'), key = dayKey(), done = d.workouts.some(w => w.app && w.kind === 'Workout');
  const plan = (window.yumApi ? yumApi.workoutPlan() : []).filter(p => p && p.name && p.date >= key), now = plan.find(p => p.date === key), next = plan[0];
  box.hidden = done || !next; box.replaceChildren();
  if (box.hidden) return;
  box.append(h('h2', { text: "Today's plan" }));
  if (now) return box.append(workRow({ name: now.name, kind: 'Workout' }, Workouts.line({ ...now, kind: 'Workout', app: true })));
  const [y, m, day] = next.date.split('-').map(Number), away = Math.round((new Date(y, m - 1, day) - new Date(new Date().setHours(0, 0, 0, 0))) / 864e5);
  const when = away === 1 ? 'tomorrow' : new Date(y, m - 1, day).toLocaleDateString(undefined, away < 7 ? { weekday: 'long' } : { month: 'short', day: 'numeric' });
  box.append(workRow({ name: 'Rest day', kind: 'Yoga' }, `Next: ${next.name}, ${when}`));
}
function renderToday(d, G){
  const box = $('#wToday'), list = [...d.workouts].sort((a, b) => (b.src === 'Apple Health') - (a.src === 'Apple Health'));
  box.hidden = !list.length; box.replaceChildren();
  if (box.hidden) return;
  const minutes = list.reduce((sum, w) => sum + (w.minutes || 0), 0), burn = `${Math.round(G.burn).toLocaleString()} kcal`;
  box.append(h('h2', { text: 'Today' }));
  const sum = h('div', { class: 'wk-sum' });
  if (minutes) sum.append(workTile(Workouts.time(minutes), 'Exercise'));
  sum.append(workTile(burn, !G.fromBurn ? 'Burned' : G.fromBurn === G.burn ? 'Added to goal' : `${Math.round(G.fromBurn).toLocaleString()} added to goal`));
  box.append(sum);
  /* A synced workout is deleted in the workout app; here it would only come back. */
  const synced = !!(window.yumApi && yumApi.connected());
  list.forEach(w => box.append(workItem(w, list, Workouts.line(w), w.app && synced ? null
    : () => { d.workouts = d.workouts.filter(x => x.id !== w.id); saveDays(); render(); })));
  if (!Workouts.hasHealth(list) && list.some(w => w.app && !w.given)) box.append(h('p', { class: 'hint', text: 'Calories are estimated from the time and your weight.' }));
}
function renderWeek(){
  const box = $('#wWeek'), rows = [];
  for (let back = 1; back <= WEEK_DAYS; back++){
    const date = new Date(); date.setDate(date.getDate() - back);
    const day = back === 1 ? 'Yesterday' : date.toLocaleDateString(undefined, { weekday: 'long' });
    ((days[dayKey(date)] || {}).workouts || []).forEach((w, i, list) => rows.push(workItem(w, list, `${day}, ${Workouts.line(w)}`, null)));
  }
  box.hidden = !rows.length;
  box.replaceChildren(h('h2', { text: 'Earlier this week' }), ...rows);
}
function renderWorkouts(d, G){
  renderPlanned(d); renderToday(d, G); renderWeek();
  $('#wLog').hidden = !!(window.yumApi && yumApi.linked('workouts'));   // workouts are logged in the workout app then
}
