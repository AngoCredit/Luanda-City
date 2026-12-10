const prefixo='luanda-pwa-';
const cacheSetores=prefixo+'setores-v1',cacheModelos=prefixo+'modelos-v1';
const atuais=new Set([cacheSetores,cacheModelos]);

self.addEventListener('install',evento=>evento.waitUntil(self.skipWaiting()));
self.addEventListener('activate',evento=>{
 evento.waitUntil((async()=>{
  const anteriores=(await caches.keys()).filter(nome=>nome.startsWith(prefixo)&&!atuais.has(nome));
  await Promise.all(anteriores.map(nome=>caches.delete(nome)));
  await self.clients.claim()
 })())
});

async function obter(evento,nome,limite){
 const requisicao=evento.request;
 let cache;
 try{
  cache=await caches.open(nome);
  const guardado=await cache.match(requisicao);
  if(guardado)return guardado;
 }catch{}
 const resposta=await fetch(requisicao);
 if(cache&&resposta.status===200){
  const copia=resposta.clone();
  evento.waitUntil((async()=>{
   await cache.put(requisicao,copia);
   const chaves=await cache.keys();
   await Promise.all(chaves.slice(0,Math.max(0,chaves.length-limite)).map(chave=>cache.delete(chave)))
  })().catch(()=>{}));
 }
 return resposta
}

self.addEventListener('fetch',evento=>{
 const requisicao=evento.request;
 if(requisicao.method!=='GET'||requisicao.headers.has('Range'))return;
 const url=new URL(requisicao.url);
 if(url.origin!==self.location.origin)return;
 if(/^\/regiao\/-?\d+_-?\d+\.bin$/.test(url.pathname)&&url.searchParams.has('revisao')){
  evento.respondWith(obter(evento,cacheSetores,24))
 }else if(/^\/modelos\/protagonista-versoes\/[^/]+\.[a-f0-9]{16}\.(?:bin|json)$/.test(url.pathname)){
  evento.respondWith(obter(evento,cacheModelos,12))
 }
});
