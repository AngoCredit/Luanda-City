const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const docs=path.join(__dirname,'..','docs');
const fonte=nome=>fs.readFileSync(path.join(docs,nome));
const bytes=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const ctx=vm.createContext({console,Float32Array,DataView});
for(const nome of ['piso.js','monumentos.js'])vm.runInContext(fonte(nome).toString('utf8'),ctx,{filename:nome});

const ficheiro=fonte('modelo.glb'),n=ficheiro.readUInt32LE(12),base=28+n;
const modelo=JSON.parse(ficheiro.subarray(20,20+n));
const central=bytes(ficheiro);
assert.equal(ctx.substituirVolumesMonumentos(central,base,modelo),864);
const piso=ctx.criarPiso();
piso.centro(central,base,modelo);
for(const key of ['0_0','-1_0','-1_-1']){
 const v=new DataView(bytes(fonte('regiao/'+key+'.bin'))),partes=[];
 for(let i=0,off=4;i<v.getUint32(0,true);i++){
  const count=v.getUint32(off+4,true);off+=8;
  partes.push({offset:off,count});off+=count*12;
 }
 piso.setor(key,v,partes);
}

const malhas=[],draws=[];
const gl={createBuffer:()=>({}),bindBuffer(){},vertexAttribPointer(){},
 bufferData:(_,dados)=>malhas.push(dados),drawArrays:(_,__,n)=>draws.push(n)};
const m=ctx.criarMonumentos(gl,0,1);
assert.equal(malhas.length,2);
assert(malhas.every(v=>v.length%18===0&&v.every(Number.isFinite)));
m.desenhar(578,425);
m.desenhar(-781,82);
assert.deepEqual(draws,malhas.map(m=>m.length/6));
for(const [x,z] of [[578,425],[-781,82],[-787,-2],[-787,-9]]){
 assert(piso.livre(x,z),'percurso sustentado pelo terreno original');
 assert.equal(m.altura(x,z,.25),0,'chegada ou passagem pedonal livre');
}
assert(m.altura(570.79,416.14,.25)>9,'fachada do Palácio bloqueia passagem');
assert(m.altura(-800,-1,.25)>6,'muralha da Fortaleza bloqueia passagem');
console.log('Monumentos: implantação, substituição de volumes, malhas WebGL e acessos.');
