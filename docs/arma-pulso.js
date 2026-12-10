const alcancePulso=150;
const niveisPulso=[1,2,3,8];
const duracaoIncendioPulso=18000,duracaoDestrocoPulso=30*60*1000;

function acertarCabecaPulso(olho,frente,p){
 const delta=[olho[0]-p.x,olho[1]-(p.y||0)-1.61,olho[2]-p.z];
 const b=delta.reduce((s,v,i)=>s+v*frente[i],0);
 const c=delta.reduce((s,v)=>s+v*v,0)-.145**2;
 const det=b*b-c;
 if(det<0)return Infinity;
 const d=-b-Math.sqrt(det);
 return d>=.12&&d<=alcancePulso?d:Infinity
}

function colisaoAlvoPulso(olho,frente,alvo){
 const corpo=cruzarAlvoPulso(olho,frente,alvo.p,alvo.dimensoes);
 const cabeca=alvo.tipo==='npc'?acertarCabecaPulso(olho,frente,alvo.p):Infinity;
 return {d:Math.min(corpo,cabeca),cabeca:cabeca<corpo}
}

function criarDanosTrafegoPulso(){
 const atingidas=new Map(),destrocos=[];
 function atingir(alvo,agora){
  const id=alvo.p.origemRede,n=(atingidas.get(id)??0)+1;
  if(n<4){
   atingidas.set(id,n);
   return n===1?'Viatura atingida':n===2?'Viatura a deitar fumo':'Motor gravemente danificado'
  }
  if(!alvo.atingir?.())return 'Impacto na viatura';
  atingidas.delete(id);
  destrocos.push({
   p:{...alvo.p,rodagem:0,esterco:0,origemColisao:'destroco'},
   ardeAte:agora+duracaoIncendioPulso,ate:agora+duracaoIncendioPulso+duracaoDestrocoPulso
  });
  return 'Viatura em chamas'
 }
 function visiveis(p,agora,alcance){
  while(destrocos.length&&destrocos[0].ate<=agora)destrocos.shift();
  return destrocos.filter(d=>Math.hypot(d.p.x-p.x,d.p.z-p.z)<alcance)
 }
 return {atingir,visiveis,fumo:id=>(atingidas.get(id)??0)>=2,get sofreuDano(){return atingidas.size>0}}
}

function cruzarAlvoPulso(olho, frente, alvo, dimensoes){
 const c=Math.cos(alvo.angle||0),s=Math.sin(alvo.angle||0);
 const x=olho[0]-alvo.x,z=olho[2]-alvo.z;
 const origem=[x*c-z*s,olho[1]-(alvo.y||0),x*s+z*c];
 const direcao=[frente[0]*c-frente[2]*s,frente[1],frente[0]*s+frente[2]*c];
 const [largura,comprimento,altura]=dimensoes;
 const min=[-largura,0,-comprimento],max=[largura,altura,comprimento];
 let entrada=.12,saida=alcancePulso;
 for(let i=0;i<3;i++){
  if(Math.abs(direcao[i])<.00001){
   if(origem[i]<min[i]||origem[i]>max[i])return Infinity;
   continue;
  }
  const a=(min[i]-origem[i])/direcao[i],b=(max[i]-origem[i])/direcao[i];
  entrada=Math.max(entrada,Math.min(a,b));saida=Math.min(saida,Math.max(a,b));
  if(entrada>saida)return Infinity;
 }
 return entrada
}

function selecionarAlvoPulso(olho,frente,alvos,linha){
 let melhor=null,alcance=alcancePulso;
 for(const alvo of alvos){
  if(Math.hypot(alvo.p.x-olho[0],alvo.p.z-olho[2])>alcancePulso+4)continue;
  const {d}=colisaoAlvoPulso(olho,frente,alvo);
  if(d>=alcance)continue;
  alcance=d;melhor=alvo;
 }
 if(!melhor)return null;
 const a={x:olho[0],z:olho[2]},b={x:olho[0]+alcance*frente[0],z:olho[2]+alcance*frente[2]};
 return linha(a,b)?melhor:null
}

function impactoPulsoNoMundo(olho,frente,limite,superficie){
 const ponto=d=>olho.map((v,i)=>v+frente[i]*d);
 const bloqueado=([x,y,z])=>y<=superficie(x,z);
 let antes=.12;
 for(let d=Math.min(.32,limite);;d=Math.min(d+.32,limite)){
  if(bloqueado(ponto(d))){
   let a=antes,b=d;
   for(let i=0;i<5;i++){
    const m=(a+b)*.5;
    if(bloqueado(ponto(m)))b=m;else a=m;
   }
   return {d:b,p:ponto(a)}
  }
  if(d>=limite)return null;
  antes=d;
 }
}

function criarArmaPulso(gl,pos,col,{alvos,frota=()=>[],linha,superficie=()=>-Infinity,modelos,som=()=>{}}){
 const buffer=gl.createBuffer(),danos=criarDanosTrafegoPulso();
 let vertices=null,quadro=null,disparo=-Infinity,trajeto=null;
 fetch('modelos/rifle-pulso.bin').then(r=>{
  if(!r.ok)throw Error('Modelo do rifle indisponível');
  return r.arrayBuffer()
 }).then(bytes=>{
  if(!bytes.byteLength||bytes.byteLength%72)throw Error('Modelo do rifle inválido');
  const malha=new Float32Array(bytes);
  vertices={malha,dados:malha.slice()};
 }).catch(console.warn);
 function atualizar(olho,yaw,angle,p,zoom=1){
  const s=Math.sin(yaw),c=Math.cos(yaw),i=Math.sin(angle),j=Math.cos(angle);
  const frente=[-s*j,-i,-c*j],direita=[c,0,-s],cima=[-s*i,j,-c*i];
  const ombro=p&&zoom<=3?[p.x+c*.34,p.y??1.4,p.z-s*.34]:null;
  quadro=p?{olho,frente,direita,cima,p,ombro,alvo:selecionarAlvoPulso(olho,frente,alvos(p),linha)}:null;
  return quadro?.alvo?.tipo??''
 }
 function disparar(agora){
  if(!quadro||agora-disparo<360)return '';
  disparo=agora;
  const {olho,frente,p,ombro}=quadro;
  const alvo=selecionarAlvoPulso(olho,frente,alvos(p),()=>true);
  const {d,cabeca}=alvo?colisaoAlvoPulso(olho,frente,alvo):{d:alcancePulso,cabeca:false};
  const parede=impactoPulsoNoMundo(olho,frente,d,superficie);
  const fim=parede?.p??olho.map((v,i)=>v+frente[i]*d);
  const distancia=parede?.d??d;
  trajeto={fim,impacto:!!(parede||alvo),origem:(ombro??olho).map((v,i)=>v+frente[i]*(ombro ? .89 : 1.05))};
  som('disparo',distancia);
  if(parede)return 'Impacto na superfície';
  quadro.alvo=null;
  if(alvo?.tipo==='condutor')return danos.atingir(alvo,agora);
  if(!alvo?.atingir?.(cabeca))return alvo?'Impacto':'Disparo';
  return cabeca?'Acerto na cabeça · +2 RP':'NPC abatido · +1 RP'
 }
 function desenharMalha(dados,modo){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,dados,gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
  gl.drawArrays(modo,0,dados.length/6);
 }
 function apoiar(p,mao){
  if(!quadro?.ombro||!mao)return;
  const {frente,direita}=quadro,c=Math.cos(p.angle),s=Math.sin(p.angle);
  const maoMundo=[p.x+mao[0]*c+mao[2]*s,(p.y||0)+mao[1]+.32,p.z-mao[0]*s+mao[2]*c];
  quadro.ombro=maoMundo.map((v,i)=>v-frente[i]*.32+direita[i]*.045)
 }
 function emitir(particulas,p,agora,tipo){
  const chama=tipo===2,n=chama?15:10;
  for(let i=0;i<n;i++){
   const f=((agora*.001+i/n+(p.z%17)*.13)%1+1)%1;
   const a=i*2.39,c=Math.cos(p.angle),s=Math.sin(p.angle),capo=p.tipo==='autocarro'?2.9:1.55;
   particulas.push({x:p.x+capo*s+Math.cos(a)*f*.63,z:p.z+capo*c+Math.sin(a)*f*.63,
    y:(p.y||0)+.72+f*(chama?1.20:2.7),t:f,vida:1,tipo});
  }
 }
 function desenhar(agora,observador=quadro?.p){
  const fumo=[],destrocos=observador?danos.visiveis(observador,agora,280):[];
  for(const {p,ardeAte} of destrocos){
   const arde=agora<ardeAte,cor=arde?[.054,.031,.023]:[.017,.015,.015];
   if(p.tipo==='autocarro')modelos.autocarro(p,cor);
   else modelos.car(p,cor);
   modelos.avaria(p);
   if(arde){emitir(fumo,p,agora,1);emitir(fumo,p,agora,2)}
  }
  if(destrocos.length)modelos.flush();
  if(observador&&danos.sofreuDano)for(const p of frota(observador,170)){
   if(danos.fumo(p.origemRede))emitir(fumo,p,agora,1)
  }
  if(fumo.length)modelos.desenharVapor(fumo);
  const idade=agora-disparo;
  if(trajeto&&idade>=0&&idade<160){
   const {origem,fim,impacto}=trajeto,dados=[];
   if(idade<65)dados.push(...origem,1,.59,.12,...fim,1,.86,.54);
   if(impacto)for(let i=0;i<9;i++){
    const a=i*2.399,d=.035+idade*.00155;
    dados.push(...fim,1,.82,.39,fim[0]+Math.cos(a)*d,fim[1]+(i%4-1)*d*.55,fim[2]+Math.sin(a)*d,1,.30,.055);
   }
   if(dados.length)desenharMalha(new Float32Array(dados),gl.LINES);
  }
  if(!quadro)return;
  const {ombro,frente,direita,cima,alvo}=quadro;
  if(alvo?.tipo==='condutor'){
   const profundidade=gl.isEnabled(gl.DEPTH_TEST);
   gl.disable(gl.DEPTH_TEST);modelos.condutor(alvo.p);modelos.flush();
   if(profundidade)gl.enable(gl.DEPTH_TEST)
  }
  if(vertices&&ombro){
   const {malha,dados}=vertices,recuo=.085*Math.max(0,1-(agora-disparo)/145);
   for(let i=0;i<malha.length;i+=6){
    const x=malha[i],y=malha[i+1],z=malha[i+2]+.08-recuo;
    for(let n=0;n<3;n++)dados[i+n]=ombro[n]+direita[n]*x+cima[n]*y+frente[n]*z;
   }
   desenharMalha(dados,gl.TRIANGLES);
  }
  if(idade>=0&&idade<85&&ombro){
   const centro=trajeto.origem;
   const dados=[];
   for(let i=0;i<12;i++){
    const ponta=j=>centro.map((v,n)=>{
     const a=j*Math.PI/6,raio=(j%2?.035:.14)*(1-idade/120);
     return v+raio*(direita[n]*Math.cos(a)+cima[n]*Math.sin(a))
    });
    dados.push(...centro,1,1,.76,...ponta(i),1,.40,.025,...ponta(i+1),1,.40,.025);
   }
   desenharMalha(new Float32Array(dados),gl.TRIANGLES);
  }
 }
 return {atualizar,apoiar,disparar,desenhar,
  destrocos(p,alcance=55){return danos.visiveis(p,performance.now(),alcance).map(d=>d.p)},
  limpar(){quadro=null}}
}
