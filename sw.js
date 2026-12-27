const C='tiradentes-v27',F=['./','index.html','crm.js','acesso.js','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
// cache:'reload' e 'no-cache' ignoram a cópia antiga que o navegador guarda por alguns minutos.
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
// Ao trocar de versão, recarrega o app aberto para a tela nova aparecer na hora.
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const k=(await caches.keys()).filter(x=>x.startsWith('tiradentes-')&&x!==C);await Promise.all(k.map(x=>caches.delete(x)));await self.clients.claim();if(k.length)for(const w of await self.clients.matchAll({type:'window'}))w.navigate(w.url).catch(()=>{})})())});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).pathname.includes('/api/'))return;e.respondWith((r.mode==='navigate'?fetch(r.url,{cache:'no-cache',credentials:'same-origin'}):fetch(r)).then(x=>{if(x.ok){const c=x.clone();caches.open(C).then(k=>k.put(r,c))}return x}).catch(()=>caches.match(r).then(x=>x||caches.match('index.html'))))});
