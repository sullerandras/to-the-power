// Offline play: keeps a copy of the whole game on the device. Runs only when the game is opened from an https address (or localhost).
// The game always starts from the copy. Each start also fetches the current files, which the next start uses.
importScripts('js/core.js', 'js/jokers.js', 'js/content.js');   // for the list of pictures; a change in these also reinstalls this worker

const CACHE = 'to-the-power';
const CODE = ['./', 'manifest.webmanifest', 'css/style.css', ...['version', 'core', 'jokers', 'content', 'game', 'sound', 'drag', 'tip', 'ui'].map(f => `js/${f}.js`)];
const PICTURES = [
  ...[180, 192, 512].map(n => `assets/icons/icon-${n}.png`),
  ...BX.JOKERS.map(j => `assets/jokers/${j.id}.svg`),
  ...BX.BOSSES.map(b => `assets/bosses/${b.id}.svg`),
  ...[...'shcd'].flatMap(s => Array.from({ length: 13 }, (_, i) => `assets/cards/${s}${i + 2}.svg`)),
  ...Object.keys(BX.RULES.goldPrice).map(n => `assets/cards/gold${n}.svg`),
];

// Saves nothing until every file has arrived, so a bad connection can't mix two versions.
async function refresh() {
  const got = await Promise.all([...CODE, ...PICTURES].map(async url => {
    const res = await fetch(url, { cache: 'no-cache' });
    if (res.ok) return [url, res, await res.clone().arrayBuffer()];
    if (PICTURES.includes(url) && res.status === 404) return null;   // a joker without a picture yet
    throw new Error(`${url}: ${res.status}`);
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(got.filter(Boolean).map(([url, res]) => cache.put(url, res)));
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(refresh()); });
self.addEventListener('fetch', e => {
  const { request } = e, page = request.mode === 'navigate';
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.cache === 'no-store') return;   // the check for a newer version must not get the copy
  const saved = caches.open(CACHE).then(c => c.match(page ? './' : request, { ignoreSearch: true }));
  e.respondWith(saved.then(res => res || fetch(request)));
  if (page) e.waitUntil(saved.then(refresh).catch(() => { /* offline: keep the copy we have */ }));
});
