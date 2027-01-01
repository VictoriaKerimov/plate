// Tests for js/written.js: nutrition numbers written in a photo are the numbers logged. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { read, apply } = require('../js/written.js');
const COOKIES = { calories: '~590', protein_g: 12, carbs_g: 55, fat_g: '34 g', fiber_g: 2, sugar_g: 27, sodium_mg: 380, times: 1, of: 'item' };
const VALUES = { kcal: 590, p: 12, c: 55, f: 34, fiber: 2, sugar: 27, sodium: 380 };

test('every written number replaces the estimate', () => {
  const w = read({ calories: 455, written: COOKIES });
  assert.deepEqual(w, { dish: false, values: VALUES });
  assert.deepEqual(apply({ kcal: 455, p: 5, c: 60, f: 20, fiber: 1, sugar: 30, sodium: 200 }, w.values), VALUES);
});
test('numbers per serving are multiplied by the servings eaten', () => {
  assert.deepEqual(read({ written: { calories: 150, protein_g: 2.5, times: 2 } }).values, { kcal: 300, p: 5 });
  assert.equal(read({ written: { calories: '1,010' } }).values.kcal, 1010);
});
test('nothing written means nothing changes', () => {
  [null, undefined, {}, { calories: null, times: 1 }, 'none'].forEach(written => assert.equal(read({ calories: 200, written }), null));
  assert.equal(read({ calories: 200, written: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 } }), null);
  assert.equal(read({ calories: 5, written: { calories: 0 } }).values.kcal, 0);
});
test('nutrients that were not written follow the calories', () => {
  assert.deepEqual(apply({ kcal: 100, p: 2, c: 10, f: 4, fiber: 1, sugar: 9, sodium: 50 }, { kcal: 200, c: 12 }),
    { kcal: 200, p: 4, c: 12, f: 8, fiber: 2, sugar: 12, sodium: 100 });
});
test('without calories, only the written nutrients change; all three macros give the calories', () => {
  assert.equal(apply({ kcal: 180, p: 9, c: 20, f: 7 }, read({ written: { protein_g: 20 } }).values).kcal, 180);
  assert.equal(read({ written: { protein_g: 10, carbs_g: 20, fat_g: 10 } }).values.kcal, 210);
});
test('numbers for a whole dish are shared by its ingredients', () => {
  const w = read({ written: { calories: 600, protein_g: 30, of: 'dish' } });
  assert.equal(w.dish, true);
  const food = apply({ kcal: 400, p: 20, c: 0, f: 0, ing: [{ kcal: 300, p: 20 }, { kcal: 100, p: 0 }] }, w.values);
  assert.equal(food.kcal, 600);
  assert.deepEqual(food.ing.map(g => [g.kcal, g.p]), [[450, 30], [150, 0]]);
});
