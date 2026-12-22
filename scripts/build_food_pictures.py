"""Builds the food pictures from Wikipedia photos. Run by the developer, never by the app.

Reads scripts/food_pictures.txt (which photo stands for which foods) and writes
  img/foods/<slug>.jpg     square, 256 px
  data/food-images.json    the words each picture answers to, and who took it under which licence
Only freely licensed photos are used. A second run only fetches what is new or changed.
The "Build food pictures" GitHub Action runs this whenever the list changes.

  pip install pillow
  python3 scripts/build_food_pictures.py --cache /tmp/food-pictures
"""
import argparse
import html
import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
API = 'https://en.wikipedia.org/w/api.php'
AGENT = 'FoodPictureBuilder/1.0 (https://github.com/VictoriaKerimov/plate)'   # Wikipedia asks for a way to reach the owner
SIZE = 256
FREE = re.compile(r'^(cc0|cc[ -]by(-sa)?\b|public domain|pd\b|attribution|copyrighted free use|gfdl|fal|no restrictions)', re.I)


def get(url, tries=12):
    """One request at a time, waiting as long as Wikipedia asks when it is busy."""
    for attempt in range(tries):
        try:
            request = urllib.request.Request(url, headers={'User-Agent': AGENT})
            with urllib.request.urlopen(request, timeout=30) as reply:
                return reply.read()
        except urllib.error.HTTPError as error:
            if error.code not in (429, 503) or attempt == tries - 1:
                raise
            wait = int(error.headers.get('Retry-After') or 5) + 1
            print('busy, waiting', wait, 'seconds')
            time.sleep(wait)


def query(**params):
    params.update(action='query', format='json', formatversion='2', redirects='1')
    return json.loads(get(API + '?' + urllib.parse.urlencode(params)))['query']


def read_list(path):
    """Yields (slug, article, words, focus) for each line; an optional 4th column says which part to crop to."""
    for line in path.read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        parts = [part.strip() for part in line.split('|')]
        words = [word.strip() for word in parts[2].split(';') if word.strip()]
        focus = tuple(float(n) for n in parts[3].split()) if len(parts) > 3 else (0.5, 0.5)
        yield parts[0], parts[1], words, focus


def batches(items, size=50):
    items = list(items)
    return [items[i:i + size] for i in range(0, len(items), size)]


def lead_photos(articles):
    """Article title -> the file name of its lead photo."""
    found = {}
    for group in batches(articles):
        reply = query(titles='|'.join(group), prop='pageimages', piprop='name', pilimit='50')
        moved = {m['from']: m['to'] for key in ('normalized', 'redirects') for m in reply.get(key, [])}
        photos = {page['title']: page.get('pageimage') for page in reply['pages']}
        for title in group:
            end = title
            while end in moved:
                end = moved[end]
            found[title] = photos.get(end)
    return found


def plain(text):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', text or ''))).strip()


def photo_details(files):
    """File name -> address of a 500 px copy, author, licence."""
    found = {}
    for group in batches(files):
        reply = query(titles='|'.join('File:' + name for name in group), prop='imageinfo',
                      iiprop='url|extmetadata', iiurlwidth='500',
                      iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl')
        moved = {m['from']: m['to'] for key in ('normalized', 'redirects') for m in reply.get(key, [])}
        pages = {page['title']: page for page in reply['pages']}
        for name in group:
            title = 'File:' + name
            while title in moved:
                title = moved[title]
            info = (pages.get(title, {}).get('imageinfo') or [None])[0]
            if not info:
                continue
            meta = {key: plain(value.get('value')) for key, value in info.get('extmetadata', {}).items()}
            found[name] = {'thumb': info['thumburl'].split('?')[0].replace('//thumb.wikimedia.org/', '//upload.wikimedia.org/'),
                           'by': (meta.get('Artist') or 'Unknown')[:80], 'lic': meta.get('LicenseShortName', ''),
                           'licUrl': meta.get('LicenseUrl', ''), 'page': info['descriptionurl']}
    return found


def cached(path, wanted, fetch):
    """Look up what the cache file lacks, and save it after every batch."""
    known = json.loads(path.read_text()) if path.exists() else {}
    for group in batches([item for item in dict.fromkeys(wanted) if item not in known]):
        known.update(fetch(group))
        path.write_text(json.dumps(known, ensure_ascii=False))
    return known


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', default='/tmp/food-pictures')
    args = parser.parse_args()
    cache = Path(args.cache)
    cache.mkdir(parents=True, exist_ok=True)
    entries = list(read_list(ROOT / 'scripts/food_pictures.txt'))
    leads = cached(cache / 'leads.json', [a for _, a, _, _ in entries if not a.startswith('File:')], lead_photos)
    chosen = {slug: (a[5:] if a.startswith('File:') else leads.get(a)) for slug, a, _, _ in entries}
    details = cached(cache / 'details.json', [name for name in chosen.values() if name], photo_details)

    out = ROOT / 'img/foods'
    out.mkdir(parents=True, exist_ok=True)
    listing = ROOT / 'data/food-images.json'
    before = {picture['id']: picture for picture in json.loads(listing.read_text(encoding='utf-8')).get('pictures', [])}
    pictures = []
    for slug, article, words, focus in entries:
        info = details.get(chosen[slug] or '')
        if not info or not FREE.match(info['lic']):
            print('skipped', slug, '|', article, '|', chosen[slug], '|', info and info['lic'])
            continue
        picture = {'id': slug, 'words': words, 'by': info['by'], 'lic': info['lic'], 'licUrl': info['licUrl'], 'page': info['page']}
        if focus != (0.5, 0.5):
            picture['crop'] = list(focus)
        same = all(before.get(slug, {}).get(key) == picture.get(key) for key in ('page', 'crop'))
        if same and (out / f'{slug}.jpg').exists():
            pictures.append(picture)
            continue
        original = cache / (re.sub(r'\W+', '-', chosen[slug])[:120] + '.img')
        if not original.exists():
            try:
                original.write_bytes(get(info['thumb']))
            except urllib.error.HTTPError as error:
                print('failed', slug, error, info['thumb'])
                continue
            time.sleep(1.5)   # Wikipedia limits how fast one address may download
        photo = Image.open(io.BytesIO(original.read_bytes())).convert('RGBA')
        photo = Image.alpha_composite(Image.new('RGBA', photo.size, 'white'), photo).convert('RGB')
        ImageOps.fit(photo, (SIZE, SIZE), Image.LANCZOS, centering=focus).save(out / f'{slug}.jpg', quality=78, optimize=True)
        pictures.append(picture)
    wanted = {picture['id'] for picture in pictures}
    for old in out.glob('*.jpg'):
        if old.stem not in wanted:
            old.unlink()
    listing.write_text(json.dumps({'pictures': pictures}, ensure_ascii=False, indent=0) + '\n', encoding='utf-8')
    print(len(pictures), 'pictures')


if __name__ == '__main__':
    main()
