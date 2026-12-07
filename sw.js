const C = 'ctr-v176';
const FILES = ['./', 'index.html', 'about.html', 'faq.html', 'bus-driver.html', 'bhojpuri-bangers.html', 'baraat-beats.html', 'style.css', 'assets/bus-driver-scene.js', 'assets/bus-drivers/viewport-scene.js', 'assets/bus-drivers/nh48_bus_16x9_desktop_hero.html', 'assets/bus-drivers/nh48_bus_1x1_square_card.html', 'assets/bus-drivers/nh48_bus_21x9_ultrawide_banner.html', 'assets/bus-drivers/nh48_bus_3x4_sidebar_card.html', 'assets/bus-drivers/nh48_bus_4x1_slim_header.html', 'assets/bus-drivers/nh48_bus_4x3_tablet_card.html', 'assets/bus-drivers/nh48_bus_9x16_mobile_hero.html', 'manifest.webmanifest', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/backgrounds/image.png', 'assets/support/kal-phir-se-support-qr.jpg', 'assets/bhojpuri-bangers/Desktop Hero Banner.webp', 'assets/bhojpuri-bangers/Mobile Full-Screen Hero.webp', 'assets/bhojpuri-bangers/Sidebar and Mobile Card.webp', 'assets/bhojpuri-bangers/Slim Website Header Banner.webp', 'assets/bhojpuri-bangers/Square Thumbnail and Card.webp', 'assets/bhojpuri-bangers/Tablet and Blog Card.webp', 'assets/bhojpuri-bangers/Ultrawide Website Banner.webp', 'assets/Shadi Masala/Desktop Hero Banner.webp', 'assets/Shadi Masala/Mobile Full-Screen Hero.webp', 'assets/Shadi Masala/Sidebar & Mobile Card.webp', 'assets/Shadi Masala/Slim Website Header Banner.webp', 'assets/Shadi Masala/Square Thumbnail & Card.webp', 'assets/Shadi Masala/Tablet & Blog Card.webp', 'assets/Shadi Masala/Ultrawide Website Banner.webp', 'assets/Shadi Masala/misterminocha-dhol-beats-141224.mp3', 'assets/bhojpuri-bangers/freesound_community-dj-beats-38545.mp3', 'bhakti-mode.html', 'assets/bhakti-song/Desktop Hero Banner.webp', 'assets/bhakti-song/Mobile Full-Screen Hero.webp', 'assets/bhakti-song/Sidebar & Mobile Card.webp', 'assets/bhakti-song/Slim Website Header Banner.webp', 'assets/bhakti-song/Square Thumbnail & Card.webp', 'assets/bhakti-song/Tablet & Blog Card.webp', 'assets/bhakti-song/Ultrawide Website Banner.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  Promise.all([caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))), self.clients.claim()])
));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    fetch(r).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('index.html')))
  );
});
