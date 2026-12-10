
function criarPatrulhas({gps,livre,linha,rota,margemMutamba,comunicar=()=>{},somDisparo=()=>{},atingir=()=>{}}){
 const malha=rota.map(([x,z])=>({x,z}));
 const bases=[
  {a:malha[0],path:malha.concat(malha.slice(1,-1).reverse()),quantidade:2},
  {a:margemMutamba,b:{x:330,z:790},quantidade:2},
  {a:{x:3820,z:3450},b:{x:4750,z:3050},quantidade:1},
  {a:{x:15420,z:10892},b:{x:14516,z:13491},quantidade:1}
 ];
 const carros=[],unidades=[];
 let tempo=0,procurado=false,reporAte=0,proteccaoAte=0,acertos=0;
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
  const disponivel=v=>unidades.every(u=>dist(u.viatura,v)>28);
  const opcoes=carros.filter(v=>dist(v,p)<170&&dist(v,p)>23&&disponivel(v)).sort((a,b)=>dist(a,p)-dist(b,p));
  for(const perto of opcoes){
   const caminho=itinerario(perto,p);
   if(caminho.length<2)continue;
   carros.splice(carros.indexOf(perto),1);
   return {viatura:{...perto,path:caminho,i:0},patrulha:perto}
  }
  const origens=[[85,0],[-85,0],[0,85],[0,-85],[60,60],[-60,-60]];
  if(unidades.length)origens.reverse();
  for(const [x,z] of origens){
   const origem=porNo(p.x+x,p.z+z);
   if(!origem||dist(p,origem)<33||!disponivel(origem))continue;
   const caminho=itinerario(origem,p);
   if(caminho.length>1)return {viatura:carro(caminho)};
  }
  return null
 }
 function irAPe(agente,p,dt){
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
 function libertarUnidade(unidade){
  if(unidade.patrulha)carros.push(unidade.patrulha);
  unidades.splice(unidades.indexOf(unidade),1)
 }
 function repor(){
  for(const unidade of unidades.slice())libertarUnidade(unidade);
  reporAte=0;procurado=false;acertos=0;proteccaoAte=0
 }
 function disparar(unidade,p){
  const {agente}=unidade,d=dist(agente,p);
  if(tempo<agente.proximoDisparo||d<3||d>26||!linha(agente,p))return false;
  agente.angle=Math.atan2(p.x-agente.x,p.z-agente.z);
  agente.proximoDisparo=tempo+1.15+unidade.ordem*.28;
  agente.miraAte=tempo+.42;
  const acertou=tempo>=proteccaoAte&&(p.armado||((unidade.tiros??0)%2===1&&d<19));
  unidade.tiros=(unidade.tiros??0)+1;
  agente.disparo={x:p.x+(acertou?0:1.9*Math.cos(agente.angle)),z:p.z-(acertou?0:1.9*Math.sin(agente.angle)),
   y:p.carro?1.05:1.14,ate:tempo+.13};
  somDisparo(agente,p,acertou);
  if(!acertou)return false;
  proteccaoAte=tempo+.95;
  atingir(++acertos);
  return acertos>=3
 }
 function capturar(deter){
  comunicar('detencao');
  deter();
 }
 function unidadePasso(unidade,p,dt,deter){
  const {viatura}=unidade;
  let {agente}=unidade;
  if(agente){
   if((p.carro&&dist(agente,p)>25)||dist(agente,p)>58){unidade.agente=null;unidade.rever=0}
   else{
    const podeDisparar=tempo-unidade.desde>5&&(p.carro||p.armado||tempo-agente.desde>2);
    if(podeDisparar&&disparar(unidade,p)){capturar(deter);return true}
    if(tempo>=agente.miraAte&&irAPe(agente,p,dt)){capturar(deter);return true}
    return false
   }
  }
  const d=dist(viatura,p);
  if(tempo>=unidade.rever){
   unidade.rever=tempo+2.3+unidade.ordem*.15;
   if(!unidade.rastreado||dist(unidade.rastreado,p)>9||viatura.i>=viatura.path.length){
    const caminho=itinerario(viatura,p);
    if(caminho.length>1){viatura.path=caminho;viatura.i=0}
    unidade.rastreado={...p};
   }
  }
  if(p.carro&&d<=5.2&&linha(viatura,p)&&tocaCarros(viatura,p.carro)){capturar(deter);return true}
  if(!p.carro&&(d<12||viatura.i>=viatura.path.length&&d<26)||
     p.carro&&unidade.ordem===1&&d<15&&tempo-unidade.desde>5){
   const a=viatura.angle,s=Math.sin(a),c=Math.cos(a);
   const saidas=[{x:viatura.x+1.1*c,z:viatura.z-1.1*s},{x:viatura.x-1.1*c,z:viatura.z+1.1*s}];
   const q=saidas.find(o=>livre(o.x,o.z))??viatura;
   agente={x:q.x,z:q.z,angle:a,passo:0,desde:tempo,proximoDisparo:tempo+1.8,miraAte:0};
   unidade.agente=agente;
   if(unidades.every(u=>u===unidade||!u.agente))comunicar('pe',viatura);
   return false
  }
  const bloqueado=unidades.some(u=>u!==unidade&&dist(u.viatura,viatura)<6&&dist(u.viatura,p)<d);
  if(!bloqueado)avancar(viatura,dt,d<22?9.5:15,false);
  return false
 }
 function passo(dt,p,busca,deter){
  if(!p||dt<=0)return;
  tempo+=dt;iniciar(p);
  for(const v of carros)if(dist(v,p)<1050)avancar(v,dt,7,true);
  if(!busca){if(procurado)repor();return}
  if(!procurado){procurado=true;reporAte=tempo+1.1;comunicar('central',p)}
  for(const unidade of unidades.slice()){
   if(dist(unidade.viatura,p)>350&&(!unidade.agente||dist(unidade.agente,p)>65))libertarUnidade(unidade);
  }
  if(p.altitude>2.7)return;
  if(unidades.length<2&&tempo>=reporAte){
   const nova=chamar(p);
   if(nova){
    const ordem=unidades.some(u=>u.ordem===0)?1:0;
    unidades.push({...nova,ordem,desde:tempo,rever:tempo+2.1});
    if(ordem===1)comunicar('apoio',nova.viatura);
   }
   reporAte=tempo+2.7;
  }
  for(const unidade of unidades)if(unidadePasso(unidade,p,dt,deter))return;
 }
 const viaturas=()=>[...carros,...unidades.map(u=>u.viatura)];
 const agentes=()=>unidades.flatMap(u=>u.agente?[u.agente]:[]);
 function viu(p){
  return viaturas().some(v=>dist(v,p)<54&&linha(v,p))||agentes().some(a=>dist(a,p)<44&&linha(a,p));
 }
 function desenhar(c,modelos,t){
  for(const v of carros)if(dist(c,v)<285)modelos.servico(v,'policia');
  for(const {viatura} of unidades){
   if(dist(c,viatura)>=360)continue;
   modelos.servico(viatura,'policia');
   modelos.luzesPolicia(viatura,Math.floor(t/210)%2);
  }
  for(const agente of agentes()){
   if(dist(c,agente)>=145)continue;
   const mirando=agente.miraAte>tempo;
   modelos.person(agente,agente.passo,[.06,.12,.23],false,-1,undefined,mirando);
   if(mirando)modelos.armaPolicia(agente,agente.disparo?.ate>tempo?agente.disparo:null);
  }
  modelos.flush()
 }
 return {passo,viu,desenhar,repor,
  viaturas(c){return viaturas().filter(v=>dist(v,c)<55)},
  pontos(c){return [...viaturas(),...agentes()].filter(v=>dist(v,c)<360)},
  perseguicao(){return unidades.map(u=>u.viatura)}
 };
}
