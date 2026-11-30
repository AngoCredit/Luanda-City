function criarAndamento(){
 const movimento={rumo:0,fase:0,velocidade:0,corrida:false};
 function parar(rumo=movimento.rumo){
  movimento.velocidade=0;movimento.rumo=rumo;movimento.corrida=false
 }
 function avancar(p,dx,dz,correr,dt,livre){
  if(dt<=0)return;
  let alvo=0;
  if(dx||dz){
   const delta=Math.atan2(dx,dz)-movimento.rumo;
   const viragem=Math.atan2(Math.sin(delta),Math.cos(delta));
   const limite=(movimento.corrida?10:14)*dt;
   const rodado=Math.max(-limite,Math.min(limite,viragem));
   movimento.rumo+=rodado;
   const alinhamento=Math.max(0,Math.cos(viragem-rodado));
   alvo=(correr?4.8:1.55)*alinhamento*alinhamento;
  }
  const v=movimento.velocidade+Math.max(-18*dt,Math.min(12*dt,alvo-movimento.velocidade));
  const x=p.x,z=p.z;
  const nx=x+Math.sin(movimento.rumo)*v*dt,nz=z+Math.cos(movimento.rumo)*v*dt;
  if(livre(nx,z))p.x=nx;
  if(livre(p.x,nz))p.z=nz;
  const distancia=Math.hypot(p.x-x,p.z-z),real=distancia/dt;
  movimento.velocidade=real;
  movimento.corrida=real>(movimento.corrida?2.45:2.85);
  const alongar=Math.max(0,Math.min(1,(real-1.55)/(4.8-1.55)));
  movimento.fase+=distancia*2*Math.PI/(1.42+alongar*1.92)
 }
 return Object.assign(movimento,{avancar,parar})
}
