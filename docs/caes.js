function criarCaesBairros(rede,modelos,livre,referencias){
 const bairros=new Map([
  ['Cazenga',[['Cazenga Popular',0],['Tala-Hady',4]]],
  ['Samba',[['Corimba',1],['Mabunda',2]]],
  ['Viana',[['500 casas',3],['Vila Chinesa',0]]],
  ['Sambizanga',[['São Paulo',4],['Largo Africano',1]]],
  ['Rangel',[['Vila Alice',2],['Terra Nova',3]]],
 ]);
 const caes=[];
 for(const [bairro,listagem] of bairros)for(const [local,raca] of listagem){
  const ponto=referencias.find(ref=>ref[2]===local&&ref[4]===bairro);
  if(!ponto)continue;
  const [x,z]=ponto,i=Math.floor(x/rede.size),j=Math.floor(z/rede.size),segmentos=[];
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)for(const id of rede.nos(i+di,j+dj)){
   const a=rede.coord(id);
   for(const vizinho of rede.vizinhos(id,true)){
    if(vizinho<=id)continue;
    const b=rede.coord(vizinho),dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
    if(d<15)continue;
    const t=Math.max(.22,Math.min(.78,((x-a[0])*dx+(z-a[1])*dz)/(d*d)));
    const px=a[0]+t*dx,pz=a[1]+t*dz,dist=Math.hypot(x-px,z-pz);
    if(dist<220)segmentos.push({x:px,z:pz,dx:dx/d,dz:dz/d,dist,raio:Math.min(7,d*.20)});
   }
  }
  segmentos.sort((a,b)=>a.dist-b.dist);
  caes.push({bairro,local,raca,x,z,fase:caes.length*3.917,segmentos:segmentos.slice(0,22),percurso:null});
 }
 function escolherPercurso(cao){
  for(const s of cao.segmentos)for(const lado of [-5,5,-7,7,-3.3,3.3]){
   const x=s.x+s.dz*lado,z=s.z-s.dx*lado;
   if([-1,-.5,0,.5,1].every(f=>livre(x+s.dx*f*s.raio,z+s.dz*f*s.raio)))
    return {...s,x,z};
  }
  return null;
 }
 function desenhar(c,t){
  let algum=false;
  for(const cao of caes){
   if(Math.hypot(c.x-cao.x,c.z-cao.z)>310)continue;
   if(!cao.percurso){
    if(cao.rever>t)continue;
    cao.percurso=escolherPercurso(cao);
    cao.rever=t+2400;
   }
   const s=cao.percurso;
   if(!s||Math.hypot(c.x-s.x,c.z-s.z)>170)continue;
   const tempo=t*.001+cao.fase;
   const ciclo=tempo*.112,passo=Math.sin(ciclo),vel=Math.cos(ciclo);
   const p={x:s.x+s.dx*passo*s.raio,z:s.z+s.dz*passo*s.raio,
    angle:Math.atan2(s.dx,s.dz)+Math.PI*.5*(1-Math.tanh(vel*8))};
   if(!livre(p.x,p.z))continue;
   algum=true;
   modelos.cao(p,cao.raca,passo*s.raio*11,Math.min(1,Math.abs(vel)*1.3),tempo);
  }
  if(algum)modelos.flush();
 }
 return {desenhar}
}
