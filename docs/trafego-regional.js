function criarTrafegoRegional(rede,{livre,distanciaAoVermelho,pertoDaMarginal,poseNpc,morto,ocupada,aoMoverViatura,movel=()=>false}){
 const memoria=new Map();
 let ativos=[], setAtual='', proximidade=0, consulta=0, mediaFrame=1/60;
 const {size,coord,nos,vizinhos}=rede;
 const ruido=n=>{const x=Math.sin(n*78.233+4.712)*43758.5453;return x-Math.floor(x)};
 const distancia=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const compr=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
 const paleta=[[.32,.1,.07],[.13,.22,.28],[.35,.32,.24],[.24,.15,.25]];
 function posicao(e,orientacao=e.angulo){
  const [x,z]=coord(e.a),[u,v]=coord(e.b);
  const d=e.t/e.comprimento, c=Math.cos(orientacao),s=Math.sin(orientacao);
  return {x:x+(u-x)*d+c*e.lado+(e.desvioX??0),z:z+(v-z)*d-s*e.lado+(e.desvioZ??0),angle:orientacao,tipo:e.tipo,avariada:e.avariada,rodagem:e.rodagem,esterco:e.esterco,idViatura:e.id,origemRede:"regional:"+e.id,cor:e.cor};
 }
 function criar(i,j,peao,n){
  const lista=nos(i,j), candidatos=[];
  if(!lista.length)return null;
  for(let k=0;k<Math.min(36,lista.length);k++){
   const a=lista[(Math.floor(ruido(n)*lista.length)+k*17)%lista.length];
   const [x,z]=coord(a);
   if(pertoDaMarginal(x,z))continue;
   const viz=vizinhos(a,peao).filter(b=>compr(coord(a),coord(b))>7);
   if(viz.length)candidatos.push([a,viz[Math.floor(ruido(n+k+1)*viz.length)]]);
  }
  if(!candidatos.length)return null;
  const [a,b]=candidatos[Math.floor(ruido(n+2)*candidatos.length)];
  const [x,z]=coord(a),[u,v]=coord(b), comprimento=compr([x,z],[u,v]);
  const avariada=!peao&&ruido(n+9)<.11;
  const entidade={id:n,avariada,a,b,comprimento,t:comprimento*(.16+.68*ruido(n+3)),angulo:Math.atan2(u-x,v-z),
   lado:peao?(ruido(n+4)>.5?4.1:-4.1):avariada?3:1.55,
   tipo:peao?'peao':!avariada&&ruido(n+5)>.56?'taxi':'car',vel:0,passo:ruido(n+6)*6,opacidade:0,voltas:0,
   objetivo:peao?.9+ruido(n+7)*.55:5+ruido(n+7)*4,cor:avariada?[.37,.19,.09]:paleta[Math.floor(ruido(n+8)*paleta.length)]};
  entidade.pos=posicao(entidade);return entidade;
 }
 function zona(i,j){
  const id=i+','+j;
  if(memoria.has(id))return memoria.get(id);
  const base=(i+200)*641+(j+200)*17;
  const carros=Math.min(movel()?13:18,Math.ceil(configuracaoCidade.veiculos*(movel()?1:1.2)));
  const peoes=Math.min(3,Math.ceil(configuracaoCidade.peoes/3));
  const entities=[];
  for(let k=0;k<carros+peoes;k++){
   const p=criar(i,j,k>=carros,base*32+(k>=carros?16+k-carros:k));
   if(p)entities.push(p);
  }
  memoria.set(id,entities);return entities;
 }
 function atualizarAtivos(c){
  const i=Math.floor(c.x/size),j=Math.floor(c.z/size),id=i+','+j;
  if(id===setAtual)return;
  setAtual=id;
  ativos=[];
  for(let x=i-2;x<=i+2;x++)for(let z=j-2;z<=j+2;z++)ativos.push(...zona(x,z));
 }
 function avancar(e,dt,bloqueios,grelha){
  const anterior=e.pos,peao=e.tipo==='peao';
  const sinal=peao?Infinity:distanciaAoVermelho(anterior)-3;
  const frente=bloqueios.some(p=>{
   const x=p.x-anterior.x,z=p.z-anterior.z;
   const lateral=x*Math.cos(anterior.angle)-z*Math.sin(anterior.angle);
   const longitudinal=x*Math.sin(anterior.angle)+z*Math.cos(anterior.angle);
   return Math.abs(lateral)<(peao?.7:2)&&longitudinal>0&&longitudinal<(peao?1.2:7);
  });
  const alvo=frente?0:Math.min(e.objetivo,Math.sqrt(Math.max(0,sinal)*5));
  e.vel+=Math.max(-5*dt,Math.min(2.4*dt,alvo-e.vel));
  const trajeto=Math.max(0,e.vel)*dt;
  const estado={a:e.a,b:e.b,t:e.t,comprimento:e.comprimento,angulo:e.angulo,voltas:e.voltas,desvioX:e.desvioX,desvioZ:e.desvioZ};
  e.t=Math.min(e.comprimento,e.t+trajeto);
  if(e.t>=e.comprimento){
   const [x,z]=coord(e.b);
   const rotas=vizinhos(e.b,peao).filter(id=>id!==e.a&&compr([x,z],coord(id))>1);
   const retorno=vizinhos(e.b,peao).includes(e.a)&&!pertoDaMarginal(x,z);
   const proximo=rotas.length?rotas[Math.floor(ruido(e.id+ ++e.voltas)*rotas.length)]:retorno?e.a:null;
   if(proximo!==null){
    e.a=e.b;e.b=proximo;e.t=0;
    e.comprimento=compr([x,z],coord(proximo));
    const [u,v]=coord(proximo);e.angulo=Math.atan2(u-x,v-z);
   }
  }
  const delta=e.angulo-anterior.angle;
  const orientacao=anterior.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*5);
  if(peao){
   e.desvioX=(e.desvioX??0)*Math.max(0,1-dt*.6);
   e.desvioZ=(e.desvioZ??0)*Math.max(0,1-dt*.6);
  }
  const novo=posicao(e,orientacao);
  if(!peao&&grelha.perto(novo).some(p=>bloqueiaViatura(anterior,novo,p))){
   Object.assign(e,estado);e.vel=0;return
  }
  if(!peao||peaoLivre(anterior,novo,grelha.perto(novo),livre)){
   if(peao)e.passo+=distancia(anterior,novo)*5.2;
   else{
    pneusDoTrajeto(e,anterior,novo,dt);
    novo.rodagem=e.rodagem;novo.esterco=e.esterco;
    if(e.opacidade>.55)aoMoverViatura?.(anterior,novo,distancia(anterior,novo)/dt);
   }
   e.pos=novo;
  }else{
   // Um passeio encostado a um edifício usa o outro lado da mesma rua.
   const lado=e.lado;e.lado=-lado;
   const alternativo=posicao(e,orientacao);
   if(distancia(alternativo,anterior)<1&&peaoLivre(anterior,alternativo,grelha.perto(alternativo),livre))e.pos=alternativo;
   else{e.lado=lado;Object.assign(e,estado);e.vel=0;}
  }
 }
 function passo(dt,c,obstaculos=[]){
  atualizarAtivos(c);
  mediaFrame+=(dt-mediaFrame)*Math.min(1,dt*1.5);
  const alcance=movel()||mediaFrame>1/28?550:720;
  proximidade=0;
  consulta-=dt;
  const mover=consulta<=0, parte=mover?Math.max(.06,.06-consulta):0;
  if(mover)consulta=.06;
  const perto=ativos.filter(e=>!e.retirado&&!ocupada(e.pos.origemRede)&&distancia(e.pos,c)<alcance+200);
  const grelha=grelhaViaturas();
  const admitidos=new Set();
  for(const p of obstaculos)grelha.inserir(p);
  for(const e of perto.filter(e=>e.tipo!=='peao').sort((a,b)=>b.opacidade-a.opacidade)){
   if(grelha.perto(e.pos).some(p=>tocaCarros(e.pos,p)))continue;
   if(e.opacidade<.02&&!livre(e.pos.x,e.pos.z))continue;
   grelha.inserir(e.pos);admitidos.add(e);
  }
  for(const e of perto.filter(e=>e.tipo==='peao')){
   if(morto('regiao:'+e.id)){admitidos.add(e);continue}
   const livrePeao=separarPeao(e.pos,grelha.perto(e.pos),livre);
   if(!livrePeao)continue;
   e.desvioX=(e.desvioX??0)+livrePeao.x-e.pos.x;
   e.desvioZ=(e.desvioZ??0)+livrePeao.z-e.pos.z;
   e.pos=livrePeao;grelha.inserir(e.pos);admitidos.add(e);
  }
  for(const e of perto){
   const d=distancia(e.pos,c),peao=e.tipo==='peao';
   if(!admitidos.has(e)){e.opacidade=0;continue}
   if(mover&&!e.avariada&&!(peao&&morto('regiao:'+e.id))){
    grelha.retirar(e.pos);
    avancar(e,parte,grelha.perto(e.pos),grelha);
    grelha.inserir(e.pos);
   }
   const alvo=pertoDaMarginal(e.pos.x,e.pos.z)?0:Math.max(0,Math.min(1,(alcance-d)/180));
   e.opacidade+=(alvo-e.opacidade)*Math.min(1,dt*2);
   if(e.tipo!=='peao'&&e.opacidade>.3)proximidade+=Math.max(0,1-d/75);
  }
 }
 function desenhar(c,modelos,taxi,opacidade,cidadao){
  for(const e of ativos){
   if(e.retirado||ocupada(e.pos.origemRede)||e.opacidade<.02||distancia(c,e.pos)>925)continue;
   opacidade(e.opacidade);
   if(e.tipo==='peao'){
    const p=poseNpc('regiao:'+e.id,e.pos);
    if(cidadao(p,e.passo,e.id,e.vel>.12&&!p.caida))modelos.shadow(p,.30,.23);
    else modelos.person(p,p.caida?0:e.passo,e.cor)
   }
   else if(e.tipo==='taxi'&&taxi)taxi(e.pos);
   else if(e.tipo==='taxi')modelos.taxi(e.pos);
   else {modelos.car(e.pos,e.cor);if(e.avariada)modelos.avaria(e.pos);}
   modelos.flush();
  }
  opacidade(1);
 }
 return {passo,desenhar,peoes(c,alcance=70){
  return ativos.filter(e=>e.tipo==='peao'&&e.opacidade>.04&&distancia(e.pos,c)<alcance)
   .map(e=>({...e.pos,id:'regiao:'+e.id}))
 },retirar(id){
  const e=ativos.find(v=>v.id===id&&!v.retirado&&v.tipo!=='peao');
  if(!e||e.avariada)return false;
  e.retirado=true;return true
 },destruir(id){
  const e=ativos.find(v=>v.id===id&&!v.retirado&&v.tipo!=='peao'&&!ocupada(v.pos.origemRede));
  if(!e)return false;
  e.retirado=true;return true
 },get proximidade(){return Math.min(1,proximidade)},viaturas(c,alcance=55){
  return ativos.filter(e=>!e.retirado&&!ocupada(e.pos.origemRede)&&e.tipo!=='peao'&&e.opacidade>.04&&distancia(e.pos,c)<alcance).map(e=>e.pos)
 }};
}
