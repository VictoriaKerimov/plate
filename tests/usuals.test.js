// Tests for js/usuals.js, the foods offered for one-tap logging. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const { usualFoods, lastMeal, copyFood } = require('../js/usuals.js');

const at = (day, hour) => new Date(2026, 11, day, hour).getTime();
const food = (name, day, hour, meal, more) => ({ id: at(day, hour), name, kcal: 100, meal, ...more });
const now = new Date(2026, 11, 22, 8);
const log = {
  '2026-12-20': { entries: [food('Oatmeal', 20, 8, 'Breakfast'), food('Pizza', 20, 19, 'Dinner'), food('Toast', 20, 8, 'Breakfast')] },
  '2026-12-21': { entries: [food('Oatmeal', 21, 8, 'Breakfast', { portion: 2 }), food('Pizza', 21, 19, 'Dinner')] }
};

test('foods eaten on two days are offered, the ones for this time of day first', () => {
  assert.deepStrictEqual(usualFoods(log, now).map(e => e.name), ['Oatmeal', 'Pizza']);
  assert.deepStrictEqual(usualFoods(log, new Date(2026, 11, 22, 19)).map(e => e.name), ['Pizza', 'Oatmeal']);
});
test('a usual carries the last logged amount', () => assert.strictEqual(usualFoods(log, now)[0].portion, 2));
test('a food already logged today is not offered', () => {
  const day = { ...log, '2026-12-22': { entries: [food('oatmeal', 22, 7, 'Breakfast')] } };
  assert.deepStrictEqual(usualFoods(day, now).map(e => e.name), ['Pizza']);
});
test('the same food twice in one day is not a usual', () => {
  assert.deepStrictEqual(usualFoods({ '2026-12-21': { entries: [food('Bagel', 21, 8), food('Bagel', 21, 9)] } }, now), []);
});
test('the last breakfast is found, and not once breakfast is logged', () => {
  const last = lastMeal(log, 'Breakfast', now);
  assert.strictEqual(last.ago, 1);
  assert.deepStrictEqual(last.foods.map(e => e.name), ['Oatmeal']);
  assert.strictEqual(lastMeal({ ...log, '2026-12-22': { entries: [food('Egg', 22, 7, 'Breakfast')] } }, 'Breakfast', now), null);
  assert.strictEqual(lastMeal(log, 'Lunch', now), null);
});
test('a copy is a new entry without ties to the old meal', () => {
  const old = food('Rice', 21, 12, 'Lunch', { yum: { id: 1 }, mealName: 'Bowl', ing: [{ name: 'Rice' }] }), copy = copyFood(old, 'Dinner', 5);
  assert.deepStrictEqual([copy.id, copy.at, copy.meal, copy.yum, copy.mealName], [5, 5, 'Dinner', undefined, undefined]);
  copy.ing[0].name = 'x';
  assert.strictEqual(old.ing[0].name, 'Rice');
});
