const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const js = fs.readFileSync(path.join(__dirname,'../docs/fila-setores.js'),'utf8');
const criar = vm.runInNewContext(js+'\ncriarFilaSetores');
const passo = () => new Promise(resolve=>setImmediate(resolve));

async function testar(){
 const pedidos=[],concluir=new Map();
 const atualizar=criar(chave=>new Promise(resolve=>{
  pedidos.push(chave);
  concluir.set(chave,resolve)
 }),2);
 const primeira=atualizar(['centro','vizinho','longe']);
 await passo();
 assert.deepEqual(pedidos,['centro','vizinho']);
 const segunda=atualizar(['novo','vizinho','novo-longe']);
 assert.equal(segunda.get('vizinho'),primeira.get('vizinho'));
 await primeira.get('longe');
 concluir.get('vizinho')();
 await passo();
 assert.deepEqual(pedidos,['centro','vizinho','novo']);
 concluir.get('centro')();
 await passo();
 assert.deepEqual(pedidos,['centro','vizinho','novo','novo-longe']);
 concluir.get('novo')();
 concluir.get('novo-longe')();
 await Promise.all(segunda.values());
 console.log('Fila do mapa: limite simultâneo, prioridade, deduplicação e descarte dos pedidos antigos.');
}

testar().catch(erro=>{console.error(erro);process.exitCode=1});
