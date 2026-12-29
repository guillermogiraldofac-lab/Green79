const publicApp = new URL(self.location.href).searchParams.has('public');
const cacheName = 'green79-app-v31';
const offlinePage = publicApp ? './offline.html' : './index.html';
const shell = [offlinePage, './styles.css?v=25', './golf.js?v=12', './club-benchmarks.js', './lessons.js?v=17', './handicap.js?v=9', './database.js?v=2', './profiles.js?v=2', './drive-direct.js?v=4', './drive-sync.js?v=1', './swing-graphics.js?v=14', './golfer3d.js?v=1', './swing-anim.js?v=4', './swing-measures.js?v=1', './assets/golfer.bin?v=1', './shot-data.js?v=3', './shot-spec.js?v=2', './swing-anim.css?v=3', './swing-metrics.js', './swing-photos.js?v=17', './swing-studio.js?v=12', './app.js?v=27', './app.webmanifest', './assets/hero.jpg', './assets/icon.png', './assets/green79-logo.svg', './assets/icon-192.png','./fonts/BarlowSemiCondensed-600.woff2','./fonts/BarlowSemiCondensed-700.woff2','./fonts/Inter-var.woff2','./assets/swing-stance-terrain.jpg','./assets/grips/superpuesto.jpg','./assets/grips/diez-dedos.jpg','./assets/grips/pulgar-evans.jpg','./assets/grips/dedos-izquierda.jpg','./assets/grips/putt-evans.jpg'];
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
    event.respondWith(fetch(event.request).catch(()=>caches.match(offlinePage)));
  } else if (shell.slice(1).some(asset=>new URL(asset,self.registration.scope).pathname===url.pathname)) {
    event.respondWith(caches.match(event.request).then(cached=>cached || fetch(event.request)));
  }
});
