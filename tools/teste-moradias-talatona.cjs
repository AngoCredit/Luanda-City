const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const vm=require('node:vm');

async function testar(){
 const docs=path.join(__dirname,'..','docs');
 const contexto=vm.createContext({console,TextDecoder,Float32Array});
 for(const nome of ['carro-glb.js','modelos-urbanos.js']){
  vm.runInContext(await fs.readFile(path.join(docs,nome),'utf8'),contexto,{filename:nome});
 }
 const uploads=[],desenhos=[];
 const gl={ARRAY_BUFFER:1,STATIC_DRAW:2,FLOAT:3,TRIANGLES:4,isContextLost:()=>false,
  createBuffer:()=>({}),bindBuffer(){},vertexAttribPointer(){},
  bufferData:(_,dados)=>uploads.push(dados),drawArrays:(_,__,n)=>desenhos.push(n)};
 const carregar=async (url,tipo)=>{
  const ficheiro=await fs.readFile(path.join(docs,url));
  return tipo==='json'?JSON.parse(ficheiro.toString('utf8')):
   ficheiro.buffer.slice(ficheiro.byteOffset,ficheiro.byteOffset+ficheiro.byteLength);
 };
 const modelos=contexto.criarMoradiasTalatona(gl,0,1,carregar);
 modelos.aproximar(-4350,12560);
 for(let i=0;i<100&&modelos.ativas.length<2;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(modelos.ativas.length,2);
 for(const lote of modelos.ativas){
  const mundo=(u,v)=>contexto.pontoTalatona(lote,u,v);
  assert(!modelos.colisao(...mundo(-1.2,12.5),.22),'entrada na rua');
  for(let z=12.5;z>2.65;z-=.25)
   assert(!modelos.colisao(...mundo(-1.2,z),.22),'percurso pela abertura pedonal');
  assert(modelos.colisao(...mundo(-6.4,10.9),.22),'muro frontal');
  assert(modelos.colisao(...mundo(7.6,-3.8),.22),'piscina');
  assert(modelos.colisao(...mundo(0,-2),.22),'corpo da moradia');
  assert(Math.hypot(lote.porta[0]-mundo(-1.2,2.65)[0],lote.porta[1]-mundo(-1.2,2.65)[1])<1);
 }
 modelos.desenhar(-4350,12560);
 assert.deepEqual(desenhos.sort((a,b)=>a-b),[1724*3,1856*3]);
 assert(uploads.every(dados=>dados.every(Number.isFinite)));
 console.log('Talatona: geometria, portões, portas, muros e piscinas dos dois lotes.');
}
testar().catch(e=>{console.error(e);process.exitCode=1;});
