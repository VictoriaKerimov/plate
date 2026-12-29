// Tests for js/burn.js: where the daily calorie goal comes from. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { FACTORS, dailyBurn, digestOf, addToGoal, movementOn, dayLeft, breakdown } = require('../js/burn.js');
const body = { kg: 68, cm: 165, age: 20, sex: 'f' };
/* The same shape planCalories (js/setup.js) returns. */
function plan(level, delta, floor = 1200){
  const burn = dailyBurn(body, level), raw = Math.round((burn.maint + delta) / 10) * 10;
  return { ...burn, delta, raw, target: Math.max(floor, raw) };
}

test('resting burn is Mifflin-St Jeor', () => {
  assert.equal(dailyBurn(body, 'light').bmr, 10 * 68 + 6.25 * 165 - 100 - 161);
  assert.equal(dailyBurn({ ...body, sex: 'm' }, 'light').bmr - dailyBurn(body, 'light').bmr, 166);
});
test('digestion is 10% of the total and is not counted twice', () => {
  Object.keys(FACTORS).forEach(level => {
    const b = dailyBurn(body, level);
    assert.ok(Math.abs(b.maint - b.bmr * FACTORS[level]) < 1e-6, level);
    assert.ok(Math.abs(b.bmr + b.move + b.digest - b.maint) < 1e-6, level);
    assert.ok(Math.abs(b.digest - b.maint * 0.1) < 1e-6, level);
    assert.ok(b.move > 0, level);
  });
});
test('digestion climbs with the food logged today', () => {
  assert.deepEqual([0, 300, 1200, 1500].map(digestOf), [0, 30, 120, 150]);
  assert.equal(digestOf(undefined), 0);
});
test('workouts are part of the day\'s movement', () => {
  assert.equal(movementOn(349, 0, 0), 349);
  assert.equal(movementOn(349, 0, 300), 649);
});
test('an Apple Health number replaces the activity level instead of adding to it', () => {
  assert.equal(movementOn(349, 120, 0), 349);
  assert.equal(movementOn(349, 600, 0), 600);
  assert.equal(movementOn(349, 600, 90), 690);
});
test('after an Apple Health number was pasted, the activity level fills in the rest of the day', () => {
  const at = (hour, minute = 0) => dayLeft(new Date(2026, 11, 29, hour, minute));
  assert.deepEqual([at(0, 30), at(7), at(14, 30), at(19), at(22), at(23, 59)], [1, 1, 0.5, 0.2, 0, 0]);
  assert.equal(movementOn(400, 600, 0, at(14, 30)), 800);
  assert.equal(movementOn(400, 600, 90, at(14, 30)), 890);
  assert.equal(movementOn(400, 600, 0, at(22)), 600);
  assert.equal(movementOn(400, 250, 0, at(14, 30)), 450);
  assert.equal(movementOn(400, 100, 0, at(14, 30)), 400);   // a quiet day never goes under the activity level
  assert.equal(movementOn(400, 0, 0, at(14, 30)), 400);     // nothing pasted
});
test('a blank activity level means moderate', () => {
  assert.deepEqual(dailyBurn(body), dailyBurn(body, 'moderate'));
});
test('the rows on screen always add up to the goal', () => {
  [['low', -1000], ['light', -475], ['moderate', 0], ['high', 125], ['extra', 500]].forEach(([level, delta]) => [0, -60, 100].forEach(adj => {
    const pl = plan(level, delta), r = breakdown(pl, pl.target + adj);
    assert.equal(r.rest + r.move + r.digest, r.total);
    assert.equal(r.total + r.change + r.minimum + r.adjust, pl.target + adj);
    assert.ok(Math.abs(r.total - pl.maint) <= 5);
  }));
});
test('a pace below the safe minimum shows what the minimum adds back', () => {
  const pl = plan('low', -1000), r = breakdown(pl, pl.target);
  assert.equal(r.goal, 1200);
  assert.ok(r.minimum > 0);
});
test('exercise uses up the safe minimum before it raises the goal', () => {
  const pl = plan('low', -1000), r = breakdown(pl, pl.target);
  [0, 100, r.minimum, r.minimum + 1, 900].forEach(extra => {
    const day = addToGoal(r.minimum, extra), goal = pl.target + day.added;
    assert.equal(goal, Math.max(1200, pl.raw + extra));
    assert.equal(r.total + extra + r.change + day.minimum, goal);
  });
  assert.deepEqual(addToGoal(0, 300), { minimum: 0, added: 300 });
});
