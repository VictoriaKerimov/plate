// Tests for js/progress.js: the net range to aim for. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { netRange } = require('../js/progress.js');
const range = (goal, burned, floor = 1200, cheat = 0) => { const r = netRange({ goal, burned, floor, cheat }); return [r.low, r.high]; };

test('losing 1 lb a week aims half a pound either side', () => assert.deepEqual(range(1800, 2300), [-750, -250]));
test('a slow pace never aims above maintenance', () => assert.deepEqual(range(2175, 2300), [-370, 0]));
test('never more than 2 lb a week down, even with a very low typed goal', () => {
  assert.deepEqual(range(2000, 3000), [-1000, -750]);
  assert.deepEqual(range(800, 3000), [-1000, -750]);
});
test('maintaining stays close to zero', () => assert.deepEqual(range(2300, 2300), [-120, 120]));
test('gaining stays between maintenance and 500 over', () => {
  assert.deepEqual(range(2550, 2300), [0, 500]);
  assert.deepEqual(range(5000, 2300), [250, 500]);
});
test('the range never means eating under the safe minimum', () => {
  assert.deepEqual(range(1200, 1600), [-400, -150]);
  for (let burned = 1100; burned < 4000; burned += 37) for (let goal = 800; goal < 4500; goal += 53) for (const floor of [1200, 1500]){
    const [low, high] = range(goal, burned, floor);
    assert.ok(burned + low >= floor && low < high && low >= -1000);
  }
});
test('losing never aims above maintenance early in the day', () => {
  const early = burned => { const r = netRange({ goal: 1200, burned, floor: 1200, way: -1 }); return [r.low, r.high]; };
  assert.deepEqual(early(1360), [-160, 0]);
  assert.deepEqual(early(1283), [-80, 0]);
  assert.deepEqual(early(1806), [-600, -350]);
});
test('a cheat day raises only the top end', () => assert.deepEqual(range(1800, 2300, 1200, 500), [-750, 250]));
