function cruzarAlvoPulso(olho, frente, alvo, dimensoes){
 const c=Math.cos(alvo.angle||0),s=Math.sin(alvo.angle||0);
 const x=olho[0]-alvo.x,z=olho[2]-alvo.z;
 const origem=[x*c-z*s,olho[1]-(alvo.y||0),x*s+z*c];
 const direcao=[frente[0]*c-frente[2]*s,frente[1],frente[0]*s+frente[2]*c];
 const [largura,comprimento,altura]=dimensoes;
 const min=[-largura,0,-comprimento],max=[largura,altura,comprimento];
 let entrada=.12,saida=55;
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
 let melhor=null,alcance=55;
 for(const alvo of alvos){
  if(Math.hypot(alvo.p.x-olho[0],alvo.p.z-olho[2])>59)continue;
  const d=cruzarAlvoPulso(olho,frente,alvo.p,alvo.dimensoes);
  if(d>=alcance)continue;
  alcance=d;melhor=alvo;
 }
 if(!melhor)return null;
 const a={x:olho[0],z:olho[2]},b={x:olho[0]+alcance*frente[0],z:olho[2]+alcance*frente[2]};
 return linha(a,b)?melhor:null
}

function criarArmaPulso(gl,pos,col,{alvos,linha,modelos}){
 const buffer=gl.createBuffer(),destrocos=[];
 let vertices=null,quadro=null,disparo=-Infinity;
 fetch('modelos/rifle-pulso.bin').then(r=>{
  if(!r.ok)throw Error('Modelo do rifle indisponível');
  return r.arrayBuffer()
 }).then(bytes=>{
  if(!bytes.byteLength||bytes.byteLength%72)throw Error('Modelo do rifle inválido');
  const malha=new Float32Array(bytes);
  vertices={malha,dados:malha.slice()};
 }).catch(console.warn);
 function atualizar(olho,yaw,angle,p){
  const s=Math.sin(yaw),c=Math.cos(yaw),i=Math.sin(angle),j=Math.cos(angle);
  const frente=[-s*j,-i,-c*j],direita=[c,0,-s],cima=[-s*i,j,-c*i];
  quadro=p?{olho,frente,direita,cima,alvo:selecionarAlvoPulso(olho,frente,alvos(p),linha)}:null;
  return quadro?.alvo?.tipo??''
 }
 function disparar(agora){
  if(!quadro||agora-disparo<360)return '';
  disparo=agora;
  const alvo=quadro.alvo;
  if(!alvo?.atingir?.())return 'Disparo';
  if(alvo.tipo==='condutor')destrocos.push({p:alvo.p,ate:agora+12000});
  quadro.alvo=null;
  return alvo.tipo==='condutor'?'Viatura destruída':'NPC abatido'
 }
 function desenhar(agora){
  while(destrocos.length&&destrocos[0].ate<=agora)destrocos.shift();
  const fumo=[];
  for(const {p,ate} of destrocos){
   if(p.tipo==='autocarro')modelos.autocarro(p,[.08,.075,.075]);
   else modelos.car(p,[.085,.068,.063]);
   modelos.avaria(p);
   for(let i=0;i<8;i++){
    const t=((agora-ate+12000+i*185)%1480)/1480;
    fumo.push({x:p.x+t*Math.sin(i)*.45,z:p.z+t*.6,y:(p.y||0)+.98+2.2*t,t,vida:1});
   }
  }
  if(destrocos.length){modelos.flush();modelos.desenharVapor(fumo)}
  if(!quadro)return;
  const {olho,frente,direita,cima,alvo}=quadro;
  const profundidade=gl.isEnabled(gl.DEPTH_TEST);
  gl.disable(gl.DEPTH_TEST);
  if(alvo?.tipo==='condutor'){modelos.condutor(alvo.p);modelos.flush()}
  if(vertices){
   const {malha,dados}=vertices,recuo=.085*Math.max(0,1-(agora-disparo)/145);
   for(let i=0;i<malha.length;i+=6){
    const x=malha[i]+.155,y=malha[i+1]-.155,z=malha[i+2]+.38-recuo;
    for(let n=0;n<3;n++)dados[i+n]=olho[n]+direita[n]*x+cima[n]*y+frente[n]*z;
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,dados,gl.DYNAMIC_DRAW);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
   gl.drawArrays(gl.TRIANGLES,0,dados.length/6);
  }
  if(profundidade)gl.enable(gl.DEPTH_TEST)
 }
 return {atualizar,disparar,desenhar,limpar(){quadro=null}}
}
