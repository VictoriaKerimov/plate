// Tests for js/pantry.js: foods from the meal planner's pantry use the pantry's own nutrition. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { clean, context, find, portion, search, helping } = require('../js/pantry.js');

const foods = clean([
  { name: 'Chobani Greek yogurt', kcal: 60, p: 10, c: 4, f: 0, fiber: 0, sodium: 35, g: 170 },
  { name: 'White rice', kcal: 360, p: 7, c: 80, f: 1, fiber: 1, sodium: 0, g: 45 },
  { name: 'Granola', kcal: 450, p: 10, c: 64, f: 18, fiber: 6, sodium: 30 },
  { name: 'No numbers' }, null
]);
const [yogurt, rice, granola] = foods;

test('foods without nutrition are dropped, a real zero is kept', () => {
  assert.equal(foods.length, 3);
  assert.equal(clean([{ name: 'Seltzer', kcal: 0 }]).length, 1);
  assert.deepEqual(clean(undefined), []);
});
test('the AI is only told about the pantry when there is one', () => {
  assert.equal(context([]), '');
  assert.match(context(foods), /1\|Chobani Greek yogurt\|170 g/);
  assert.match(context(foods), /3\|Granola\|unknown/);
});
test('finds the food the AI named, or an exact name, and never a near one', () => {
  assert.equal(find({ name: 'Yogurt', pantry_id: 1 }, foods), yogurt);
  assert.equal(find({ name: 'granola' }, foods), granola);
  assert.equal(find({ name: 'Rice, cooked' }, foods), null);
  assert.equal(find({ name: 'Granola', pantry_id: 0 }, foods), null);
  assert.equal(find({ name: 'x', pantry_id: 99 }, foods), null);
});
test('a serving is the label serving', () => {
  const r = portion({ unit: 'servings', qty: 2, unit_g: 150, grams: 300, pantry_g: 300 }, yogurt);
  assert.deepEqual([r.unit, r.qty, r.g, r.kcal, r.p], ['serving', 2, 170, 204, 34]);
});
test('cooked rice counts the dry rice that went into it, and keeps the cup', () => {
  const r = portion({ unit: 'cup', qty: 1, unit_g: 158, grams: 158, pantry_g: 60 }, rice);
  assert.deepEqual([r.unit, r.qty, r.g, r.kcal], ['cup', 1, 158, 216]);
  const serving = r.units.find(x => x.u === 'serving');
  assert.ok(Math.abs(r.kcal * serving.g / r.g - 162) < 1);   // switching to servings gives the label's calories
});
test('weights stay weights, and a wild package weight is ignored', () => {
  assert.equal(portion({ unit: 'oz', qty: 1 }, granola).kcal, 128);
  assert.equal(portion({ unit: 'g', qty: 50, grams: 50, pantry_g: 5000 }, granola).kcal, 225);
});
test('gives up when the weight is unknown, so the next source is used', () => {
  assert.equal(portion({ unit: 'bowl', qty: 1 }, granola), null);
});
test('search and helpings', () => {
  assert.deepEqual(search('greek yog', foods), [yogurt]);
  assert.deepEqual(search('', foods), []);
  assert.deepEqual([helping(yogurt).unit, helping(yogurt).kcal], ['serving', 102]);
  assert.deepEqual([helping(granola).unit, helping(granola).qty, helping(granola).kcal], ['g', 100, 450]);
});
