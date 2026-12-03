
function criarPatrulhas({gps,livre,linha,rota,margemMutamba}){
 const malha=rota.map(([x,z])=>({x,z}));
 const bases=[
  {a:malha[0],path:malha.concat(malha.slice(1,-1).reverse()),quantidade:2},
  {a:margemMutamba,b:{x:330,z:790},quantidade:2},
  {a:{x:3820,z:3450},b:{x:4750,z:3050},quantidade:1},
  {a:{x:15420,z:10892},b:{x:14516,z:13491},quantidade:1}
 ];
 const carros=[];
 let reforco=null,agente=null,tempo=0,procurado=false,rever=0,reporAte=0,rastreado=null;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function porNo(x,z){return gps.pontoRodoviario(x,z)}
 function itinerario(a,b){return gps.percurso(a,b).map(([x,z])=>({x,z}))}
 function carro(path,indice=0){
  const p=path[indice],q=path[indice+1]??path[0];
  return {x:p.x,z:p.z,angle:Math.atan2(q.x-p.x,q.z-p.z),tipo:'policia',path,i:indice+1};
 }
 function iniciar(p){
  for(const zona of bases){
   if(zona.pronta||dist(zona.a,p)>1100)continue;
   zona.pronta=true;
   let path=zona.path;
   if(!path){
    const ida=itinerario(zona.a,zona.b),volta=itinerario(zona.b,zona.a);
    if(ida.length<2||volta.length<2)continue;
    path=ida.concat(volta.slice(1,-1));
   }
   for(let i=0;i<zona.quantidade;i++)carros.push(carro(path,Math.floor((i+.12)*path.length/zona.quantidade)));
  }
 }
 function avancar(p,dt,velocidade,ciclico){
  const anterior={...p};
  let metros=dt*velocidade;
  while(metros>0&&p.i<p.path.length){
   const q=p.path[p.i],dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
   if(d>.001){
    const angulo=Math.atan2(dx,dz),giro=anguloCircular(angulo-p.angle);
    p.angle+=giro*Math.min(1,dt*8);
   }
   if(d<=metros){p.x=q.x;p.z=q.z;metros-=d;p.i++}
   else{p.x+=dx*metros/d;p.z+=dz*metros/d;metros=0}
  }
  if(ciclico&&p.i===p.path.length)p.i=0;
  if(dt>0)pneusDoTrajeto(p,anterior,p,dt)
 }
 function chamar(p){
  const perto=carros.filter(v=>dist(v,p)<135).sort((a,b)=>dist(a,p)-dist(b,p))[0];
  if(perto){
   const caminho=itinerario(perto,p);
   if(caminho.length>1){
    carros.splice(carros.indexOf(perto),1);
    reforco={...perto,path:caminho,i:0,patrulha:perto};return
   }
  }
  for(const [x,z] of [[85,0],[-85,0],[0,85],[0,-85],[60,60],[-60,-60]]){
   const origem=porNo(p.x+x,p.z+z);
   if(!origem||dist(p,origem)<33)continue;
   const caminho=itinerario(origem,p);
   if(caminho.length>1){reforco=carro(caminho);return}
  }
 }
 function irAPe(p,dt){
  if(dist(agente,p)<1.28&&linha(agente,p))return true;
  const dx=p.x-agente.x,dz=p.z-agente.z,alvo=Math.atan2(dx,dz);
  for(const desvio of [0,.5,-.5,1.05,-1.05,1.57,-1.57]){
   const angulo=alvo+desvio,passo=Math.min(3.8*dt,.25);
   const x=agente.x+Math.sin(angulo)*passo,z=agente.z+Math.cos(angulo)*passo;
   if(!livre(x,z))continue;
   agente.x=x;agente.z=z;agente.angle=angulo;agente.passo+=passo*7;break
  }
  return false
 }
 function repor(){
  if(reforco?.patrulha)carros.push(reforco.patrulha);
  reforco=agente=rastreado=null;reporAte=0;rever=0;procurado=false
 }
 function passo(dt,p,busca,deter){
  if(!p||dt<=0)return;
  tempo+=dt;iniciar(p);
  for(const v of carros)if(dist(v,p)<1050)avancar(v,dt,7,true);
  if(!busca){if(procurado)repor();return}
  if(!procurado){procurado=true;reporAte=tempo+1.6}
  if(reforco&&dist(reforco,p)>350&&(!agente||dist(agente,p)>65)){repor();procurado=true;reporAte=tempo+1.6}
  if(!reforco&&!agente&&tempo>=reporAte){chamar(p);reporAte=tempo+2.7}
  if(agente){
   if(dist(agente,p)>48||tempo-agente.desde>12&&dist(agente,p)>15){
    agente=null;rever=0;
   }else if(irAPe(p,dt)){deter();return}
  }
  if(!reforco||agente)return;
  if(tempo>=rever){
   rever=tempo+2.3;
   if(!rastreado||dist(rastreado,p)>9||reforco.i>=reforco.path.length){
    const caminho=itinerario(reforco,p);
    if(caminho.length>1){reforco.path=caminho;reforco.i=0}
    rastreado={...p};
   }
  }
  const d=dist(reforco,p);
  if(p.carro&&d<=5.2&&linha(reforco,p)&&tocaCarros(reforco,p.carro)){deter();return}
  if((d<12||reforco.i>=reforco.path.length&&d<26)&&!p.carro){
   const a=reforco.angle,s=Math.sin(a),c=Math.cos(a);
   const saidas=[{x:reforco.x+1.1*c,z:reforco.z-1.1*s},{x:reforco.x-1.1*c,z:reforco.z+1.1*s}];
   const q=saidas.find(o=>livre(o.x,o.z))??reforco;
   agente={x:q.x,z:q.z,angle:a,passo:0,desde:tempo};return
  }
  avancar(reforco,dt,d<22?9.5:15,false)
 }
 function viu(p){
  return carros.some(v=>dist(v,p)<54&&linha(v,p))||(reforco&&dist(reforco,p)<54&&linha(reforco,p))||
   (agente&&dist(agente,p)<44&&linha(agente,p));
 }
 function desenhar(c,modelos,t){
  for(const v of carros)if(dist(c,v)<285)modelos.servico(v,'policia');
  if(reforco&&dist(c,reforco)<360){
   modelos.servico(reforco,'policia');
   modelos.luzesPolicia(reforco,Math.floor(t/210)%2);
  }
  if(agente&&dist(c,agente)<145)modelos.person(agente,agente.passo,[.06,.12,.23]);
  modelos.flush()
 }
 return {passo,viu,desenhar,repor,
  viaturas(c){return [...carros,...(reforco?[reforco]:[])].filter(v=>dist(v,c)<55)},
  pontos(c){return [...carros.filter(v=>dist(v,c)<260),...(reforco?[reforco]:[]),...(agente?[agente]:[])]}
 };
}
