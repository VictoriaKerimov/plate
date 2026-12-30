#!/usr/bin/env python3
"""Build data/foods.json.gz from USDA FoodData Central (spec section 8c).

Run by the developer (or the "Build food database" GitHub Action), never by the app.
USDA FoodData Central is public domain (CC0). No API key is used or needed.

It downloads the CSV downloads for Foundation Foods, SR Legacy and Survey (FNDDS) foods
(branded foods are left out), keeps a friendly name, a category, calories/carbs/fat/protein/fibre
per 100 g and the USDA portion list, drops duplicates, baby food and raw meat nobody logs,
and writes one gzipped JSON file.

Output format (kept small on purpose):
  {"v": 1, "src": "USDA FoodData Central", "built": "YYYY-MM-DD", "cats": [...],
   "foods": [[id, name, alias, cat, kcal, carbs, fat, protein, fibre, common, [[n, unit, grams], ...]], ...]}
Numbers are per 100 g. A portion [1, "breast", 172] means 1 breast weighs 172 g.

Usage:
  python scripts/build_food_db.py                 # download and build
  python scripts/build_food_db.py --zips a.zip b.zip   # build from local zips (tests, offline)
"""
import argparse, csv, datetime, gzip, io, json, os, re, sys, urllib.request, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'foods.json.gz')
PAGE = 'https://fdc.nal.usda.gov/download-datasets'
BASE = 'https://fdc.nal.usda.gov/fdc-datasets/'
KINDS = ('foundation_food', 'sr_legacy_food', 'survey_food')
FALLBACK = {   # used if the download page can't be read
    'foundation_food': 'FoodData_Central_foundation_food_csv_2025-04-24.zip',
    'sr_legacy_food': 'FoodData_Central_sr_legacy_food_csv_2018-04.zip',
    'survey_food': 'FoodData_Central_survey_food_csv_2024-10-31.zip',
}
KEEP_TYPES = {'foundation_food', 'sr_legacy_food', 'survey_fndds_food'}
# nutrient ids: energy kcal (1008, or Atwater 2047/2048 in Foundation), protein, fat, carbs, fibre
N_KCAL, N_ATW_GEN, N_ATW_SPEC, N_PROT, N_FAT, N_CARB, N_FIB = 1008, 2047, 2048, 1003, 1004, 1005, 1079
MAX_BYTES = 4 * 1024 * 1024
NBR = {208: N_KCAL, 203: N_PROT, 204: N_FAT, 205: N_CARB, 291: N_FIB}   # older nutrient numbers (FNDDS)
WANT = (N_KCAL, N_ATW_GEN, N_ATW_SPEC, N_PROT, N_FAT, N_CARB, N_FIB)

CATS = ['poultry', 'meat', 'fish and seafood', 'eggs', 'dairy', 'fruit', 'vegetables', 'beans and legumes', 'nuts and seeds',
        'rice and grains', 'pasta', 'bread', 'cereal', 'sweets', 'snacks', 'drinks', 'fats and oils', 'sauces and condiments',
        'soups', 'mixed dishes', 'fast food', 'other']
CAT_RULES = [  # (keyword in the USDA category or name, our category); first hit wins
    ('baby', None), ('infant', None),
    ('poultry', 'poultry'), ('chicken', 'poultry'), ('turkey', 'poultry'),
    ('beef', 'meat'), ('pork', 'meat'), ('lamb', 'meat'), ('veal', 'meat'), ('game', 'meat'), ('sausage', 'meat'), ('luncheon', 'meat'), ('meat', 'meat'),
    ('finfish', 'fish and seafood'), ('fish', 'fish and seafood'), ('shellfish', 'fish and seafood'), ('seafood', 'fish and seafood'),
    ('egg', 'eggs'),
    ('soup', 'soups'),
    ('fast food', 'fast food'), ('restaurant', 'fast food'), ('pizza', 'mixed dishes'), ('burger', 'fast food'),
    ('dairy', 'dairy'), ('milk', 'dairy'), ('cheese', 'dairy'), ('yogurt', 'dairy'),
    ('fruit', 'fruit'),
    ('vegetable', 'vegetables'), ('potato', 'vegetables'),
    ('legume', 'beans and legumes'), ('bean', 'beans and legumes'),
    ('nut', 'nuts and seeds'), ('seed', 'nuts and seeds'),
    ('cereal', 'cereal'),
    ('pasta', 'pasta'), ('noodle', 'pasta'),
    ('bread', 'bread'), ('baked', 'bread'), ('tortilla', 'bread'), ('bagel', 'bread'),
    ('rice', 'rice and grains'), ('grain', 'rice and grains'),
    ('sweet', 'sweets'), ('candy', 'sweets'), ('dessert', 'sweets'), ('cake', 'sweets'), ('cookie', 'sweets'), ('ice cream', 'sweets'),
    ('snack', 'snacks'), ('chips', 'snacks'), ('cracker', 'snacks'),
    ('beverage', 'drinks'), ('drink', 'drinks'), ('coffee', 'drinks'), ('tea', 'drinks'), ('juice', 'drinks'), ('alcohol', 'drinks'), ('water', 'drinks'),
    ('fats and oils', 'fats and oils'), ('oil', 'fats and oils'), ('butter', 'fats and oils'),
    ('sauce', 'sauces and condiments'), ('condiment', 'sauces and condiments'), ('spice', 'sauces and condiments'), ('dressing', 'sauces and condiments'),
    ('mixed', 'mixed dishes'), ('meal', 'mixed dishes'), ('sandwich', 'mixed dishes'), ('entree', 'mixed dishes'),
]
RAW_DROP = {'poultry', 'meat', 'fish and seafood'}   # raw meat, poultry and fish are not logged as eaten
NOISE = [r'broilers or fryers', r'meat only', r'separable lean only', r'separable lean and fat', r'trimmed to \S+ fat',
         r'all grades', r'choice', r'select', r'prime', r'ns as to .*', r'nfs', r'regular', r'enriched', r'unenriched', r'without salt',
         r'with salt', r'commercial', r'commercially prepared', r'prepared from recipe', r'home-prepared', r'includes usda commodity.*',
         r'composite of .*', r'year round average', r'upc: .*', r'skin not eaten', r'no skin', r'skin / coating eaten', r'all commercial varieties', r'mature seeds', r'fluid', r'dry heat', r'moist heat', r'farmed', r'wild', r'domesticated', r'ready-to-eat', r'not fortified', r'fortified']
STATES = [('hard-boiled', 'hard-boiled'), ('raw', 'raw'), ('cooked', 'cooked'), ('roasted', 'cooked'), ('boiled', 'cooked'), ('baked', 'cooked'), ('broiled', 'cooked'),
          ('grilled', 'cooked'), ('fried', 'fried'), ('steamed', 'cooked'), ('stewed', 'cooked'), ('braised', 'cooked'), ('pan-fried', 'fried'),
          ('scrambled', 'scrambled'), ('poached', 'cooked'), ('microwaved', 'cooked'), ('toasted', 'toasted'), ('dry', 'dry'), ('canned', 'canned')]
ADJ = {'white', 'brown', 'whole', 'wild', 'red', 'green', 'yellow', 'black', 'sweet', 'low-fat', 'nonfat', 'skim', 'plain', 'dark', 'light',
       'ground', 'lean', 'fresh', 'frozen', 'dried', 'whole-wheat', 'whole wheat', 'greek', 'cheddar', 'mozzarella', 'swiss', 'american',
       'jasmine', 'basmati', 'long-grain', 'short-grain', 'medium-grain', 'unsweetened', 'sweetened', 'reduced fat', 'lowfat'}
UNIT_WORDS = {'cups': 'cup', 'tablespoons': 'tbsp', 'tablespoon': 'tbsp', 'tbsp': 'tbsp', 'teaspoons': 'tsp', 'teaspoon': 'tsp', 'tsp': 'tsp',
              'ounces': 'oz', 'ounce': 'oz', 'oz': 'oz', 'fl oz': 'fl oz', 'slices': 'slice', 'pieces': 'piece', 'breasts': 'breast',
              'thighs': 'thigh', 'drumsticks': 'drumstick', 'wings': 'wing', 'eggs': 'egg', 'strips': 'strip', 'patties': 'patty',
              'links': 'link', 'leaves': 'leaf', 'cloves': 'clove', 'stalks': 'stalk', 'servings': 'serving', 'packages': 'package',
              'containers': 'container', 'bottles': 'bottle', 'cans': 'can', 'sandwiches': 'sandwich', 'tortillas': 'tortilla',
              'muffins': 'muffin', 'cookies': 'cookie', 'bars': 'bar', 'fillets': 'fillet', 'steaks': 'steak', 'chops': 'chop'}
BAD_UNITS = {'unit', 'units', 'shredded', 'chopped', 'diced', 'sliced', 'grated', 'cubed', 'mashed', 'pieces', 'nfs', 'raw', 'cooked'}
# the short name must not hide that a food is only the white or the yolk
NAMES = {'Eggs, Grade A, Large, egg whole': 'Eggs, whole, large', 'Eggs, Grade A, Large, egg white': 'Egg white, large',
         'Eggs, Grade A, Large, egg yolk': 'Egg yolk, large'}
SKIP_PORTION = re.compile(r'quantity not specified|guideline amount', re.I)


def log(*a):
    print(*a, file=sys.stderr)


def latest_zips():
    try:
        html = urllib.request.urlopen(PAGE, timeout=60).read().decode('utf-8', 'replace')
    except Exception as e:
        log('Could not read the download page, using fallback names:', e)
        html = ''
    out = {}
    for k in KINDS:
        names = sorted(set(re.findall(r'FoodData_Central_%s_csv_[0-9-]+\.zip' % k, html)))
        out[k] = BASE + (names[-1] if names else FALLBACK[k])
    return out


def download(url, cache_dir):
    os.makedirs(cache_dir, exist_ok=True)
    path = os.path.join(cache_dir, url.rsplit('/', 1)[1])
    if not os.path.exists(path):
        log('Downloading', url)
        with urllib.request.urlopen(url, timeout=600) as r, open(path, 'wb') as f:
            while True:
                b = r.read(1 << 20)
                if not b:
                    break
                f.write(b)
    return path


def read_csv(z, name):
    """Rows of the first file in the zip whose basename is `name` (USDA nests files in a folder)."""
    for info in z.infolist():
        if os.path.basename(info.filename) == name:
            with z.open(info) as f:
                yield from csv.DictReader(io.TextIOWrapper(f, 'utf-8-sig'))
            return


def category_of(text, name):
    t = (text or '').lower() + ' | ' + name.lower()
    for kw, cat in CAT_RULES:
        if kw in t:
            return cat
    return 'other'


KIND_NOUNS = {'cheese', 'milk', 'bread', 'rice', 'beans', 'yogurt', 'ice creams', 'ice cream', 'soup', 'sauce', 'juice', 'sausage',
              'bagels', 'cake', 'pie', 'crackers', 'pasta', 'noodles', 'muffins', 'rolls', 'tortillas', 'potatoes', 'lettuce', 'squash',
              'peppers', 'onions', 'cabbage', 'apples', 'grapes', 'oil', 'salad dressing', 'pudding', 'pizza', 'cookies', 'candies', 'tea',
              'coffee', 'cereal', 'oats', 'wheat flour', 'syrup', 'jams', 'honey', 'butter', 'cream', 'sour cream', 'cream cheese'}
ANIMALS = {'chicken', 'beef', 'pork', 'lamb', 'turkey', 'veal', 'egg', 'duck', 'ham', 'bison', 'goat', 'venison', 'salmon', 'tuna'}
GENERIC_HEAD = {'nuts', 'snacks', 'beverages', 'spices', 'sweeteners', 'fish', 'crustaceans', 'mollusks', 'cereals ready-to-eat', 'cereals',
                'fast foods', 'restaurant', 'alcoholic beverage', 'alcoholic beverages', 'seeds', 'vegetables', 'fruit', 'game meat',
                'formulated bar', 'leavening agents', 'seasoning mix', 'dessert topping', 'frozen novelties', 'candies', 'cookies'}


def friendly(desc, full=False):
    """'Chicken, broilers or fryers, breast, meat only, cooked, roasted' -> 'Chicken breast, cooked'.
    full=True keeps every meaningful part (used to tell apart foods that would share a short name)."""
    parts = [p.strip() for p in re.split(r',\s*', desc) if p.strip()]
    state, keep = None, []
    for p in parts:
        low = p.lower().strip('() ')
        if low in ('meat and skin', 'with skin', 'skin eaten'):
            p = low = 'with skin'   # keep skin-on apart from meat only
        if any(re.fullmatch(n, low) for n in NOISE):
            continue
        st = next((s for w, s in STATES if low == w or low.startswith(w + ' ') or low.endswith(' ' + w)), None)
        if st and len(low.split()) <= 3:
            state = state or st
            continue
        keep.append(p)
    if not keep:
        keep = parts[:1]
    h0 = keep[0].lower()
    if len(keep) > 1 and len(keep[1].split()) <= 3 and len(keep[1]) <= 24:
        k1 = keep[1].lower()
        if h0 in GENERIC_HEAD:
            head = keep[1][:1].upper() + keep[1][1:]
        elif h0 in KIND_NOUNS or k1 in ADJ:
            head = keep[1].capitalize() + ' ' + h0
        elif h0 in ANIMALS or len(k1.split()) == 1:
            head = keep[0] + ' ' + k1
        else:
            head = keep[0] + ', ' + k1
        rest = keep[2:]
    else:
        head, rest = keep[0], keep[1:]
    name = head
    if full:
        for r in rest:
            name += ', ' + r.lower()
    elif rest and len(name) < 28:
        r0 = re.sub(r'\s*\(.*', '', rest[0]).strip()
        name += ', ' + (r0 if len(r0) <= 24 else ' '.join(r0.split()[:2])).lower()
    if state:
        name += ', ' + state
    name = re.sub(r'\s+', ' ', name).strip(' ,')
    return name[:1].upper() + name[1:]


def portion_of(row, units):
    """USDA portion row -> [n, unit, grams] or None."""
    g = float(row.get('gram_weight') or 0)
    if g <= 0:
        return None
    desc = (row.get('portion_description') or '').strip()
    amount = float(row.get('amount') or 0) or 1.0
    if desc and not SKIP_PORTION.search(desc):
        m = re.match(r'^\s*([\d./]+)?\s*(.*)$', desc)
        if m.group(1):
            try:
                amount = eval_frac(m.group(1))
            except ValueError:
                pass
        word = m.group(2)
    else:
        unit = units.get(row.get('measure_unit_id') or '', '')
        word = row.get('modifier') or '' if unit in ('', 'undetermined') else unit
    word = re.split(r'[,(]', word.strip().lower())[0].strip()
    if not word or SKIP_PORTION.search(word):
        return None
    if 'serving' in word:
        word = 'serving'
    word = UNIT_WORDS.get(word, word)
    toks = word.split()
    if len(toks) > 2:
        word = toks[-1] if toks[-1] in UNIT_WORDS.values() else ' '.join(toks[:2])
    word = UNIT_WORDS.get(word, word)
    if word.endswith('s') and not word.endswith('ss') and len(word) > 3 and word not in ('oz', 'fl oz'):
        word = word[:-1]
    if amount <= 0 or len(word) > 20 or not re.search(r'[a-z]', word) or word in BAD_UNITS:
        return None
    return [round(amount, 3), word, round(g, 1)]


def eval_frac(s):
    if '/' in s:
        a, b = s.split('/', 1)
        return float(a) / float(b)
    return float(s)


def build(zips):
    foods = {}
    for path in zips:
        log('Reading', os.path.basename(path))
        with zipfile.ZipFile(path) as z:
            cats = {r['id']: r.get('description', '') for r in read_csv(z, 'food_category.csv')}
            cats.update({r.get('wweia_food_category') or r.get('id', ''): r.get('wweia_food_category_description', '')
                         for r in read_csv(z, 'wweia_food_category.csv')})
            units = {r['id']: r.get('name', '') for r in read_csv(z, 'measure_unit.csv')}
            nbr = {}
            for r in read_csv(z, 'nutrient.csv'):
                try:
                    nbr[int(float(r['id']))] = int(float(r.get('nutrient_nbr') or 0))
                except (ValueError, KeyError):
                    pass
            batch = {}
            for r in read_csv(z, 'food.csv'):
                if r.get('data_type') not in KEEP_TYPES:
                    continue
                batch[r['fdc_id']] = {'id': int(r['fdc_id']), 'type': r['data_type'], 'desc': r['description'].strip(),
                                      'cat': cats.get(r.get('food_category_id') or '', ''), 'n': {}, 'por': []}
            for r in read_csv(z, 'food_nutrient.csv'):
                f = batch.get(r['fdc_id'])
                if f is None:
                    continue
                try:
                    nid, amt = int(float(r['nutrient_id'])), float(r['amount'] or 0)
                except (ValueError, KeyError):
                    continue
                if nid not in WANT:
                    nid = NBR.get(nid) or NBR.get(nbr.get(nid, 0))
                if nid in WANT and nid not in f['n']:
                    f['n'][nid] = amt
            for r in read_csv(z, 'food_portion.csv'):
                f = batch.get(r['fdc_id'])
                p = f and portion_of(r, units)
                if p and not any(q[1] == p[1] for q in f['por']):
                    f['por'].append(p)
            foods.update(batch)
    return foods


def finish(foods):
    rank = {'survey_fndds_food': 0, 'foundation_food': 1, 'sr_legacy_food': 2}
    out, seen, short = [], {}, set()
    kinds, why = {}, {}
    skip = lambda k: why.__setitem__(k, why.get(k, 0) + 1)
    for f in sorted(foods.values(), key=lambda f: (rank[f['type']], -len(f['por']), f['id'])):
        desc = f['desc']
        if re.search(r'baby ?food|infant formula|toddler|\bbabies\b', desc, re.I):
            skip('baby'); continue
        survey = f['type'] == 'survey_fndds_food'
        name = desc if survey else NAMES.get(desc) or friendly(desc)
        cat = category_of(f['cat'], desc)
        if cat is None:
            skip('baby cat'); continue
        if cat in RAW_DROP and re.search(r'\braw\b', desc, re.I):
            skip('raw meat'); continue
        n = f['n']
        kcal = n.get(N_KCAL) or n.get(N_ATW_GEN) or n.get(N_ATW_SPEC)
        p, fat, c = n.get(N_PROT, 0), n.get(N_FAT, 0), n.get(N_CARB, 0)
        if kcal is None:
            if not (p or fat or c):
                skip('no nutrients ' + f['type']); continue
            kcal = 4 * p + 9 * fat + 4 * c
        full = desc if survey else friendly(desc, True)
        key = re.sub(r'[^a-z0-9]+', ' ', full.lower()).strip()
        if key in seen:   # near-duplicate (same food apart from noise words): keep the first (survey > foundation > SR, more portions first)
            skip('duplicate ' + f['type']); continue
        seen[key] = True
        if name.lower() in short:   # another food already uses this short name: use the longer one
            name = full
        short.add(name.lower())
        common = 2 if survey else 1 if f['type'] == 'foundation_food' else 0   # what people actually eat (FNDDS) first
        alias = desc if desc.lower() != name.lower() else ''
        kinds[f['type']] = kinds.get(f['type'], 0) + 1
        out.append([f['id'], name, alias, CATS.index(cat), round(kcal), round(c, 1), round(fat, 1), round(p, 1),
                    round(n.get(N_FIB, 0), 1), common, f['por'][:6]])
    log('kept per type:', kinds, 'read:', len(foods), 'skipped:', why)
    out.sort(key=lambda r: r[1].lower())
    return out


def write(rows, path=OUT):
    doc = {'v': 1, 'src': 'USDA FoodData Central', 'built': datetime.date.today().isoformat(), 'cats': CATS, 'foods': rows}
    raw = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with gzip.open(path, 'wb', compresslevel=9) as f:
        f.write(raw)
    size = os.path.getsize(path)
    log(f'{len(rows)} foods, {len(raw) / 1e6:.1f} MB raw, {size / 1e6:.2f} MB gzipped -> {path}')
    if size > MAX_BYTES:
        log('Warning: the gzipped file is over 4 MB; consider sharding.')
    return size


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--zips', nargs='*', help='local USDA CSV zip files instead of downloading')
    ap.add_argument('--out', default=OUT)
    ap.add_argument('--cache', default=os.path.join(ROOT, '.usda-cache'))
    a = ap.parse_args(argv)
    zips = a.zips or [download(u, a.cache) for u in latest_zips().values()]
    write(finish(build(zips)), a.out)


if __name__ == '__main__':
    main()
