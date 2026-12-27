// Tests for js/rating.js, the local food rating (spec 8e). Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const R = require('../js/rating.js');

const sourPatch = { name: 'Sour Patch Kids', kcal: 110, c: 27, sugar: 24, p: 0, f: 0, sodium: 15 };
const chicken = { name: 'Chicken breast, cooked', kcal: 165, p: 31, c: 0, f: 3.6, fiber: 0, sugar: 0, sodium: 74, src: 'usda', cat: 'poultry' };
const apple = { name: 'Apple', kcal: 95, p: 0.5, c: 25, f: 0.3, fiber: 4.4, sugar: 19, sodium: 2, src: 'usda', cat: 'fruit' };
const rice = { name: 'Rice, cooked', kcal: 205, p: 4.3, c: 45, f: 0.4, fiber: 0.6, sugar: 0.1, sodium: 2, src: 'usda', cat: 'rice and grains' };

test('Sour Patch Kids rates Low (about 25)', () => {
  const r = R.foodRating(sourPatch);
  assert.ok(r >= 15 && r <= 34, `got ${r}`);
  assert.strictEqual(R.scoreWord(r), 'Low');
});
test('chicken breast and an apple rate Great', () => {
  assert.strictEqual(R.scoreWord(R.foodRating(chicken)), 'Great');
  assert.strictEqual(R.scoreWord(R.foodRating(apple)), 'Great');
});
test('plain white rice rates about 60 and is not flagged by itself', () => {
  const r = R.foodRating(rice);
  assert.ok(r >= 55 && r <= 70, `got ${r}`);
  assert.deepStrictEqual(R.scoreLowerers({ entries: [rice] }), []);
});
test('water and tiny foods are not rated and do not change the score', () => {
  assert.strictEqual(R.foodRating({ name: 'Water', kcal: 0 }), 0);
  assert.strictEqual(R.foodRating({ name: 'Black coffee', kcal: 5 }), 0);
  assert.strictEqual(R.dayScore({ entries: [{ name: 'Water', kcal: 0 }] }), 0);
  assert.strictEqual(R.dayScore({ entries: [chicken, { name: 'Coffee', kcal: 2 }] }), R.foodRating(chicken));
});
test('portion size does not change a food rating', () => {
  const double = { ...sourPatch, kcal: 220, c: 54, sugar: 48, sodium: 30 };
  assert.strictEqual(R.foodRating(double), R.foodRating(sourPatch));
});
test('unknown nutrients are skipped, not counted as zero', () => {
  assert.strictEqual(R.foodRating({ name: 'Mystery', kcal: 200 }), 60);
});
test('AI rating is kept unless the numbers were edited by hand', () => {
  assert.strictEqual(R.foodRating({ ...sourPatch, health: 70 }), 70);
  assert.strictEqual(R.foodRating({ ...sourPatch, health: 70, own: true }), R.localRating(sourPatch));
});
test('day score is calorie-weighted with a 25 kcal minimum weight', () => {
  const s = R.dayScore({ entries: [chicken, sourPatch] });
  const w1 = 165, w2 = 110, expect = Math.round((R.foodRating(chicken) * w1 + R.foodRating(sourPatch) * w2) / (w1 + w2));
  assert.strictEqual(s, expect);
});
test('tips name the biggest cost with a gentle fix', () => {
  const low = R.scoreLowerers({ entries: [chicken, sourPatch] });
  assert.strictEqual(low.length, 1);
  assert.strictEqual(low[0].what + low[0].fix, 'Sour Patch Kids: high in sugar. A piece of fruit would help');
  const soda = { name: 'Cola', kcal: 140, sugar: 39, p: 0 };
  assert.match(R.scoreLowerers({ entries: [soda] })[0].fix, /^high in sugar\. Water or sparkling water would help$/);
  const salty = { name: 'Instant noodles cup', kcal: 190, p: 4, sugar: 1, sodium: 900 };
  assert.match(R.scoreLowerers({ entries: [salty] })[0].fix, /^high in sodium\. Pairing it with plain rice or a vegetable/);
});
test('keep doing lists foods rated 85 or more', () => {
  assert.deepStrictEqual(R.goodThings({ entries: [chicken] }, null, null, false), ['Chicken breast, cooked is a great pick']);
  assert.deepStrictEqual(R.goodThings({ entries: [sourPatch] }, null, null, false), []);
});
test('plain fruit is never marked down for sugar, wherever it was logged', () => {
  const banana = { name: 'Banana', kcal: 105, p: 1.3, c: 27, fiber: 3, sugar: 14, sodium: 1, src: 'menu' };
  assert.deepStrictEqual(R.scoreLowerers({ entries: [banana] }), []);
  assert.ok(R.foodRating({ ...banana, name: 'Strawberry candy' }) < R.foodRating(banana));
  assert.ok(R.foodRating({ ...banana, name: 'Apple juice' }) < R.foodRating(banana));
});
