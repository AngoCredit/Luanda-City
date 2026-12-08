/* Regression checks for committed Blender V4 exports and renderer integration. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..','docs'),folder=path.join(root,'assets','ambiente-v2');
const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'));
const expected='estrada_urbana estrada_talatona rua_bairro estrada_rural cruzamento_x cruzamento_t curva_90 poste_urbano poste_residencial sinal_stop sinal_prioridade sinal_direcao semaforo arvore_acacia arvore_mangueira arvore_palmeira arvore_baobab arbusto relvado terreno_urbano terreno_rural terreno_praia terreno_talude rochas_pequenas rochas_grandes mar_ondas cachorro talatona_luxury talatona_exclusive'.split(' ');
assert.equal(manifest.version,'V4');
assert.equal(manifest.axis,'x,y_up,z_forward');
assert.deepEqual(manifest.assets.map(a=>a.id).sort(),expected.sort());
for(const a of manifest.assets){
 assert.equal(a.stride,24);assert.equal(a.vertices,a.triangles*3);
 assert.equal(a.bin,a.id+'.bin');assert.equal(a.glb,a.id+'.glb');
 const b=fs.readFileSync(path.join(folder,a.bin));
 assert.equal(b.length,a.vertices*24,a.id);
 for(let i=0;i<b.length;i+=4){const x=b.readFloatLE(i);assert(Number.isFinite(x));if(i%24>=12)assert(x>=0&&x<=1);else assert(Math.abs(x)<100);}
 const g=fs.readFileSync(path.join(folder,a.glb));
 assert.equal(g.toString('ascii',0,4),'glTF');assert.equal(g.readUInt32LE(4),2);assert.equal(g.readUInt32LE(8),g.length);
 const size=g.readUInt32LE(12);assert.equal(g.readUInt32LE(16),0x4e4f534a);
 const j=JSON.parse(g.toString('utf8',20,20+size));assert.equal(j.scenes.length,1);
 let triangles=0;
 function visit(i,depth=0){assert(depth<32);const n=j.nodes[i];if(n.mesh!==undefined)for(const p of j.meshes[n.mesh].primitives){assert.equal(p.mode??4,4);triangles+=j.accessors[p.indices??p.attributes.POSITION].count/3;}for(const ch of n.children??[])visit(ch,depth+1);}
 for(const i of j.scenes[j.scene??0].nodes)visit(i);
 assert.equal(triangles,a.triangles,a.id);
 if(a.animated)assert(j.animations?.length,a.id);
 console.log('OK asset',a.id,triangles,'triangles');
}
const arrayBuffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const draws=[],uploads=[];
const gl=new Proxy({
 createBuffer:()=>({}),createTexture:()=>({}),getUniformLocation:(_,s)=>s,
 bufferData:(_,b)=>uploads.push(b),drawArrays:(_,start,n)=>draws.push(n)
},{get(o,k){return o[k]??(()=>{});}});
const synthetic=Buffer.alloc(6);
const fetch=async u=>{
 const rel=u.split('?')[0];const b=rel==='postes.bin'?synthetic:fs.readFileSync(path.join(root,rel));
 return {ok:true,arrayBuffer:async()=>arrayBuffer(b)};
};
const ctx=vm.createContext({console,fetch,AbortSignal,TextDecoder,ArrayBuffer,Float32Array,DataView,Uint8Array});
for(const p of ['rua-modelos.js','postes.js','vegetacao-v4.js','materiais-v4.js','mar-v4.js','semaforos-v4.js','detalhes-v4.js'])vm.runInContext(fs.readFileSync(path.join(root,p),'utf8'),ctx,{filename:p});
async function main(){
 await vm.runInContext('Promise.all([carregarMoradiasBlenderV4(),carregarCaoV4()])',ctx);
 const frames=vm.runInContext('caoV4Frames',ctx);
 assert.equal(frames.length,25);assert.equal(frames[0].length,3432*6);
 assert(frames[1].some((v,i)=>v!==frames[0][i]));
 assert.equal(vm.runInContext('moradiasBlenderV4.size',ctx),2);
 const model=vm.runInContext('streetModels',ctx)(gl,0,1);
 for(const id of ['a','b']){
  const p={id,municipio:'Talatona',preco:200000,x:0,z:0,angle:0,angulo:0};
  model.casa(p);model.flush();
  assert([4668,5172].includes(draws.at(-1)));
  assert(vm.runInContext('colisaoLuxoTalatona',ctx)(p,-1.05,-6.8));
  assert(!vm.runInContext('colisaoLuxoTalatona',ctx)(p,0,2.7));
 }
 model.cao({x:0,z:0,angle:0},4,1,1,0);model.flush();assert.equal(draws.at(-1),3432+72);
 const lamps=await vm.runInContext('criarLuzesUrbanas',ctx)(gl,{},0,1);
 // The optional fetch is asynchronous; let it finish before updating.
 await new Promise(resolve=>setImmediate(resolve));
 draws.length=0;lamps.atualizar(0,0);lamps.desenhar(.5);
 assert.deepEqual(draws,[288,0,36]);
 draws.length=0;lamps.atualizar(0,0,[{x:2,z:2}]);lamps.desenhar(.5);
 assert.deepEqual(draws,[288,0,36]);
 const residential=uploads.at(-2);let high=0;for(let i=1;i<residential.length;i+=6)high=Math.max(high,residential[i]);assert(high>5&&high<5.2);
 draws.length=0;lamps.atualizar(144,0);lamps.desenhar(1);
 assert.deepEqual(draws,[72,36]);
 console.log('OK renderer: variants, collision, animated dog, lamp near/far');
 const extrair=vm.runInContext('extrairArvoresV4',ctx);
 const tiles=new Map();
 for(const [key,n] of [['0_0',34],['-3_6',570]]){
  const view=new DataView(arrayBuffer(fs.readFileSync(path.join(root,'regiao',key+'.bin')))),parts=[];
  let off=4;for(let i=0;i<view.getUint32(0,true);i++){
   const corOriginal=view.getUint32(off,false)>>>8,count=view.getUint32(off+4,true);off+=8;
   parts.push({corOriginal,count,offset:off});off+=count*12;
  }
  const arvoresV4=extrair(view,parts);assert.equal(arvoresV4.length,n);tiles.set(key,{parts,arvoresV4});
 }
 const veg=vm.runInContext('criarVegetacaoV4',ctx)(gl,0,1);await veg.ready;
 draws.length=0;veg.atualizar(tiles,541,411,8,false);veg.desenhar();
 assert(draws.at(-1)>0&&draws.at(-1)<=12*7170);
 draws.length=0;veg.atualizar(tiles,541,411,200,false);veg.desenhar();assert.equal(draws.length,0);
 const png=vm.runInContext('extrairTexturaV4',ctx);
 for(const [id,names] of [['estrada_urbana',['Asfalto','Betao']],['estrada_rural',['Terra']],['terreno_praia',['Areia']],['relvado',['Relva']]]){
  const b=arrayBuffer(fs.readFileSync(path.join(folder,id+'.glb')));
  for(const name of names){const bytes=png(b,name),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);assert.equal(d.getUint32(16),256);assert.equal(d.getUint32(20),256);}
 }
 console.log('OK 604 mapped trees, LOD, five embedded textures');
 const sea=vm.runInContext('criarMarV4',ctx)(gl,0);await sea.ready;
 assert(sea.desenhar(0,0,0,1,true,false));assert.equal(draws.at(-1),13848);
 const before=uploads.at(-1);
 assert(sea.desenhar(0,0,500,1,true,false));const after=uploads.at(-1);
 assert(after.some((v,i)=>v!==before[i]));
 for(let i=1;i<after.length;i+=3)assert(after[i]>=-.54&&after[i]<=-.26);
 assert(!sea.desenhar(0,0,500,0,true,false));assert(!sea.desenhar(0,0,500,1,true,true));
 console.log('OK Blender ocean morph animation and fallback');
 const extractSignals=vm.runInContext('extrairSemaforosV4',ctx);
 const sigTiles=new Map();
 for(const [key,n] of [['0_0',157],['-2_5',1]]){
  const view=new DataView(arrayBuffer(fs.readFileSync(path.join(root,'regiao',key+'.bin')))),parts=[];
  let off=4;for(let i=0;i<view.getUint32(0,true);i++){
   const corOriginal=view.getUint32(off,false)>>>8,count=view.getUint32(off+4,true);off+=8;
   parts.push({corOriginal,count,offset:off});off+=count*12;
  }
  const semaforosV4=extractSignals(view,parts);assert.equal(semaforosV4.length,n);sigTiles.set(key,{semaforosV4});
 }
 const sig=vm.runInContext('criarSemaforosV4',ctx)(gl,{},0,1);await sig.ready;
 const p=sigTiles.get('0_0').semaforosV4[0];draws.length=0;
 sig.atualizar(sigTiles,p.x,p.z,8,false);sig.desenhar(0);
 assert.equal(draws.length,4);assert(draws[0]>0);assert.equal(draws[1],draws[0]*2);assert.equal(draws[2],draws[1]);assert.equal(draws[3],draws[1]);
 console.log('OK 158 matched signals and Blender mesh');
 const detailExtract=vm.runInContext('extrairDetalhesV4',ctx);
 const detailTiles=new Map();
 for(const key of ['-1_-1','-3_6']){
  const view=new DataView(arrayBuffer(fs.readFileSync(path.join(root,'regiao',key+'.bin')))),parts=[];
  let off=4;for(let i=0;i<view.getUint32(0,true);i++){
   const corOriginal=view.getUint32(off,false)>>>8,count=view.getUint32(off+4,true);off+=8;
   parts.push({corOriginal,count,offset:off});off+=count*12;
  }
  const detalhesV4=detailExtract(view,parts,key);assert(detalhesV4.length>0&&detalhesV4.length<=240);assert.equal(JSON.stringify(detalhesV4),JSON.stringify(detailExtract(view,parts,key)));
  detailTiles.set(key,{detalhesV4});
 }
 const coast=detailTiles.get('-1_-1').detalhesV4;
 assert.equal(coast.filter(p=>p.type.startsWith('rochas')).length,49);
 for(const id of ['relvado','arbusto','rochas_grandes','rochas_pequenas'])assert(coast.some(p=>p.type===id));
 const details=vm.runInContext('criarDetalhesV4',ctx)(gl,0,1);await details.ready;
 const d=coast[0];draws.length=0;details.atualizar(detailTiles,d.x,d.z,8,false,()=>true,[]);details.desenhar();assert(draws.at(-1)>0&&draws.at(-1)<=20*2940);
 draws.length=0;details.atualizar(detailTiles,d.x,d.z,8,false,()=>false,[]);details.desenhar();assert.equal(draws.length,0);
 console.log('OK residential lamp, deterministic details, 49 rock positions, ground fallback');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))if(m[1].trim())new vm.Script(m[1]);
 console.log('OK inline JavaScript syntax');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
