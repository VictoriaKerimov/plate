// Tests for js/foodpics.js (which picture a food gets) and the picture files. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const FoodPics = require('../js/foodpics.js');

const root = path.join(__dirname, '..');
const list = JSON.parse(fs.readFileSync(path.join(root, 'data/food-images.json'), 'utf8')).pictures;
FoodPics.setList(list);

test('a food is matched by what it is, not by what is in it', () => {
  const expected = {
    'Apple': 'apple', 'Apple pie': 'apple-pie', 'Potatoes': 'potato', 'Mac & Cheese': 'mac-and-cheese',
    'Rice, brown, cooked': 'rice-brown', 'Fish, salmon, baked': 'salmon', 'Bagel, with cream cheese': 'bagel',
    'Roasted Garlic Chili Broccoli': 'broccoli', 'Water Chestnuts': 'water-chestnuts', 'Brown Sugar Roasted Carrots': 'carrot',
    'Chicken breast, cooked': 'chicken-breast', 'Peaches, light syrup pack, canned': 'peach', 'Jalapeño': 'jalapeno'
  };
  for (const [name, id] of Object.entries(expected)) assert.strictEqual(FoodPics.match(name), id, name);
});
test('a scanned product is not matched by its flavour', () => {
  assert.strictEqual(FoodPics.url({ name: 'Sparkling Peach Vibe', src: 'off' }), '');
  assert.strictEqual(FoodPics.url({ name: 'Celsius Sparkling Peach Vibe', src: 'off' }), 'img/foods/energy-drink.jpg');
});
test('an unknown food falls back to its category, then to the placeholder', () => {
  assert.strictEqual(FoodPics.url({ name: 'Zzyzx', cat: 'fruit' }), 'img/foods/fruit-salad.jpg');
  assert.strictEqual(FoodPics.url({ name: 'Zzyzx', cat: 'other' }), '');
  assert.strictEqual(FoodPics.url({ name: '' }), '');
});
test('every picture has its file and its credit', () => {
  for (const picture of list){
    assert.ok(fs.existsSync(path.join(root, 'img/foods', picture.id + '.jpg')), picture.id);
    assert.ok(picture.by && picture.lic && picture.page.startsWith('https://'), picture.id);
  }
});
