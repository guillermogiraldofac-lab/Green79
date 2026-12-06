const cacheName = 'green85-app-v5';
const shell = ['./', './index.html', './styles.css?v=5', './golf.js', './lessons.js', './swing-graphics.js', './app.js?v=5', './app.webmanifest', './assets/hero.jpg', './assets/stance-front.jpg', './assets/stance-profile.jpg', './assets/icon.png', './assets/icon-192.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('green85-app-') && key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method!=='GET' || url.origin!==self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  if (event.request.mode==='navigate') {
    event.respondWith(fetch(event.request).catch(()=>caches.match('./index.html')));
  } else if (shell.slice(1).some(asset=>new URL(asset,self.registration.scope).pathname===url.pathname)) {
    event.respondWith(caches.match(event.request).then(cached=>cached || fetch(event.request)));
  }
});
