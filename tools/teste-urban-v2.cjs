const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const urban=require('../docs/urban-v2.js'),catalog=require('../docs/assets/urban-v2/catalogo.json');
(async()=>{
 const models={};
 for(const [id,m] of Object.entries(catalog.models)){
  const mesh=await urban.decodeModel(m,catalog.palette);assert.equal(mesh.length,m.triangles*18);
  if(id.startsWith('residencia_'))urban.validarCasa(mesh);
  models[id]=mesh;const bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
  for(let i=0;i<mesh.length;i+=6)for(let j=0;j<3;j++){bounds[0][j]=Math.min(bounds[0][j],mesh[i+j]);bounds[1][j]=Math.max(bounds[1][j],mesh[i+j]);}
  console.log('OK '+id+' '+m.triangles+' '+JSON.stringify(bounds));
 }
 const uploads=[];const gl=new Proxy({createBuffer:()=>({}),bufferData:(target,data)=>uploads.push(data)},{get:(o,k)=>o[k]??(()=>{})});
 const ctx=vm.createContext({console,urbanV2:{carregar:()=>Promise.resolve(),modelo:p=>models[p.preco<=100000?'residencia_popular_01':p.preco<=190000?'residencia_intermedia_01':'residencia_premium_01']},fetch:async()=>({ok:false}),AbortSignal,Float32Array,Map,Math,Number});
 vm.runInContext(fs.readFileSync('docs/rua-modelos.js','utf8'),ctx);
 const modelsGame=vm.runInContext('streetModels',ctx)(gl,0,1);
 for(const [price,id] of [[100000,'residencia_popular_01'],[190000,'residencia_intermedia_01'],[250000,'residencia_premium_01']]){
  modelsGame.casa({id:'test',preco:price,x:20,z:30,angle:Math.PI/2});modelsGame.flush();
  assert.equal(uploads.at(-1).length,models[id].length);
  assert(Math.abs(uploads.at(-1)[0]-(20+models[id][2]))<.00001);
 }
 modelsGame.casa({id:'talatona-residencia',municipio:'Talatona',preco:250000,x:0,z:0,angle:0});modelsGame.flush();
 assert(uploads.at(-1).length>models.residencia_premium_01.length);
 console.log('OK three price tiers; rotation; premium Talatona fallback retained');
})().catch(e=>{console.error(e);process.exitCode=1;});
