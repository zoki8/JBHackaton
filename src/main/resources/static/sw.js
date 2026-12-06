const CACHE = 'boothbait-v22';
const ASSETS = ['/', '/admin.html', '/admin.js', '/game.js', '/question-selection.js', '/rewards.js', '/answer-scoring.js', '/questions.json',
  '/icons/air.svg', '/icons/junie.svg', '/icons/intellij-idea.svg', '/icons/kotlin.svg',
  '/icons/pycharm.svg', '/icons/webstorm.svg', '/icons/toolbox.svg', '/icons/youtrack.svg'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(fetch(request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(request, copy)); }
    return response;
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === 'navigate' ? caches.match('/') : Promise.reject()))));
});