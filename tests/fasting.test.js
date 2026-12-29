// Tests for the nightly fast in js/fasting.js. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '../js/fasting.js'), 'utf8');
const at = (day, h, m = 0) => new Date(2026, 11, day, h, m).getTime();

/* Runs the file as the page does, with a clock the test sets. */
function app(now, daily, saved = {}){
  const data = structuredClone(saved);
  const clock = { now };
  class FakeDate extends Date {
    constructor(...a){ if (a.length) super(...a); else super(clock.now); }
    static now(){ return clock.now; }
  }
  const box = {
    Date: FakeDate, setInterval(){}, document: { hidden: false, addEventListener(){} }, render(){},
    pad: v => String(v).padStart(2, '0'),
    store: { get: (k, d) => k in data ? structuredClone(data[k]) : d, set: (k, v) => { data[k] = JSON.parse(JSON.stringify(v)); } },
    profile: { food: { fasting: { on: true, hours: 12, daily } } },
  };
  vm.createContext(box);
  vm.runInContext(code, box);
  return { box, data, clock, fast: () => data['plate.fastNow'] || null };
}
const off = { on: false };
const night = since => ({ on: true, start: '21:00', end: '07:00', since });

test('switching the window on during the night shows tonight\'s fast at once', () => {
  const a = app(at(29, 4, 15), off);
  a.box.saveFastWindow(true, '21:00', '07:00');
  assert.equal(a.fast().start, at(28, 21));
  assert.equal(a.fast().until, at(29, 7));
  assert.equal(a.fast().goal, 10);
  assert.equal(a.data['plate.fasts'], undefined);   // earlier nights are not filled in
});
test('a window that was switched on earlier tonight and never started is picked up', () => {
  const a = app(at(29, 4, 15), night(at(28, 23)), { 'plate.fastDaily': { last: at(27, 21) } });
  a.box.syncDailyFast();
  assert.equal(a.fast().start, at(28, 21));
});
test('switching it on in the day waits for the evening', () => {
  const a = app(at(28, 15), off);
  a.box.saveFastWindow(true, '21:00', '07:00');
  assert.equal(a.fast(), null);
  a.clock.now = at(28, 21, 1);
  a.box.syncDailyFast();
  assert.equal(a.fast().start, at(28, 21));
});
test('tonight\'s fast follows new times, even an earlier start', () => {
  const a = app(at(28, 23, 30), night(at(1, 12)), { 'plate.fastDaily': { last: at(27, 23) } });
  a.box.syncDailyFast();
  a.box.saveFastWindow(true, '20:00', '08:00');
  assert.deepEqual([a.fast().start, a.fast().until], [at(28, 20), at(29, 8)]);
  a.box.saveFastWindow(true, '23:45', '08:00');
  assert.equal(a.fast(), null);
  a.clock.now = at(28, 23, 46);
  a.box.syncDailyFast();
  assert.equal(a.fast().start, at(28, 23, 45));
});
test('a fast ended tonight stays ended when a time changes, and restarts from there when switched on again', () => {
  const a = app(at(28, 22), night(at(1, 12)), { 'plate.fastDaily': { last: at(27, 21) } });
  a.box.syncDailyFast();
  a.box.endFast();
  a.clock.now = at(28, 23);
  a.box.syncDailyFast();
  assert.equal(a.fast(), null);
  a.box.saveFastWindow(true, '21:30', '07:00');
  assert.equal(a.fast(), null);
  a.box.saveFastWindow(false, '21:30', '07:00');
  a.box.saveFastWindow(true, '21:30', '07:00');
  assert.equal(a.fast().start, at(28, 22));
  assert.equal(a.fast().goal, 9);
});
test('a fast the user started or edited is left alone', () => {
  const mine = { start: at(28, 18), goal: 16 }, a = app(at(28, 23), off, { 'plate.fastNow': mine });
  a.box.saveFastWindow(true, '21:00', '07:00');
  assert.deepEqual(a.fast(), mine);
  const b = app(at(28, 23), night(at(1, 12)), { 'plate.fastDaily': { last: at(27, 21) } });
  b.box.syncDailyFast();
  b.box.setFastPatch({ start: at(28, 20) });
  b.box.saveFastWindow(true, '21:30', '07:00');
  assert.equal(b.fast().start, at(28, 20));
});
test('nights that passed while the app was closed are saved', () => {
  const a = app(at(29, 12), night(at(20, 12)), { 'plate.fastDaily': { last: at(27, 21) } });
  a.box.syncDailyFast();
  assert.equal(a.fast(), null);
  assert.deepEqual(a.data['plate.fasts'].map(d => [d.start, d.end]), [[at(28, 21), at(29, 7)]]);
});
test('Skip tonight still works, and can be undone', () => {
  const a = app(at(28, 23), off);
  a.box.saveFastWindow(true, '21:00', '07:00');
  a.box.skipTonight(false);
  assert.equal(a.fast(), null);
  a.box.skipTonight(true);
  assert.equal(a.fast().start, at(28, 21));
});
