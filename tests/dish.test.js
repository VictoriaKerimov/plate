// Tests for js/dish.js: "coffee: oat milk, sugar" is one food made of its ingredients. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { wholeName, settle, combine } = require('../js/dish.js');
const dishesOf = (items, text) => settle(items, text).map(it => it.dish);

const blank = count => Array.from({ length: count }, (_, i) => ({ name: 'Food ' + 'abc'[i] }));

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
  assert.deepEqual(dishesOf([{ name: 'Milk', dish: 'coffee' }, { name: 'Sugar', dish: 'Coffee' }, { name: 'Eggs', dish: '' }, { name: 'Toast' }], text), ['Coffee', 'Coffee', '', '']);
});
test('a mark for a name the person did not write that way is ignored', () => {
  assert.deepEqual(dishesOf([{ name: 'Rice', dish: 'Burrito bowl' }, { name: 'Beans', dish: 'Burrito bowl' }], 'burrito bowl'), ['', '']);
  assert.deepEqual(dishesOf([{ name: 'Eggs', dish: 'Lunch' }, { name: 'Toast', dish: 'Lunch' }], 'lunch: eggs, toast'), ['', '']);
});
test('it still works when the AI marks nothing', () => {
  assert.deepEqual(dishesOf(blank(3), 'coffee: milk, sugar'), ['Coffee', 'Coffee', 'Coffee']);
  assert.deepEqual(dishesOf(blank(2), ''), ['', '']);
});
test('the numbers are the sum of the ingredients', () => {
  const r = combine([{ name: 'Oat milk', kcal: 60, p: 1.5, c: 8 }, { name: 'Sugar', kcal: 32, c: 8.4 }]);
  assert.deepEqual([r.kcal, r.p, r.c, r.f, r.ing.length], [92, 1.5, 16.4, 0, 2]);
});

/* ---------- recipes: no ingredient is logged as an extra food ---------- */
const LIST = '3 large eggs, 2 tbsp brown sugar, 1 cup 2% milk, ½ cup fat-free milk, 1 cup scooped flour, about ½ tsp oil';
const CARD = `Homemade crepes\nFull batch, no toppings (estimate)\n\nCalories\n1,010\n\nProtein\n46 g\nSugar\n43 g\n\n${LIST}`;
const crepes = (dish, skip) => [['Eggs, whole', 215], ['Brown sugar', 104], ['Milk, 2%', 122], ['Milk, fat free', 42], ['All-purpose flour', 455], ['Vegetable oil', 20]]
  .map(([name, calories]) => ({ name, calories, dish: name === skip ? '' : dish }));
const names = items => items.map(it => it.name + '>' + it.dish);

test('an ingredient the AI forgot to mark goes back into the recipe', () => {
  const texts = [['homemade crepes', 'Homemade crepes: ' + LIST], ['Homemade crepes', CARD], ['Homemade crepes', 'Homemade crepes\nIngredients:\n' + LIST.replace(/, /g, '\n')],
    ['Homemade crepes', `Homemade crepes: ${LIST}\nCalories: 1010`], ['crepes', `crepes: ${LIST}\n\n1 banana`], ['crepes', `crepes: ${LIST}\nWhisk the eggs and brown sugar, then add flour.`]];
  texts.forEach(([dish, text]) => ['Eggs, whole', 'Brown sugar', 'Milk, fat free', 'Vegetable oil'].forEach(skip => {
    const got = settle(crepes(dish, skip), text);
    assert.equal(got.length, 6, text); assert.equal(new Set(got.map(it => it.dish)).size, 1, skip + ' in ' + text);
  }));
});
test('an ingredient counted twice is counted once', () => {
  [CARD, 'Homemade crepes: ' + LIST].forEach(text => ['', 'Homemade crepes'].forEach(dish => {
    assert.equal(settle([...crepes('Homemade crepes'), { name: 'Brown sugar', calories: 104, dish }], text).length, 6);
  }));
});
test('the whole recipe and its own brown sugar is just the recipe', () => {
  [CARD, 'Homemade crepes: ' + LIST].forEach(text => ['', 'Homemade crepes'].forEach(dish => {
    assert.deepEqual(settle([{ name: 'Homemade crepes', calories: 1010, dish }, { name: 'Brown sugar', calories: 104, dish: '' }], text).map(it => it.name), ['Homemade crepes']);
  }));
});
test('the whole recipe next to all its ingredients is dropped, and its typed calories kept', () => {
  const got = settle([{ name: 'Crepes', calories: 1010, said_calories: 1010, dish: '' }, ...crepes('Homemade crepes')], CARD);
  assert.equal(got.length, 6);
  assert.equal(Math.round(got.reduce((a, it) => a + it.said_calories, 0)), 1010);
});
test('foods beside a recipe stay separate', () => {
  const banana = { name: 'Banana', calories: 105, dish: '' }, sugar = { name: 'Brown sugar', calories: 17, dish: '' };
  [`crepes: ${LIST}\n1 banana`, `crepes: ${LIST}, plus a banana`, `crepes: (${LIST}), a banana`].forEach(text =>
    assert.equal(settle([...crepes('crepes'), banana], text)[6].dish, '', text));
  assert.equal(settle([...crepes('Homemade crepes'), banana], CARD + '\n\nand a banana')[6].dish, '');
  assert.equal(settle([...crepes('crepes'), sugar], `crepes: ${LIST}\noatmeal with 1 tsp brown sugar`)[6].dish, '');
});
test('the coffee in a coffee stays an ingredient', () => {
  assert.deepEqual(names(settle([{ name: 'Coffee, brewed', calories: 2 }, { name: 'Milk', calories: 60, dish: 'coffee' }, { name: 'Sugar', calories: 32, dish: 'coffee' }], 'coffee: milk, sugar')),
    ['Coffee, brewed>Coffee', 'Milk>Coffee', 'Sugar>Coffee']);
});
test('a recipe read from a photo is one food', () => {
  assert.equal(new Set(settle(crepes('Homemade crepes'), '', true).map(it => it.dish)).size, 1);
  assert.equal(settle([...crepes('Homemade crepes'), { name: 'Brown sugar', dish: 'Homemade crepes' }], '', true).length, 6);
});
test('a plain list of foods is left alone', () => {
  const list = [{ name: 'Chicken breast', calories: 200 }, { name: 'Rice', calories: 200 }, { name: 'Banana', calories: 105 }, { name: 'Milk', calories: 120 }];
  ['chicken breast, 1 cup rice, 1 banana, 1 cup milk', 'chicken breast\n1 cup rice\n1 banana\n1 cup milk', 'chicken breast, 1 cup rice, 1 banana, 1 cup milk'].forEach(text =>
    assert.deepEqual(names(settle(list, text)), names(list.map(it => ({ ...it, dish: '' })))));
  assert.deepEqual(settle(undefined, 'x'), []);
});

/* ---------- a list of foods, one per line ---------- */
const BREAKFAST = `2 large eggs with sharp cheddar cheese
1 piece of sourdough bread
coffee: 1 tsp brown sugar, 1/2 cup 0% fat milk, 1/2 cup filtered coffee
2/3 cup coffee haagen daz ice cream`;
const breakfast = (eggs, coffee, ice) => [['Eggs, large', 140, eggs], ['Cheddar cheese, sharp', 110, eggs], ['Sourdough bread', 120, ''], ['Brown sugar', 15, coffee],
  ['Milk, fat free', 40, coffee], ['Coffee, brewed', 2, coffee], ['Coffee ice cream', 320, ice]].map(([name, calories, dish]) => ({ name, calories, dish }));
test('no food in a list is left out, and "eggs with cheddar" is one food', () => {
  ['', 'eggs', '2 large eggs with sharp cheddar cheese', 'eggs with sharp cheddar cheese'].forEach(eggs => ['', 'coffee'].forEach(ice => {
    assert.deepEqual(settle(breakfast(eggs, 'coffee', ice), BREAKFAST).map(it => it.dish),
      ['Eggs with sharp cheddar cheese', 'Eggs with sharp cheddar cheese', '', 'Coffee', 'Coffee', 'Coffee', '']);
  }));
});
test('a list with fewer foods found never loses one of them', () => {
  const text = '2 eggs\n1 slice toast\n1 cup milk\n1 banana\n1 cup rice';
  const list = [{ name: 'Eggs', calories: 140 }, { name: 'Toast', calories: 80 }];
  assert.equal(settle(list, text).length, 2);
  assert.equal(settle([...list, { name: 'Milk', calories: 20, dish: 'coffee' }, { name: 'Sugar', calories: 15, dish: 'coffee' }], text.replace('2 eggs', 'Eggs') + '\ncoffee: milk, sugar').length, 4);
});
const pick = (text, ...foods) => settle(foods.map(name => ({ name, calories: 100 })), text).map(it => it.dish);
test('"with" joins only what goes with the food', () => {
  assert.deepEqual(pick('oatmeal with banana, honey and walnuts', 'Oatmeal, cooked', 'Banana', 'Honey', 'Walnuts'), Array(4).fill('Oatmeal with banana, honey and walnuts'));
  assert.deepEqual(pick('chicken breast with 1 cup rice, 1 banana', 'Chicken breast, cooked', 'Rice, cooked', 'Banana'), ['Chicken breast with rice', 'Chicken breast with rice', '']);
  assert.deepEqual(pick('toast, 2 eggs with cheese and a banana', 'Toast', 'Eggs', 'Cheese', 'Banana'), ['', 'Eggs with cheese', 'Eggs with cheese', '']);
  assert.deepEqual(pick('chicken served with rice', 'Chicken', 'Rice'), Array(2).fill('Chicken with rice'));
  assert.deepEqual(pick('burger with a coke', 'Burger', 'Coke'), ['', '']);
  assert.deepEqual(pick('chicken and rice', 'Chicken breast', 'Rice'), ['', '']);
  assert.deepEqual(pick('lunch with eggs and toast', 'Eggs', 'Toast'), ['', '']);
  assert.deepEqual(pick('yogurt with strawberries', 'Strawberry yogurt'), ['']);
});
test('the same food on two lines goes to each of them', () => {
  assert.deepEqual(pick('2 eggs with cheese\ntoast with cheese', 'Eggs', 'Cheese', 'Toast', 'Cheese'), ['Eggs with cheese', 'Eggs with cheese', 'Toast with cheese', 'Toast with cheese']);
});
