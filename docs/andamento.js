function criarAndamento(){
 const movimento={rumo:0,fase:0,velocidade:0,corrida:false,alvo:0};
 function parar(rumo=movimento.rumo){
  movimento.velocidade=0;movimento.alvo=0;movimento.rumo=rumo;movimento.corrida=false
 }
 function avancar(p,dx,dz,correr,dt,livre,agachado=false,intensidade=1,analogico=false){
  if(dt<=0)return;
  let alvo=0;
  if(dx||dz){
   const delta=Math.atan2(dx,dz)-movimento.rumo;
   const viragem=Math.atan2(Math.sin(delta),Math.cos(delta));
   const limite=(movimento.velocidade<.35?18:movimento.corrida?9.5:12)*(analogico?1.35:1)*dt;
   const rodado=Math.max(-limite,Math.min(limite,viragem));
   movimento.rumo+=rodado;
   const alinhamento=Math.max(0,Math.cos(viragem-rodado));
   alvo=(agachado?1.35:correr?6.2:2.15)*alinhamento*alinhamento*intensidade;
  }
  movimento.alvo=alvo;
  const aceleracao=alvo>movimento.velocidade?20:26;
  const v=movimento.velocidade+Math.max(-aceleracao*dt,Math.min(20*dt,alvo-movimento.velocidade));
  const x=p.x,z=p.z;
  const nx=x+Math.sin(movimento.rumo)*v*dt,nz=z+Math.cos(movimento.rumo)*v*dt;
  if(livre(nx,z))p.x=nx;
  if(livre(p.x,nz))p.z=nz;
  const distancia=Math.hypot(p.x-x,p.z-z),real=distancia/dt;
  movimento.velocidade=real;
  movimento.corrida=Boolean(correr&&real>4.05);
  const passada=agachado?1.45:movimento.corrida?2.55:2.18;
  movimento.fase+=distancia*2*Math.PI/passada;
 }
 return Object.assign(movimento,{avancar,parar})
}

function criarAcoesPe(){
 const estado={agachado:false,salto:-1,aceno:-1,capoeira:-1,soco:-1,capoeiraCarregando:false};
 let duracaoCapoeira=0;
 function limpar(){estado.agachado=false;estado.salto=estado.aceno=estado.capoeira=estado.soco=-1}
 function tecla(code,duracao=0){
  if(!['KeyG','KeyC','KeyH','KeyB','Space'].includes(code))return false;
  if(estado.salto>=0||estado.soco>=0)return true;
  if(code==='KeyB'){limpar();estado.soco=0;return true}
  if(code==='KeyH'){
   if(duracao>0&&estado.capoeira<0){limpar();estado.capoeira=0;duracaoCapoeira=duracao}
   return true
  }
  estado.capoeira=-1;
  if(code==='Space'){limpar();estado.salto=0}
  if(code==='KeyC'){estado.agachado=!estado.agachado;estado.aceno=-1}
  if(code==='KeyG'){estado.agachado=false;estado.aceno=0}
  return true
 }
 function avancar(dt,mover){
  if(estado.soco>=0){estado.soco+=dt;if(estado.soco>=.58)estado.soco=-1}
  if(estado.salto>=0){estado.salto+=dt;if(estado.salto>=1.65)estado.salto=-1}
  if(estado.aceno>=0){estado.aceno+=dt;if(mover||estado.aceno>=3.8)estado.aceno=-1}
  if(estado.capoeira>=0){estado.capoeira+=dt;if(mover||estado.capoeira>=duracaoCapoeira)estado.capoeira=-1}
 }
 return Object.assign(estado,{limpar,tecla,avancar})
}

async function fazerCapoeira(acoes,morador,pode,tentarNovamente){
 if(acoes.capoeiraCarregando||acoes.capoeira>=0||!pode()||!morador?.carregarCapoeira)return;
 acoes.capoeiraCarregando=true;
 try{
  const duracao=await morador.carregarCapoeira();
  if(pode())acoes.tecla('KeyH',duracao);
 }catch{tentarNovamente()}
 finally{acoes.capoeiraCarregando=false}
}
