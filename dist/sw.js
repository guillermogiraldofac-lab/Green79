const cacheName = 'green79-app-v12';
const shell = ['./', './index.html', './styles.css?v=12', './golf.js?v=12', './club-benchmarks.js', './lessons.js?v=11', './handicap.js?v=9', './database.js', './swing-graphics.js?v=11', './swing-metrics.js', './swing-photos.js?v=11', './swing-studio.js?v=11', './app.js?v=12', './app.webmanifest', './assets/hero.jpg', './assets/icon.png', './assets/green79-logo.svg', './assets/icon-192.png'];
shell.push(...['driver','iron','putt','sand'].flatMap(p=>Array.from({length:5},(_,i)=>'./assets/swing-'+p+'-'+(i+1)+'.jpg')));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>/^(green79|green85)-app-/.test(key) && key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method!=='GET' || event.request.headers.has('Range') || url.origin!==self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  if (event.request.mode==='navigate') {
    event.respondWith(fetch(event.request).catch(()=>caches.match('./index.html')));
  } else if (shell.slice(1).some(asset=>new URL(asset,self.registration.scope).pathname===url.pathname)) {
    event.respondWith(caches.match(event.request).then(cached=>cached || fetch(event.request)));
  }
});
