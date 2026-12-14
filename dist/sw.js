const CACHE='safia-offline-v10';
const FILES=['./','./index.html','./style.css?v=10','./app.js?v=10','./nunito-cyrillic.woff2','./nunito-latin.woff2','./balloon.svg','./clouds.svg','./plane.svg','./horizon.svg','./engine.mjs?v=10','./library.mjs?v=10','./winter.svg','./summer.svg','./spring.svg','./autumn.svg','./manifest.webmanifest','./apple-touch-icon.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('safia-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 event.respondWith(caches.open(CACHE).then(async cache=>{
  if(event.request.mode==='navigate'){
   try{return await fetch(event.request)}catch{return (await cache.match('./index.html'))||Response.error()}
  }
  return (await cache.match(event.request))||fetch(event.request);
 }));
});
