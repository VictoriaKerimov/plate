// Tests for js/dish.js: "coffee: oat milk, sugar" is one food made of its ingredients. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { wholeName, dishesOf, combine } = require('../js/dish.js');

const blank = count => Array.from({ length: count }, () => ({}));

test('a name, a colon and ingredients is one food', () => {
  assert.equal(wholeName('coffee: oat milk, sugar'), 'Coffee');
  assert.equal(wholeName('Coffee : (oat milk, 2 tsp sugar)'), 'Coffee');
  assert.equal(wholeName('I had a protein smoothie:\nbanana\nmilk\nwhey'), 'Protein smoothie');
  assert.equal(wholeName('breakfast burrito: eggs, cheese, tortilla'), 'Breakfast burrito');
});
test('meals, times and plain descriptions stay separate foods', () => {
  ['Lunch: eggs and toast', 'for dinner: rice, chicken', "today's breakfast: eggs, toast", 'I ate: rice and chicken', 'eggs at 8:30 and toast',
    'chicken and rice', 'chicken: 4 oz, rice: 1 cup', 'coffee:', ''].forEach(text => assert.equal(wholeName(text), '', text));
});
test('text that may hold another food is left to the AI', () => {
  assert.equal(wholeName('coffee: milk, sugar\neggs and toast'), '');
  assert.equal(wholeName('coffee: (milk, sugar), a banana'), '');
});
test('the AI marks which foods belong together', () => {
  const text = 'coffee: milk, sugar\neggs and toast';
  assert.deepEqual(dishesOf([{ dish: 'coffee' }, { dish: 'Coffee' }, { dish: '' }, {}], text), ['Coffee', 'Coffee', '', '']);
});
test('a mark for a name the person did not write that way is ignored', () => {
  assert.deepEqual(dishesOf([{ dish: 'Burrito bowl' }, { dish: 'Burrito bowl' }], 'burrito bowl'), ['', '']);
  assert.deepEqual(dishesOf([{ dish: 'Lunch' }, { dish: 'Lunch' }], 'lunch: eggs, toast'), ['', '']);
});
test('it still works when the AI marks nothing', () => {
  assert.deepEqual(dishesOf(blank(3), 'coffee: milk, sugar'), ['Coffee', 'Coffee', 'Coffee']);
  assert.deepEqual(dishesOf(blank(2), ''), ['', '']);
});
test('the numbers are the sum of the ingredients', () => {
  const r = combine([{ name: 'Oat milk', kcal: 60, p: 1.5, c: 8 }, { name: 'Sugar', kcal: 32, c: 8.4 }]);
  assert.deepEqual([r.kcal, r.p, r.c, r.f, r.ing.length], [92, 1.5, 16.4, 0, 2]);
});
