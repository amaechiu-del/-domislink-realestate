const CACHE="domislink-property-offline-v2";
const SHELL="/property-offline.html";
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.add(SHELL))));
// Preserve active workflows. First installs activate normally; an update waits for
// tabs to close or for an explicit browsing-screen user action.
self.addEventListener("message",event=>{
 if(event.data?.type!=="PROPERTY_ACTIVATE_UPDATE"||!event.source?.url)return;
 const source=new URL(event.source.url);
 if(source.origin!==self.location.origin||!["/onelink","/onelink/saved"].includes(source.pathname))return;
 event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(async clients=>{
  const safe=clients.every(client=>{const u=new URL(client.url);return u.origin===self.location.origin&&["/","/onelink","/onelink/saved"].includes(u.pathname)});
  if(!safe){event.source.postMessage({type:"PROPERTY_UPDATE_DEFERRED"});return}
  await self.skipWaiting();
  event.source.postMessage({type:"PROPERTY_UPDATE_READY"});
 }));
});
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("domislink-property-offline-")&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin||req.mode!=="navigate"||url.search||!["/","/onelink"].includes(url.pathname))return;
 event.respondWith(fetch(req).catch(async()=>await caches.match(SHELL,{cacheName:CACHE})||new Response("Offline", {status:503})));
});
