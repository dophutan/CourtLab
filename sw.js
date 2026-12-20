'use strict';
const CACHE='courtlab-shell-v3.8.1-r1',ROOT=new URL('./',self.location.href);
const CORE=['./','index.html','style.css?v=3.8.1','shots.js?v=3.8.1','tactics.js?v=3.8.1','clay-capture.js?v=3.8.1','clay-rig.js?v=3.8.1','model.js?v=3.8.1','court.js?v=3.8.1','clay-player.js?v=3.8.1','clay-asset.js?v=3.8.1','clay-mesh.js?v=3.8.1','court3d.js?v=3.8.1','samples.js?v=3.8.1','storage.js?v=3.8.1','app.js?v=3.8.1','capture-studio.js?v=3.8.1','pwa.js?v=3.8.1','manifest.webmanifest','favicon.svg','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(p=>new Request(new URL(p,ROOT),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('courtlab-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 if(req.mode==='navigate'){if(u.pathname!==ROOT.pathname&&u.pathname!==new URL('index.html',ROOT).pathname)return;e.respondWith(fetch(req).catch(async()=>await caches.match(new URL('./',ROOT))||await caches.match(new URL('index.html',ROOT))));return;}
 const core=CORE.some(p=>new URL(p,ROOT).href===u.href),asset=/^softclay-(male|female)-(court|studio)\.glb$/.test(u.pathname.slice(ROOT.pathname.length));if(!core&&!asset)return;
 e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});}return res;})));
});
