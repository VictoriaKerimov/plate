/* ---------- Food pictures: finds a food's photo from its name ----------
   The photos (img/foods/) and the words each one answers to (data/food-images.json) are built from Wikipedia by
   scripts/build_food_pictures.py. Works for every food with a name: database, dining hall, AI and the person's own.
   A row drawn before the list has loaded shows the placeholder and gets its photo when the list arrives. */
(function(){
const LIST = 'data/food-images.json';
/* what a food shows when its name matches nothing, by its database category ("other" keeps the placeholder) */
const BY_CATEGORY = {
  poultry: 'chicken', meat: 'beef', 'fish and seafood': 'cod', eggs: 'egg', dairy: 'milk', fruit: 'fruit-salad',
  vegetables: 'mixed-vegetables', 'beans and legumes': 'beans-kidney', 'nuts and seeds': 'nuts-mixed',
  'rice and grains': 'rice', pasta: 'pasta', bread: 'bread-white', cereal: 'cereal', soups: 'soup',
  'fats and oils': 'oil'
};
/* first words that only say what kind of food follows: "Fish, salmon, baked" is salmon */
const GENERIC = new Set(['fish', 'nut', 'seed', 'meat', 'game', 'snack', 'beverage', 'spice', 'fruit', 'vegetable', 'candy',
  'dessert', 'fast', 'food', 'crustacean', 'mollusk', 'seafood', 'restaurant', 'and', 'cereal', 'sauce', 'sweet', 'ready', 'to', 'eat']);
/* what comes after these is an extra, not the food itself: "Bagel with cream cheese" is a bagel */
const EXTRAS = /\s(?:with|without|w\/|w\/o|no|in|on|from|made|topped|excluding|including|prepared|for)(?=\s|$).*/;
/* how it was canned, not what it is */
const PACKED = /\bpack\b|\b(heavy|light) syrup\b/;

let pictures = [];
let byWord = new Map();   // last word of a phrase -> the phrases that end in it
let ids = new Set();
let found = new Map();    // food name -> picture id, so a list of 200 rows is matched once

function singular(word){
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 4 && word.endsWith('ie')) return word.slice(0, -2) + 'y';
  if (word.length > 4 && word.endsWith('oes')) return word.slice(0, -2);
  if (/(ch|sh|x)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && /[^s]s$/.test(word)) return word.slice(0, -1);
  return word;
}
const clean = text => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '');
const wordsOf = text => clean(text).replace(/&/g, ' and ').split(/[^a-z0-9%]+/).filter(Boolean).map(singular);

function setList(list){
  pictures = list || [];
  ids = new Set(pictures.map(picture => picture.id));
  byWord = new Map();
  found = new Map();
  pictures.forEach(picture => picture.words.forEach(text => {
    const words = wordsOf(text);
    const phrase = { id: picture.id, dish: text.startsWith('*'), words };
    const last = words[words.length - 1];
    if (!byWord.has(last)) byWord.set(last, []);
    byWord.get(last).push(phrase);
  }));
}

const endsHere = (words, end, phrase) => phrase.words.every((word, i) => words[end - phrase.words.length + 1 + i] === word);

/* The best phrase in one part of the name. A finished dish beats an ingredient, then the last word counts
   ("roasted garlic broccoli" is broccoli), but not past an "and", and a longer phrase beats a shorter one. */
function bestIn(part, all, dishOnly){
  const joint = part.findIndex(word => word === 'and' || word === 'or');
  let best = null;
  part.forEach((word, at) => (byWord.get(word) || []).forEach(phrase => {
    if (dishOnly && !phrase.dish) return;
    const inOrder = endsHere(part, at, phrase);
    const turned = !inOrder && phrase.words.length > 1    // "Rice, brown"
      && phrase.words.every(other => all.includes(other)) && phrase.words.some(other => !part.includes(other));
    if (!inOrder && !turned) return;
    const beforeJoint = joint < 0 || at < joint || (inOrder && at - phrase.words.length < joint);   // "mac and cheese"
    const score = (phrase.dish ? 10000 : 0) + (beforeJoint ? 1000 : 0) + Math.min(at, 90) * 10 + phrase.words.length * 2 + (inOrder ? 1 : 0);
    if (!best || score > best.score) best = { id: phrase.id, dish: phrase.dish, score };
  }));
  return best;
}

/* The picture id for a food's name, or ''. dishOnly: a scanned product only counts when the name says what it is,
   so a peach flavoured drink never shows a peach. */
function match(name, dishOnly){
  const main = clean(name).replace(/\([^)]*\)/g, ' ').replace(EXTRAS, '');
  const parts = main.split(/[,;:]/).filter(part => !PACKED.test(part)).map(wordsOf).filter(part => part.length);
  const all = parts.flat();
  let spare = null;
  for (const part of parts){
    const hit = bestIn(part, all, dishOnly);
    if (!hit) continue;
    if (!part.every(word => GENERIC.has(word)) || hit.dish) return hit.id;
    spare = spare || hit;
  }
  return spare ? spare.id : '';
}

/* food: { name, cat, src }. Returns the photo's address, or '' for the placeholder. */
function url(food){
  if (!food || !food.name || !pictures.length) return '';
  const scanned = food.src === 'off';
  const key = (scanned ? '1' : '0') + food.name;
  if (!found.has(key)) found.set(key, match(food.name, scanned));
  const id = found.get(key) || (scanned ? '' : BY_CATEGORY[food.cat] || '');
  return ids.has(id) ? `img/foods/${id}.jpg` : '';
}

const attr = text => String(text || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/* loading="lazy": a menu of 200 dishes only fetches the photos that are on screen */
const image = src => `<img src="${src}" alt="" loading="lazy" decoding="async">`;

/* The round picture as HTML. size: '', 'mi-big' or 'mi-sm'. */
function html(food, size){
  const src = url(food);
  const waiting = !src && food && food.name && !pictures.length
    ? ` data-food="${attr(food.name)}" data-cat="${attr(food.cat)}" data-src="${attr(food.src)}"` : '';
  return `<div class="mi-pic${size ? ' ' + size : ''}"${waiting}>${src ? image(src) : ico('dining')}</div>`;
}
/* The same picture as an element. */
function node(food, size){
  const holder = document.createElement('div');
  holder.innerHTML = html(food, size);
  return holder.firstChild;
}

function fillWaiting(){
  document.querySelectorAll('.mi-pic[data-food]').forEach(box => {
    const src = url({ name: box.dataset.food, cat: box.dataset.cat, src: box.dataset.src });
    if (src) box.innerHTML = image(src);
    box.removeAttribute('data-food');
  });
}
async function load(){
  try {
    const reply = await fetch(LIST);
    if (!reply.ok) return;
    setList((await reply.json()).pictures);
    fillWaiting();
  } catch { /* offline: the placeholders stay */ }
}

const api = { load, setList, match, url, html, node, credits: () => pictures };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else {
  window.FoodPics = api;
  /* a photo that cannot load (offline) turns back into the placeholder, never a broken-image icon */
  document.addEventListener('error', event => {
    const box = event.target.tagName === 'IMG' && event.target.closest('.mi-pic');
    if (box) box.innerHTML = ico('dining');
  }, true);
  load();
}
})();
