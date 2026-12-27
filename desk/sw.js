const version='novarow-desk-v1';
const files=['index.html','app.js','intent.js','desk.css','icon-192.png','icon-512.png','manifest.webmanifest'];
const paths=files.map(f=>new URL(f,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(paths))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(
 keys.filter(k=>k.startsWith('novarow-desk-')&&k!==version).map(k=>caches.delete(k))
)).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==location.origin)return;
 url.search='';url.hash='';
 if(url.href===self.registration.scope)url.pathname+='index.html';
 if(paths.includes(url.href))e.respondWith(caches.open(version).then(async c=>(await c.match(url.href))||fetch(e.request)));
});
