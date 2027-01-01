// Tests for js/burn.js: where the daily calorie goal comes from. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { FACTORS, dailyBurn, digestOf, movementOn, startLevel, dayPart, burnedOn, goalFor, carryOf, withCarry } = require('../js/burn.js');
const body = { kg: 68, cm: 165, age: 20, sex: 'f' };
const at = (h, m) => dayPart(new Date(2026, 11, 29, h, m));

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
test('a day starts with resting only, and movement and digestion are added as they happen', () => {
  const burn = dailyBurn(body, 'low'), on = (part, eaten, health = 0, others = 0) => burnedOn({ burn, part, eaten, health, others });
  const rest = Math.round(burn.bmr), move = Math.round(burn.move);
  assert.deepEqual(on(at(0, 0), 0), { rest, move: 0, digest: 0, total: rest });
  assert.equal(on(at(12, 0), 0).move, Math.round(burn.move / 2));
  assert.equal(on(at(12, 0), 500).digest, 50);
  assert.equal(on(1, 0).total, rest + move);
  assert.equal(on(at(6, 0), 0, 600).move, 600);   // Apple Health doesn't climb
  assert.equal(on(at(6, 0), 0, 600, 300).move, 900);
  assert.equal(on(1, 0, 20).move, move);          // and never leaves less than the least movement
});
test('eating the goal all day ends at the same burn as the full-day plan', () => {
  const burn = dailyBurn(body, 'low');
  assert.ok(Math.abs(burnedOn({ burn, part: 1, health: 0, others: 0, eaten: burn.maint }).total - burn.maint) <= 2);
});
test('the activity level is only used when nothing measures the day', () => {
  assert.equal(startLevel('moderate', 0, false), 'moderate');
  assert.equal(startLevel('moderate', 600, false), 'low');
  assert.equal(startLevel('moderate', 0, true), 'low');
  assert.equal(startLevel('moderate', 600, true), 'low');
});
test('a blank activity level means moderate', () => {
  assert.deepEqual(dailyBurn(body), dailyBurn(body, 'moderate'));
});
test('the goal follows the burn, never goes under the safe minimum, and its rows add up', () => {
  [900, 1300, 1700, 2400].forEach(total => [-1000, -500, 0, 250].forEach(change => [0, -60, 100].forEach(adj => {
    const g = goalFor(total, change, 1200, adj);
    assert.ok(g.goal >= 1200 && g.minimum >= 0);
    assert.equal(total + g.change + g.minimum + g.adjust, g.goal);
  })));
  assert.equal(goalFor(1700, 0, 1200, 0).goal, 1700);
});
test('exercise uses up the safe minimum before it raises the goal', () => {
  assert.deepEqual([0, 200, 400, 700].map(extra => goalFor(1300 + extra, -500, 1200, 0).goal), [1200, 1200, 1200, 1500]);
});
test('a day passes on everything it went over by, and what was left down to the bottom of its range', () => {
  assert.equal(carryOf(1800, 1600, 1550), 200);
  assert.equal(carryOf(1800, 2100, 1550), -300);
  assert.equal(carryOf(1800, 4000, 1550), -2200);
  assert.equal(carryOf(1800, 300, 1550), 250);    // under the range: only down to its bottom
  assert.equal(carryOf(1200, 900, 1200), 0);      // the safe minimum is the bottom of the range
  assert.equal(carryOf(1200, 900, 1207), 0);
  assert.equal(carryOf(1800, 0, 1550), 0);
});
test('carried calories never take the goal under the lowest the range allows, and the limit grows by what came over', () => {
  assert.deepEqual(withCarry(1800, 200, 1200), { goal: 2000, held: 0 });
  assert.deepEqual(withCarry(1800, -300, 1200), { goal: 1500, held: 0 });
  assert.deepEqual(withCarry(1800, -2200, 1200), { goal: 1200, held: 1600 });
  assert.deepEqual(withCarry(1200, -300, 1200), { goal: 1200, held: 300 });    // already at the safe minimum
  assert.deepEqual(withCarry(1000, -300, 1200), { goal: 1000, held: 300 });    // a typed goal that is already lower
});
