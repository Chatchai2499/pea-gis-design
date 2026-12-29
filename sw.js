// Keep only the app shell and embedded public GIS in this scope.
const root = self.registration.scope;
const prefix = 'pea-field:' + root + ':';
const build = '1ad7efa6d120';
const cacheName = prefix + build;
const assets = ['manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png'].map(s=>root+s);
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  const page=await fetch(root+'index.html?v='+build,{cache:'reload'});
  if(!page.ok || !(await page.clone().text()).includes('id="field15"'))throw Error('App unavailable');
  await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})));
  await cache.put(root,page);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  url.search='';url.hash='';
  if(assets.includes(url.href)){
    event.respondWith(caches.match(url.href,{cacheName}).then(r=>r||fetch(req)));
  }else if(req.mode==='navigate' && [root,root+'index.html'].includes(url.href)){
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName);
      if(new URL(req.url).searchParams.get('offline')==='1'){
        const saved=await cache.match(root);
        if(saved)return saved;
      }
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),7000);
      try{
        const response=await fetch(req,{cache:'no-cache',signal:controller.signal});
        if(response.ok && !response.redirected && response.headers.get('Content-Type')?.includes('text/html')){
          const copy=response.clone();
          if((await copy.text()).includes('id="field15"')){
            try{await cache.put(root,response.clone())}catch{}
          }
          return response;
        }
        return await cache.match(root)||response;
      }catch(e){
        const saved=await cache.match(root);
        if(saved)return saved;
        throw e;
      }finally{clearTimeout(timer)}
    })());
  }
});
