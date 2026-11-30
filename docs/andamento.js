function criarAndamento(){
 const movimento={rumo:0,fase:0,velocidade:0,corrida:false};
 let vx=0,vz=0;
 function parar(rumo=movimento.rumo){
  vx=vz=movimento.velocidade=0;movimento.rumo=rumo;movimento.corrida=false
 }
 function avancar(p,dx,dz,correr,dt,livre){
  if(dt<=0)return;
  const norma=Math.max(1,Math.hypot(dx,dz)),alvo=correr?4.8:1.55;
  const ax=dx*alvo/norma-vx,az=dz*alvo/norma-vz;
  const travar=(!dx&&!dz)||(ax*vx+az*vz<0);
  const fator=Math.min(1,(travar?18:12)*dt/(Math.hypot(ax,az)||1));
  vx+=ax*fator;vz+=az*fator;
  const x=p.x,z=p.z;
  if(livre(x+vx*dt,z))p.x+=vx*dt;else vx=0;
  if(livre(p.x,z+vz*dt))p.z+=vz*dt;else vz=0;
  const distancia=Math.hypot(p.x-x,p.z-z),v=distancia/dt;
  movimento.velocidade=v;
  movimento.corrida=v>(movimento.corrida?2.45:2.85);
  if(distancia>.00001){
   const alvoRumo=Math.atan2(p.x-x,p.z-z),delta=alvoRumo-movimento.rumo;
   const viragem=Math.atan2(Math.sin(delta),Math.cos(delta)),limite=(movimento.corrida?9:13)*dt;
   movimento.rumo+=Math.max(-limite,Math.min(limite,viragem));
   const alongar=Math.max(0,Math.min(1,(v-1.55)/(4.8-1.55)));
   movimento.fase+=distancia*2*Math.PI/(1.62+alongar*1.72)
  }
 }
 return Object.assign(movimento,{avancar,parar})
}
