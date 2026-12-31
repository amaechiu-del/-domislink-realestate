const CACHE="domislink-property-offline-v1";
const SHELL="/property-offline.html";
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.add(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("domislink-property-offline-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin||req.mode!=="navigate"||url.search||!["/","/onelink"].includes(url.pathname))return;
 event.respondWith(fetch(req).catch(async()=>await caches.match(SHELL)||new Response("Offline", {status:503})));
});
