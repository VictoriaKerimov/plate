// Tests for js/typed.js: calories typed with a food are the calories logged. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { numbers, strip, caloriesOf, apply } = require('../js/typed.js');
const ns = text => numbers(text).map(x => x.n);

test('finds calories however they are typed', () => {
  ['1 tbsp jam (25 cal)', 'jam 25cal', 'jam, 25 kcal', 'jam 25 Calories', 'jam calories: 25', 'about 25 cals of jam'].forEach(t => assert.deepEqual(ns(t), [25], t));
  assert.deepEqual(ns('pizza 1,200 cal and soda 140 cal'), [1200, 140]);
});
test('other numbers are not calories', () => {
  ['4 oz chicken', '2 eggs and 1 tsp oil', 'protein bar 20g protein', 'I have 500 cal left', 'burrito, 300 calories under', ''].forEach(t => assert.deepEqual(ns(t), [], t));
});
test('one food with typed calories, even when the AI does not mark it', () => {
  assert.deepEqual(caloriesOf([{ qty: 1, calories: 50 }], '1 tbsp jam (25 cal)'), [25]);
  assert.deepEqual(caloriesOf([{ qty: 1, calories: 50, said_calories: 48 }], '1 tbsp jam (25 cal)'), [25]);
  assert.deepEqual(caloriesOf([{ qty: 1, calories: 5 }], 'diet soda 0 cal'), [0]);
});
test('a number is for the whole portion unless it says each', () => {
  assert.deepEqual(caloriesOf([{ qty: 2, calories: 150 }], '2 eggs (140 cal)'), [140]);
  assert.deepEqual(caloriesOf([{ qty: 3, calories: 200, said_calories: 50 }], '3 cookies (50 cal each)'), [150]);
});
test('several foods: each number goes to its own food, the rest are estimated', () => {
  const items = [{ qty: 1, calories: 80, said_calories: null }, { qty: 1, calories: 50, said_calories: 25 }];
  assert.deepEqual(caloriesOf(items, 'toast with 1 tbsp jam (25 cal)'), [null, 25]);
  assert.deepEqual(caloriesOf([{ said_calories: 90 }, { said_calories: 25 }], 'toast 90 cal, jam 25 cal'), [90, 25]);
  assert.deepEqual(caloriesOf([{ said_calories: 100 }, { said_calories: 100 }], 'toast 100 cal, egg 100 cal'), [100, 100]);
  assert.deepEqual(caloriesOf([{ qty: 2, said_calories: 200 }, { qty: 1, said_calories: 100 }], '2 eggs and toast, 100 cal each'), [200, 100]);
});
test('one total for several foods is shared and adds up to it', () => {
  assert.deepEqual(caloriesOf([{ said_calories: 301 }, { said_calories: 200 }], 'chicken and rice (500 cal)').reduce((a, b) => a + b), 500);
  assert.deepEqual(caloriesOf([{ calories: 300, said_calories: 500 }, { calories: 100, said_calories: 500 }], 'chicken and rice (500 cal)'), [375, 125]);
});
test('a rate is worked out by the AI', () => {
  assert.deepEqual(caloriesOf([{ qty: 200, calories: 150, said_calories: 180 }], '200 g yogurt, 90 cal per 100 g'), [180]);
  assert.deepEqual(caloriesOf([{ qty: 200, calories: 150 }], '200 g yogurt, 90 cal per 100 g'), [null]);
  assert.deepEqual(caloriesOf([{ qty: 2, said_calories: 200 }], '2 100-calorie packs of oreos'), [200]);
});
test('a number the person did not type is ignored', () => {
  assert.deepEqual(caloriesOf([{ said_calories: 42 }], '1 tbsp jam'), [null]);
  assert.deepEqual(caloriesOf([{ said_calories: 77 }, { said_calories: 25 }], 'toast and jam (25 cal)'), [null, 25]);
});
test('the other nutrients follow the typed calories', () => {
  const jam = apply({ kcal: 50, p: 0.2, c: 13, f: 0, fiber: 0.4, sugar: 10, sodium: 6 }, 25);
  assert.deepEqual(jam, { kcal: 25, p: 0.1, c: 6.5, f: 0, fiber: 0.2, sugar: 5, sodium: 3 });
  assert.equal(apply({ kcal: 0, p: 0 }, 10).kcal, 10);
});
test('typed calories are not part of a dish name', () => {
  assert.equal(strip('coffee (120 cal): milk, sugar'), 'coffee: milk, sugar');
  assert.equal(strip('coffee: (milk, sugar)'), 'coffee: (milk, sugar)');
});

test('a pasted recipe card: "Calories" with the number under it is a typed total', () => {
  assert.deepEqual(numbers('Homemade crepes\nCalories\n1,010\nProtein\n46 g').map(x => x.n), [1010]);
  assert.deepEqual(numbers('jam 25 calories\n2 eggs').map(x => x.n), [25]);
  const items = [{ said_calories: 700, calories: 700 }, { said_calories: 310, calories: 300 }];
  assert.deepEqual(caloriesOf(items, 'Crepes\nCalories\n1,010\nabout 1,010 calories, under my earlier 1,035 calories'), [700, 310]);
});
