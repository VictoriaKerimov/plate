// Tests for js/mealtype.js, which meal a food goes in (spec 4b, Meal type). Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const M = require('../js/mealtype.js');

const at = (h, m = 0) => new Date(2026, 11, 20, h, m);
const food = (name, kcal, extra) => ({ name, kcal, ...extra });
const logged = (name, kcal, meal, h, m, extra) => ({ id: at(h, m).getTime(), at: at(h, m).getTime(), name, kcal, meal, ...extra });
const eggs = food('Scrambled eggs and toast', 350), pasta = food('Pasta with chicken', 600);
const breakfast = logged('Oatmeal', 300, 'Breakfast', 8);

test('the first meal before noon is Breakfast, even late in the morning', () => {
  assert.strictEqual(M.suggestMeal([eggs], at(8), []), 'Breakfast');
  assert.strictEqual(M.suggestMeal([pasta], at(11, 45), []), 'Breakfast');
});
test('the next meal is Lunch, and so is a first meal after noon', () => {
  assert.strictEqual(M.suggestMeal([pasta], at(11), [breakfast]), 'Lunch');
  assert.strictEqual(M.suggestMeal([pasta], at(12), []), 'Lunch');
  assert.strictEqual(M.suggestMeal([pasta], at(16, 59), [breakfast]), 'Lunch');
});
test('meals from 5 PM are Dinner, also late in the evening', () => {
  assert.strictEqual(M.suggestMeal([pasta], at(17), [breakfast]), 'Dinner');
  assert.strictEqual(M.suggestMeal([pasta], at(22, 30), []), 'Dinner');
});
test('foods logged one at a time stay in the same breakfast', () => {
  assert.strictEqual(M.suggestMeal([food('Bacon', 200)], at(8, 20), [breakfast]), 'Breakfast');
  assert.strictEqual(M.suggestMeal([food('Bacon', 200)], at(12, 5), [logged('Pancakes', 400, 'Breakfast', 11, 50)]), 'Breakfast');
});
test('snack foods go in Snack at any time of day', () => {
  for (const f of [food('Doritos Nacho Cheese', 150), food('Chocolate chip cookies', 220), food('Sour Patch Kids', 110), food('Trail mix', 300), food('Banana', 105),
    food('Greek yogurt', 120), food('Granola bar', 190), food('Potato chips', 160), food('Hard-boiled egg', 78), food('Ice cream, vanilla', 270)])
    for (const h of [15, 20]) assert.strictEqual(M.suggestMeal([f], at(h), [breakfast]), 'Snack', `${f.name} at ${h}`);
});
test('a snack with a meal is part of the meal, a dessert is not', () => {
  const lunch = logged('Turkey sandwich', 450, 'Lunch', 13);
  assert.strictEqual(M.suggestMeal([food('Turkey sandwich', 450), food('Potato chips', 160)], at(13), []), 'Lunch');
  assert.strictEqual(M.suggestMeal([food('Potato chips', 160)], at(13, 10), [lunch]), 'Lunch');
  assert.strictEqual(M.suggestMeal([food('Brownie', 250)], at(13, 10), [lunch]), 'Snack');
});
test('a light first food in the morning is Breakfast and a small one leaves breakfast open', () => {
  assert.strictEqual(M.suggestMeal([food('Banana', 105)], at(8), []), 'Breakfast');
  assert.strictEqual(M.suggestMeal([eggs], at(10), [logged('Coffee', 5, 'Breakfast', 8)]), 'Breakfast');
  assert.strictEqual(M.suggestMeal([eggs], at(10), [logged('Cookies', 200, 'Snack', 8)]), 'Breakfast');
});
test('meals whose names contain snack words are still meals', () => {
  for (const name of ['Chocolate chip pancakes', 'Fish and chips', 'Popcorn chicken', 'Crab cakes', 'Chicken pot pie', 'Butternut squash soup', 'Apple walnut salad'])
    assert.strictEqual(M.foodKind({ name }), 'meal', name);
});
test("everyday names", () => {
  for (const [name, kind] of [["Muffin, English, rye", "meal"], ["Everything bagel", "meal"], ["Banana bread", "light"], ["Almond milk", "light"], ["Oatmeal raisin cookie", "dessert"], ["Banana split", "dessert"], ["Roasted carrots", "meal"], ["Baby carrots", "light"]]) assert.strictEqual(M.foodKind({ name }), kind, name);
});
test('category and the AI help with names that say nothing', () => {
  assert.strictEqual(M.foodKind({ name: 'Bugles', kind: 'snack' }), 'snack');
  assert.strictEqual(M.foodKind({ name: 'Halvah', cat: 'sweets' }), 'dessert');
  assert.strictEqual(M.foodKind({ name: 'Mystery', kind: 'nonsense' }), 'meal');
});
test('a small dining hall side is not called a snack', () => {
  assert.strictEqual(M.suggestMeal([food('Steamed broccoli', 40, { hall: 'the-y' })], at(18), []), 'Dinner');
});
test('a yogurt bowl is judged by its ingredients', () => {
  const bowl = food('Greek yogurt, strawberries, and granola', 320, { autoName: true, ing: [food('Greek yogurt', 130), food('Strawberries', 40), food('Granola', 150)] });
  assert.strictEqual(M.suggestMeal([bowl], at(15), []), 'Snack');
  assert.strictEqual(M.suggestMeal([bowl], at(9), []), 'Breakfast');
});
test('after midnight is Snack', () => assert.strictEqual(M.suggestMeal([pasta], at(1), []), 'Snack'));
test('old foods are sorted again, but picked and planned meals stay', () => {
  const days = { '2026-12-20': { entries: [
    logged('Pancakes', 400, 'Lunch', 11), logged('Pasta', 600, 'Lunch', 14), logged('Cookies', 200, 'Dinner', 15, 30),
    logged('Leftover rice', 300, 'Snack', 16), logged('Burrito', 700, 'Dinner', 16, 30, { yum: { id: 1 } }), logged('Pizza', 700, 'Snack', 21, 30)
  ] } };
  const was = M.resortDays(days);
  assert.deepStrictEqual(days['2026-12-20'].entries.map(e => e.meal), ['Breakfast', 'Lunch', 'Snack', 'Snack', 'Dinner', 'Dinner']);
  assert.strictEqual(Object.keys(was).length, 3);
  assert.deepStrictEqual(M.resortDays({ x: null, '2026-12-19': {} }), {});
});
