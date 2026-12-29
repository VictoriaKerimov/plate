// Tests for js/workouts.js: workouts synced from the workout app. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { merge, estimate, burned, line } = require('../js/workouts.js');

const run = { id: 'a', date: '2026-12-24', kind: 'Run', type: 'Cardio', name: 'Run', minutes: 30 };
const lift = { id: 'b', date: '2026-12-25', kind: 'Workout', type: 'Strength', name: 'Full body', minutes: 60 };
const doc = (...done) => ({ v: 1, from: '2026-10-26', done });
const day = workouts => ({ entries: [{ id: 1, kcal: 200 }], water: 8, adds: [], workouts });

test('calories come from the kind, the minutes and the weight, without resting calories', () => {
  assert.equal(estimate(run, 154), 227);
  assert.equal(estimate(lift, 154), 175);
  assert.equal(estimate({ ...lift, warm: { kind: 'Run', minutes: 30 } }, 154), 314);   // half an hour each
  assert.ok(estimate(run, 200) > estimate(run, 120));
  assert.equal(estimate(run, 0), estimate(run, 150));
});
test('workouts land on their own day, once, and the food there is untouched', () => {
  const days = { '2026-12-25': day([]) };
  assert.equal(merge(days, doc(run, lift), 154), true);
  assert.equal(days['2026-12-24'].workouts[0].kcal, 227);
  assert.equal(days['2026-12-25'].workouts.length, 1);
  assert.equal(days['2026-12-25'].entries.length, 1);
  assert.equal(merge(days, doc(run, lift), 154), false);
});
test('a new weight changes only new workouts, a changed workout is worked out again', () => {
  const days = {};
  merge(days, doc(run), 154);
  assert.equal(merge(days, doc(run), 200), false);
  merge(days, doc({ ...run, minutes: 60 }), 154);
  assert.equal(days['2026-12-24'].workouts[0].kcal, 454);
});
test('deleting in the workout app removes it here, but never older days or workouts added here', () => {
  const own = { id: 5, name: 'Dance', kcal: 100, src: 'Entered' }, days = { '2026-12-24': day([own]), '2026-10-01': day([{ id: 'wold', app: true, kcal: 90 }]) };
  merge(days, doc(run), 154);
  assert.equal(days['2026-12-24'].workouts.length, 2);
  merge(days, doc(), 154);
  assert.deepEqual(days['2026-12-24'].workouts, [own]);
  assert.equal(days['2026-10-01'].workouts.length, 1);
});
test('Apple Health numbers win, and nothing is counted twice', () => {
  const days = {};
  merge(days, doc({ ...run, kcal: 312 }), 154);
  const [w] = days['2026-12-24'].workouts;
  assert.equal(w.kcal, 312);
  const list = [w, { id: 1, kcal: 500, src: 'Apple Health' }];
  assert.equal(burned(list), 500);
  assert.equal(burned([...list, { id: 0.5, kcal: 120, src: 'Entered' }]), 500);   // logged before the paste, so already in it
  assert.equal(burned([w, { id: 2, kcal: 50, src: 'Entered' }]), 362);
  assert.equal(burned(undefined), 0);
});
test('a workout Apple Health missed is added on top, and stays that way after a sync', () => {
  const days = {}, health = { id: 1, kcal: 500, src: 'Apple Health' };
  merge(days, doc(run), 154);
  const list = days['2026-12-24'].workouts;
  list.unshift(health);
  assert.equal(burned(list), 500);
  list[1].extra = true;
  assert.equal(burned(list), 727);
  assert.equal(merge(days, doc(run), 154), false);
  merge(days, doc({ ...run, minutes: 60 }), 154);
  assert.equal(burned(days['2026-12-24'].workouts), 954);
});
test('a workout after the Apple Health paste is added on top, one before it is not', () => {
  const at = time => Date.parse(`2026-12-24T${time}:00Z`), health = time => ({ id: at(time), kcal: 500, src: 'Apple Health' });
  const days = {};
  merge(days, doc({ ...run, end: at('17:30') }), 154);
  const [w] = days['2026-12-24'].workouts;
  assert.equal(burned([health('16:50'), w]), 727);
  assert.equal(burned([health('17:40'), w]), 500);   // a newer number has it
  assert.equal(burned([health('17:32'), { ...w, end: at('17:45') }]), 500);   // logged late: most of it was before the paste
  assert.equal(burned([health('17:40'), { ...w, extra: true }]), 727);   // the switch wins
  assert.equal(burned([health('16:50'), { ...w, extra: false }]), 500);
  assert.equal(burned([health('16:50'), { id: at('18:00'), kcal: 100, src: 'Entered' }]), 600);
  assert.equal(burned([health('16:50'), { ...w, end: undefined }]), 500);   // no time known
});
test('switching a later workout off stays after a sync', () => {
  const days = {}, sent = doc({ ...run, end: 5e12 });
  merge(days, sent, 154);
  days['2026-12-24'].workouts[0].extra = false;
  assert.equal(merge(days, sent, 154), false);
  assert.equal(days['2026-12-24'].workouts[0].extra, false);
});
test('the line under a workout says how long and what kind', () => {
  const app = more => ({ app: true, name: 'Full body', kind: 'Workout', type: 'Strength', minutes: 48, ...more });
  assert.equal(line(app()), '48 min, strength');
  assert.equal(line(app({ minutes: 65, warm: { kind: 'Run', minutes: 30 } })), '1 hr 5 min, with 30 min of running');
  assert.equal(line(app({ name: 'Run', kind: 'Run' })), '48 min');
  assert.equal(line({ name: 'Dance', src: 'Entered' }), 'Entered');
});
test('a missing or broken document changes nothing', () => {
  const days = { '2026-12-24': day([{ id: 'wa', app: true, kcal: 90 }]) };
  assert.equal(merge(days, undefined), false);
  assert.equal(merge(days, { v: 1 }), false);
  assert.equal(merge({}, doc({ ...run, date: 'soon' }, { ...run, minutes: -4 }, null)), false);
});
