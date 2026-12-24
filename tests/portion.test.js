// Tests for js/portion.js: the amount the person says is the amount logged. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { portionOf, unitName, unitGrams } = require('../js/portion.js');

const chips = [{ u: 'chip', g: 3 }, { u: 'cup', g: 30 }];
const oil = [{ u: 'tbsp', g: 13.5 }, { u: 'cup', g: 216 }];
const chicken = [{ u: 'breast', g: 172 }];
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.05, `${a} is not about ${b}`);

test('3 chips stay 3 chips when the AI and the database weigh a chip differently', () => {
  const r = portionOf({ unit: 'chip', qty: 3, unit_g: 3.33, grams: 10 }, chips);
  assert.strictEqual(r.qty, 3);
  assert.strictEqual(r.unit, 'chip');
  near(r.grams, 10);
});
test('1 tbsp stays 1 tbsp, with the database weight', () => {
  const r = portionOf({ unit: 'tablespoon', qty: 1, unit_g: 15, grams: 15 }, oil);
  assert.deepStrictEqual([r.qty, r.unit, r.g], [1, 'tbsp', 13.5]);
});
test('1 tsp works for a food the database only lists by the tablespoon', () => {
  const r = portionOf({ unit: 'tsp', qty: 1, unit_g: 4.5, grams: 5 }, oil);
  assert.deepStrictEqual([r.qty, r.unit, r.g], [1, 'tsp', 4.5]);
});
test('a weight is logged as that weight, not as part of a breast', () => {
  const r = portionOf({ unit: 'oz', qty: 4, unit_g: 28, grams: 113 }, chicken);
  assert.deepStrictEqual([r.qty, r.unit], [4, 'oz']);
  near(r.grams, 113.4);
});
test('a unit the database does not have keeps its count', () => {
  const r = portionOf({ unit: 'handfuls', qty: 2, unit_g: 0, grams: 50 }, chips);
  assert.deepStrictEqual([r.qty, r.unit, r.g], [2, 'handful', 25]);
});
test('fractions the person says are kept', () => {
  assert.strictEqual(portionOf({ unit: 'cup', qty: 0.5, grams: 14 }, chips).qty, 0.5);
});
test('no weight from the AI falls back to the database', () => {
  assert.strictEqual(portionOf({ unit: 'chip', qty: 3 }, chips).grams, 9);
  assert.strictEqual(portionOf({}, chips).unit, 'chip');
});
test('every unit listed is unique and the chosen one is first', () => {
  const r = portionOf({ unit: 'cup', qty: 1, grams: 28 }, chips);
  assert.deepStrictEqual(r.units.map(x => x.u), ['cup', 'chip']);
});
test('unit names and conversions', () => {
  assert.deepStrictEqual(['Teaspoons', 'slices', 'glasses', 'patties', 'cookies', ''].map(unitName), ['tsp', 'slice', 'glass', 'patty', 'cookie', 'serving']);
  assert.strictEqual(unitGrams(chicken, 'tsp'), 0);
});
