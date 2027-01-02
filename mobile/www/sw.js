const version='5d8aec76aacf23d6',files=["COMMUNITY-LICENSE.txt","THIRD-PARTY-NOTICES.txt","app-icon.png","app.webmanifest","art.js","backup.js","bell.wav","engine.js","fflate-LICENSE.txt","fflate.min.js","index.html","main.js","motion-data.js","movement.js","moves.js","notices.js","pine.svg","pocket.js","retreat.js","routine.js","style.css","three-LICENSE.txt","training.css","training.js"];
// SPDX-License-Identifier: MPL-2.0
'use strict';
// 仅处理安装清单内的社区版静态资源。激活时只清理同一安装范围自己的旧版缓存。
const folder=new URL('./',self.location.href);
if(!folder.pathname.endsWith('/forestime-community/') || self.registration.scope!==folder.href){
 throw Error('The offline edition requires its own forestime-community/ directory.');
}
const prefix='ftc-pocket:'+folder.pathname+':';
const cacheKey=prefix+version;
const assets=new Set(files.map(n=>new URL(n,folder).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheKey).then(c=>c.addAll([...assets]))));
self.addEventListener('activate',e=>e.waitUntil(
 caches.keys().then(names=>Promise.all(names.filter(n=>n!==cacheKey&&n.startsWith(prefix)&&/^[a-f0-9]{16}$/.test(n.slice(prefix.length))).map(n=>caches.delete(n)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const href=e.request.url===folder.href?new URL('index.html',folder).href:e.request.url;
 if(!assets.has(href))return;
 e.respondWith(caches.open(cacheKey).then(c=>c.match(href)).then(r=>r||fetch(e.request)));
});
