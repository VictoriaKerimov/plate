// Tests for js/fooddb.js with the real food database: common words find the food people mean. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
global.window = {};
global.localStorage = { getItem: () => null, setItem: () => {} };
global.fetch = async url => ({ ok: true, arrayBuffer: async () => fs.readFileSync(path.join(root, url.split('?')[0])) });
require('../js/fooddb.js');
const { load, match } = window.FoodDB;

test('eggs are whole eggs unless the white or the yolk is asked for', async () => {
  await load();
  [['large eggs', 'Eggs, large'], ['egg large', 'Large eggs'], ['eggs', 'Eggs'], ['eggs cooked', 'Eggs, cooked'], ['eggs fried', 'Eggs, fried'], ['eggs scrambled', 'Eggs, scrambled']].forEach(([terms, name]) => {
    const food = match(terms, name);
    assert.ok(food.k > 120 && food.k < 220, `${terms}: ${food.name}, ${food.k} kcal`);
  });
  assert.ok(match('egg white', 'Egg white').k < 70);
  assert.ok(match('egg yolk', 'Egg yolk').k > 300);
});
