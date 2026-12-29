/* Lets the app open without internet. Online, the newest files are always used and a copy is kept; offline (or when the
   connection is too slow), the kept copies are used. There is no version number or file list to update on a release. */
const CACHE = 'yum-app-v1';
const WAIT = 4000;             // a slow connection gets this long before the kept copy is used
const EXTRA = ['manifest.json', 'img/icons/sprite.svg', 'img/app-180.png', 'data/food-images.json',
  'fonts/dm-sans-latin.woff2', 'fonts/bricolage-latin.woff2', 'fonts/dm-sans-latin-ext.woff2', 'fonts/bricolage-latin-ext.woff2', 'vendor/zxing.min.js'];

/* First visit: keep the page and every script and stylesheet it names. */
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE), page = await fetch('./', { cache: 'no-cache' });
    if (!page.ok) throw new Error('The page could not be saved');
    const html = await page.clone().text();
    const named = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^":]+)"/g)].map(m => m[1]);
    await cache.put('./', page);
    await cache.addAll([...new Set([...named, ...EXTRA])].map(url => new Request(url, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

/* Menus are asked for with "?t=...", and the page with or without index.html: each is kept once. */
function keyFor(request, url){
  if (request.mode === 'navigate') return './';
  return url.pathname.includes('/menu/') ? url.origin + url.pathname : request.url;
}
async function answer(event, key, photo){
  const cache = await caches.open(CACHE), kept = await cache.match(key);
  if (kept && photo) return kept;                          // food photos never change
  // Without this the browser can hand back its own copy, up to 10 minutes old, right after an update.
  const fresh = fetch(event.request, { cache: 'no-cache' }).then(async reply => {
    if (reply.ok) await cache.put(key, reply.clone()).catch(() => {});
    return reply;
  });
  if (!kept) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  const slow = new Promise(resolve => setTimeout(resolve, WAIT, kept));
  return Promise.race([fresh.then(reply => reply.ok ? reply : kept, () => kept), slow]);
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url), scope = new URL(self.registration.scope);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (url.pathname.endsWith('foods.json.gz')) return;      // js/fooddb.js keeps its own copy
  event.respondWith(answer(event, keyFor(event.request, url), url.pathname.includes('/img/foods/')));
});
