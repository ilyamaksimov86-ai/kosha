const CACHE_NAME = 'kosha-shell-v10';
const SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './assets/fonts/local-fonts.css',
  './assets/fonts/onest-normal-400-600-cyrillic.woff2',
  './assets/fonts/onest-normal-400-600-latin.woff2',
  './assets/fonts/spectral-italic-400-cyrillic.woff2',
  './assets/fonts/spectral-italic-400-latin.woff2',
  './assets/fonts/spectral-normal-400-cyrillic.woff2',
  './assets/fonts/spectral-normal-400-latin.woff2',
  './assets/fonts/spectral-normal-500-cyrillic.woff2',
  './assets/fonts/spectral-normal-500-latin.woff2',
  './assets/fonts/spectral-normal-600-cyrillic.woff2',
  './assets/fonts/spectral-normal-600-latin.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/kosha/pixar-calm.webp',
  './assets/kosha/pixar-happy.webp',
  './assets/kosha/pixar-sleeping.webp',
  './assets/kosha/pixar-worried.webp',
  './assets/kosha/disney-calm.webp',
  './assets/kosha/disney-happy.webp',
  './assets/kosha/disney-sleeping.webp',
  './assets/kosha/disney-worried.webp',
  './assets/voice/kosha-ru.mp3',
  './js/app.js',
  './js/home.js',
  './js/calendar.js',
  './js/companion.js',
  './js/moments.js',
  './js/night.js',
  './js/reminders.js',
  './js/insights.js',
  './js/kit.js',
  './js/kosha-art.js',
  './js/audio.js',
  './js/data.js',
  './js/sync.js',
  './js/quiet.js',
  './js/practices.js',
  './js/practice-scripts.js',
  './assets/voice/practices/fear.mp3',
  './assets/voice/practices/thoughts.mp3',
  './assets/voice/practices/close-ones.mp3',
  './assets/voice/practices/lonely.mp3',
  './assets/voice/practices/sleep.mp3',
  './assets/voice/practices/morning.mp3',
  './js/privacy.js',
  './js/privacy-ui.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' })))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kosha-shell-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache GitHub API or sync requests.
  if (!url.href.startsWith(self.registration.scope)) return;

  // Use a single versioned bundle, including when offline. Never mix modules
  // from different releases or search another app's caches on this origin.
  const key = request.mode === 'navigate' ? './index.html' : request;
  event.respondWith(
    caches.match(key, { cacheName: CACHE_NAME }).then(cached => cached || fetch(request))
  );
});

self.addEventListener('notificationclick', event => {
  if (event.notification.tag !== 'kosha-evening') return;
  event.notification.close();
  event.waitUntil(self.clients.openWindow(new URL('?view=evening', self.registration.scope).href));
});
