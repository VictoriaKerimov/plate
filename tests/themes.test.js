/* Every theme in the picker has its colours, and its text can be read on what it sits on. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { THEMES, themeOf } = require('../js/themes.js');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const varsIn = block => Object.fromEntries([...block.matchAll(/--([\w-]+):([^;]+);/g)].map(m => [m[1], m[2].trim()]));
const blockOf = (css, selector) => { const at = css.indexOf(selector + '{'); return at < 0 ? '' : css.slice(at, css.indexOf('\n}', at)); };
const base = varsIn(blockOf(read('theme.css'), ':root'));
const themesCss = read('themes.css');
const darkVars = varsIn(blockOf(themesCss, 'html[data-mode=dark]'));

function colorsOf(theme){
  const own = varsIn(blockOf(themesCss, `html[data-theme=${theme.id}]`));
  const all = { ...base, ...(theme.dark ? darkVars : {}), ...own };
  const value = name => { let v = all[name]; for (let ref; (ref = /^var\(--([\w-]+)\)$/.exec(v)); ) v = all[ref[1]]; return v; };
  return { own, value };
}
function luminance(hex){
  const h = hex.slice(1), full = h.length === 3 ? [...h].map(c => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}
function contrast(a, b){
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
}

test('an unknown or old saved theme falls back to the first one', () => {
  for (const id of [undefined, null, 'blue', 'plum']) assert.equal(themeOf(id).id, 'lavender');
});

test('theme ids are unique and each has a block in themes.css', () => {
  assert.equal(new Set(THEMES.map(t => t.id)).size, THEMES.length);
  for (const t of THEMES.slice(1)){
    const { own, value } = colorsOf(t);
    assert.ok(own.paper, `${t.name} has no colours in themes.css`);
    assert.equal(value('paper'), t.paper, `${t.name}: picker and page colour differ`);
  }
});

const PAIRS = [['ink', 'paper'], ['ink', 'card'], ['ink2', 'card'], ['ink2', 'paper'], ['brand-ink', 'card'], ['brand-ink', 'soft'], ['on-brand', 'brand'],
  ['water-ink', 'water-card'], ['fast-ink', 'fast-card'], ['fast-text', 'fast-card'], ['quality-ink', 'quality-card'], ['weight-ink', 'weight-card'],
  ['danger-ink', 'card'], ['ink', 'sky'], ['ink', 'lilac'], ['ink', 'mint'], ['ink', 'butter'], ['pink-ink', 'pink']];
for (const t of THEMES){
  test(`${t.name}: text has at least 4.5 to 1 contrast`, () => {
    const { value } = colorsOf(t);
    for (const [text, back] of PAIRS){
      const ratio = contrast(value(text), value(back));
      assert.ok(ratio >= 4.5, `${text} on ${back} is ${ratio.toFixed(2)}`);
    }
  });
}
