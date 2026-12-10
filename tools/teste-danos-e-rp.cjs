const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ler = ficheiro=>fs.readFileSync(path.join(__dirname,'../docs',ficheiro),'utf8');
const dados=new Map();
const localStorage={getItem:k=>dados.get(k)??null,setItem:(k,v)=>dados.set(k,v)};
function elemento(){
 return {children:[],textContent:'',append(el){this.children.push(el)},replaceChildren(el){this.children=[el]}};
}
const contexto=vm.createContext({localStorage,document:{createElement:elemento}});
const {criarDanosTrafegoPulso,colisaoAlvoPulso}=vm.runInContext(
 ler('arma-pulso.js')+'\n({criarDanosTrafegoPulso,colisaoAlvoPulso})',contexto);
const criarRegistoRP=vm.runInContext(ler('registo-rp.js')+'\ncriarRegistoRP',contexto);

const danos=criarDanosTrafegoPulso();
const p={x:4,z:9,origemRede:'viatura:1'};
let imobilizada=0;
const alvo={p,atingir:()=>++imobilizada};
assert.equal(danos.atingir(alvo,0),'Viatura atingida');
assert.equal(danos.fumo(p.origemRede),false);
assert.equal(danos.atingir(alvo,500),'Viatura a deitar fumo');
assert.equal(danos.fumo(p.origemRede),true);
assert.equal(danos.atingir(alvo,1000),'Motor gravemente danificado');
assert.equal(imobilizada,0);
assert.equal(danos.atingir(alvo,1500),'Viatura em chamas');
assert.equal(imobilizada,1);
assert.equal(danos.fumo(p.origemRede),false);
const [resto]=danos.visiveis(p,1500,120);
assert.equal(resto.p.origemColisao,'destroco');
assert.equal(resto.ardeAte,19500);
assert.equal(resto.ate-resto.ardeAte,30*60*1000);
assert.equal(danos.visiveis(p,resto.ate-1,120).length,1);
assert.equal(danos.visiveis(p,resto.ate,120).length,0);

const npc={p:{x:0,z:-8},dimensoes:[.31,.27,1.48],tipo:'npc'};
assert.equal(colisaoAlvoPulso([0,1.61,0],[0,0,-1],npc).cabeca,true);
assert.equal(colisaoAlvoPulso([0,1.28,0],[0,0,-1],npc).cabeca,false);
assert.equal(colisaoAlvoPulso([.25,1.7,0],[0,0,-1],npc).d,Infinity);

let conta={id:'a'};
const rp=criarRegistoRP({perfil:()=>conta});
rp.registar();rp.registar(true);
function resumo(registo){
 const secao=elemento();
 registo.montar(secao);
 return secao.children.map(p=>p.textContent).slice(1)
}
assert.deepEqual(resumo(rp),['RP · 3','NPCs abatidos · 2','Acertos na cabeça · 1']);
conta={id:'b'};
assert.equal(resumo(rp)[0],'RP · 0');
conta={id:'a'};
assert.equal(resumo(criarRegistoRP({perfil:()=>conta}))[0],'RP · 3');
console.log('Danos, fumo, fogo, expiração dos destroços, acertos na cabeça e persistência de RP validados.');
