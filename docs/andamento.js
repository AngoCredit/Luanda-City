function comprimentoDaPassada(velocidade){
 return 2.18+.62*Math.min(1,Math.max(0,(velocidade-2.45)/4));
}
function criarAndamento(){
 const movimento={rumo:0,fase:0,velocidade:0,corrida:false,alvo:0};
 function parar(rumo=movimento.rumo){
  movimento.velocidade=0;movimento.alvo=0;movimento.rumo=rumo;movimento.corrida=false
 }
 function avancar(p,dx,dz,correr,dt,livre,agachado=false,intensidade=1,analogico=false){
  if(dt<=0)return;
  const anterior=movimento.velocidade;
  let alvo=0,velocidade=anterior;
  if(dx||dz){
   const delta=Math.atan2(dx,dz)-movimento.rumo;
   const viragem=Math.atan2(Math.sin(delta),Math.cos(delta));
   const taxa=(anterior<.35?24:movimento.corrida?12:16)*(analogico?1.15:1);
   const rodado=Math.sign(viragem)*Math.min(taxa*dt,Math.abs(viragem)*(1-Math.exp(-dt*24)));
   movimento.rumo+=rodado;
   const alinhamento=Math.max(0,Math.cos(viragem-rodado));
   alvo=(agachado?1.45:correr?6.45:2.45)*alinhamento*intensidade;
   // Travar numa meia-volta evita arrastar os pés na direcção anterior.
   velocidade*=1-(1-alinhamento)*(1-Math.exp(-dt*22));
  }
  movimento.alvo=alvo;
  const aceleracao=alvo>velocidade?11:16;
  const suavizado=velocidade+(alvo-velocidade)*(1-Math.exp(-dt*aceleracao));
  const v=suavizado<.045&&!alvo?0:suavizado;
  const x=p.x,z=p.z;
  const nx=x+Math.sin(movimento.rumo)*v*dt,nz=z+Math.cos(movimento.rumo)*v*dt;
  if(livre(nx,nz)){p.x=nx;p.z=nz}
  else{
   if(livre(nx,z))p.x=nx;
   if(livre(p.x,nz))p.z=nz;
  }
  const distancia=Math.hypot(p.x-x,p.z-z),real=distancia/dt;
  movimento.velocidade=real;
  movimento.corrida=!agachado&&real>(movimento.corrida?3.5:3.85);
  const passada=agachado?1.45:comprimentoDaPassada(real);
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
