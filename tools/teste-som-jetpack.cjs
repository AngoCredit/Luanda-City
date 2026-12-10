const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');

const param=()=>({value:0,setTargetAtTime(v){this.value=v}});
function node(props={}){return {connect(other){return other},start(){},...props}}
const ganhos=[];
const audio={
 state:'running',currentTime:1,sampleRate:8000,
 createGain(){const g=node({gain:param()});ganhos.push(g);return g},
 createDynamicsCompressor:node,
 createBiquadFilter:()=>node({frequency:param(),Q:param()}),
 createOscillator:()=>node({frequency:param()}),
 createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
 createBufferSource:node
};
const contexto=vm.createContext({
 window:{AudioContext:function(){return audio}},
 document:{hidden:false,addEventListener(){}}
});
const docs=path.join(__dirname,'..','docs');
for(const nome of ['mundo.js','som-cidade.js'])
 vm.runInContext(fs.readFileSync(path.join(docs,nome),'utf8'),contexto,{filename:nome});
const definicoes=contexto.criarDefinicoesJogo(),som=contexto.criarSomCidade(definicoes);
som.desbloquear();
const campos={ativo:true,distanciaMar:0,velocidade:0,motorLigado:false,acelerar:false,trafego:1};
const [master,fundo,mar,,,,,vento,jato]=ganhos.map(g=>g.gain);
som.atualizar(campos);
const volumeSolo=fundo.value;
assert(volumeSolo>0&&mar.value>0);
assert.equal(vento.value,0);
assert.equal(jato.value,0);

const voo={...campos,voo:true,altitude:2438.4};
som.atualizar(voo);
const parado=jato.value;
assert(parado>0&&vento.value>.06,'propulsor e vento em voo estacionário, a 8 000 pés');
assert(fundo.value<volumeSolo/100);
som.atualizar({...voo,impulso:1});
assert(jato.value>parado);
som.atualizar({...voo,altitude:8000});
assert(vento.value>0&&jato.value>0);

definicoes.mudar('motor',0);som.atualizar(voo);
assert.equal(jato.value,0);assert(vento.value>0);
definicoes.mudar('motor',72);definicoes.mudar('ambiente',0);som.atualizar(voo);
assert(jato.value>0);assert.equal(vento.value,0);
definicoes.mudar('som',false);som.atualizar(voo);
assert.equal(master.value,0);
definicoes.restaurar();som.atualizar(campos);
assert.equal(vento.value,0);assert.equal(jato.value,0);assert.equal(fundo.value,volumeSolo);
console.log('Som: solo, voo, impulso, 8 000 pés, 8 000 m, volumes e aterragem.');
