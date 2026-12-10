const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname,'../docs/patrulhas.js'),'utf8');
const context = {Math,anguloCircular:a=>Math.atan2(Math.sin(a),Math.cos(a)),pneusDoTrajeto(){},tocaCarros:()=>false};
const criarPatrulhas = vm.runInNewContext(source+'\ncriarPatrulhas',context);

function simular(temLinha) {
 const mensagens=[],tiros=[],acertos=[];
 let detido=false,maxUnidades=0,armasDesenhadas=0;
 const gps={
  pontoRodoviario:(x,z)=>({x,z}),
  percurso:(a,b)=>[[a.x,a.z],[(a.x+b.x)/2,(a.z+b.z)/2],[b.x,b.z]]
 };
 const patrulhas=criarPatrulhas({
  gps,livre:()=>false,linha:()=>temLinha,rota:[[35,0],[90,0]],margemMutamba:{x:120,z:40},
  comunicar:codigo=>mensagens.push(codigo),somDisparo:(_,__,acertou)=>tiros.push(acertou),atingir:n=>acertos.push(n)
 });
 const jogador={x:0,z:0,armado:true,altitude:0};
 const desenho={servico(){},luzesPolicia(){},person(){},armaPolicia(){armasDesenhadas++},flush(){}};
 for(let i=0;i<500&&!detido;i++){
  patrulhas.passo(.05,jogador,true,()=>{detido=true});
  maxUnidades=Math.max(maxUnidades,patrulhas.perseguicao().length);
  patrulhas.desenhar(jogador,desenho,i*50);
 }
 patrulhas.passo(.05,jogador,false,()=>{});
 assert.equal(patrulhas.perseguicao().length,0);
 return {mensagens,tiros,acertos,detido,maxUnidades,armasDesenhadas}
}

const vista=simular(true);
assert.equal(vista.maxUnidades,2);
for(const aviso of ['central','apoio','pe','detencao'])assert.ok(vista.mensagens.includes(aviso),aviso);
assert.deepEqual(vista.acertos,[1,2,3]);
assert.equal(vista.detido,true);
assert.ok(vista.tiros.length>=3&&vista.armasDesenhadas>0);
const parede=simular(false);
assert.equal(parede.maxUnidades,2);
assert.equal(parede.tiros.length,0);
assert.equal(parede.detido,false);
console.log('Patrulhas: dois reforços, rádio, linha de visão, disparos, detenção e fim da perseguição.');
