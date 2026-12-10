function paragensCandongueiro(bases,gps){
 const redeParagens=new Map([
  ['node/14416227717','Mutamba'],
  ['node/14416227716','Maianga'],
  ['node/2323308723','IMEL'],
  ['node/2323260445','Jumbo'],
  ['node/14421431102','Catetão'],
  ['node/14421334979','Cassequel'],
  ['node/1489657257','Triângulo'],
  ['node/14416165382','Rocha Pinto']
 ]);
 return bases.filter(b=>redeParagens.has(b.osm)).map(base=>{
  const ponto=gps.pontoRodoviario(base.x,base.z);
  return ponto&&{...ponto,osm:base.osm,name:redeParagens.get(base.osm),local:{x:base.x,z:base.z}};
 }).filter(Boolean);
}

function criarServicos({bases,paragens,locais,gps,posicao,transportar,emCarro,identidade,modelos,marcarParagem,bloqueios=()=>[]}){
 const tipos={
  policia:['Polícia','Patrulha atendida'],bombeiros:['Bombeiros','Assistência prestada'],
  agua:['Cisterna de água','Água entregue'],comida:['Takeaway','Refeição entregue'],
  yango:['Yango','Viagem concluída'],heetch:['Heetch','Viagem concluída'],
  candongueiro:['Candongueiro','Viagem de candongueiro concluída']
 };
 const painel=document.querySelector('#telefone [data-lista]'),tipo=painel.querySelector('[data-tipo]'),
 origem=painel.querySelector('[data-origem]'),destino=painel.querySelector('[data-destino]'),enviar=painel.querySelector('[data-solicitar]'),
 agir=painel.querySelector('[data-atender]'),cancelar=painel.querySelector('[data-cancelar]'),
 estado=painel.querySelector('output'),bolsa=painel.querySelector('[data-bolsa]');
 const aviso=document.createElement('button');aviso.id='pedido-ativo';aviso.hidden=true;document.body.append(aviso);
 aviso.onclick=()=>{document.querySelector('#abrir-telefone').click();document.querySelector('#telefone [data-servicos]').click()};
 for(const [id,[nome]] of Object.entries(tipos))tipo.add(new Option(nome,id));
 const viagem=id=>['yango','heetch','candongueiro'].includes(id);
 const tipoViatura=id=>id==='candongueiro'?'taxi':viagem(id)?'sedan':id;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 let pedido=null,mensagem='',tempoUI=0;
 for(const p of paragens)origem.add(new Option(p.name,p.osm));
 function configurarDestinos(sugerir=false){
  const urbano=tipo.value==='candongueiro',anterior=destino.value;
  if(urbano&&sugerir){
   const aqui=posicao();
   const perto=paragens.reduce((a,b)=>!a||dist(b,aqui)<dist(a,aqui)?b:a,null);
   if(perto)origem.value=perto.osm;
  }
  destino.replaceChildren();
  if(urbano){
   for(const p of paragens)if(p.osm!==origem.value)destino.add(new Option(p.name,p.osm));
  }else{
   locais.forEach((v,i)=>destino.add(new Option(v.name,i)));
  }
  if([...destino.options].some(o=>o.value===anterior))destino.value=anterior;
 }
 function lerBolsa(){try{return JSON.parse(localStorage.getItem('lc.servicos.'+identidade()))||{}}catch{return {}}}
 function bloquearConducao(valor){
  for(const painel of document.querySelectorAll('#rua,aside,#vida-panel,#entrega-hud'))painel.inert=valor
 }
 function concluir(){
  bloquearConducao(false);
  const reg=lerBolsa();reg[pedido.tipo]=(reg[pedido.tipo]||0)+1;
  localStorage.setItem('lc.servicos.'+identidade(),JSON.stringify(reg));
  mensagem=tipos[pedido.tipo][1];pedido=null;gps.marcarServico(null);atualizar()
 }
 function atualizar(){
  const reg=lerBolsa();bolsa.textContent='Água recebida: '+(reg.agua||0)+' entregas · Refeições recebidas: '+(reg.comida||0);
  const urbano=tipo.value==='candongueiro',embarcado=pedido?.fase==='viagem';
  tipo.disabled=origem.disabled=destino.disabled=!!pedido;
  origem.parentElement.hidden=!urbano;destino.parentElement.hidden=!viagem(tipo.value);
  const partida=urbano?paragens.find(p=>p.osm===origem.value):null;
  enviar.hidden=!!pedido;
  enviar.textContent=partida?(dist(posicao(),partida)>48?'Marcar paragem no mapa':'Preparar embarque'):'Solicitar serviço';
  enviar.disabled=urbano&&(!origem.value||!destino.value);
  cancelar.hidden=!pedido;cancelar.textContent=embarcado?'Desembarcar aqui':'Cancelar pedido';
  agir.hidden=!pedido||pedido.fase!=='espera';
  aviso.hidden=!pedido;
  if(!pedido){estado.textContent=mensagem;return}
  const p=pedido,metros=Math.round(dist(p.pos,posicao()));
  const proxima=p.rota[p.i];
  const falta=p.distancias&&proxima
   ?Math.round(dist(p.pos,{x:proxima[0],z:proxima[1]})+p.distancias[p.i]):null;
  const restante=falta===null?'':' · '+(falta>=1000?(falta/1000).toFixed(1)+' km':falta+' m');
  const situacao=p.fase==='espera'?'À espera de ti · '+metros+' m':p.fase==='viagem'?'A caminho de '+p.dest.name+restante:'A caminho · '+metros+' m em linha reta';
  estado.textContent=tipos[p.tipo][0]+' · '+p.base.nome+' · '+situacao;
  aviso.textContent=tipos[p.tipo][0]+' · '+situacao;
  agir.textContent=p.tipo==='candongueiro'?'Embarcar':viagem(p.tipo)?'Entrar no carro':'Receber atendimento';
  agir.disabled=metros>55||emCarro()
 }
 function prepararCandongueiro(){
  const partida=paragens.find(p=>p.osm===origem.value),chegada=paragens.find(p=>p.osm===destino.value);
  if(!partida||!chegada)return;
  if(dist(posicao(),partida)>48){
   marcarParagem(partida);
   return;
  }
  const rota=gps.percurso(partida,chegada);
  if(rota.length<2){mensagem='Escolhe outra paragem com ligação rodoviária.';atualizar();return}
  const distancias=new Array(rota.length).fill(0);
  for(let i=rota.length-2;i>=0;i--){
   const [x,z]=rota[i],[a,b]=rota[i+1];
   distancias[i]=distancias[i+1]+Math.hypot(a-x,b-z);
  }
  const [x,z]=rota[0],[px,pz]=rota[1],[fx,fz]=rota.at(-1);
  pedido={tipo:'candongueiro',base:{nome:partida.name},dest:{...chegada,x:fx,z:fz},
   segunda:rota,rota,i:1,pos:{x,z,angle:Math.atan2(px-x,pz-z)},fase:'espera',
   dono:identidade(),encontro:partida,distancias};
  gps.limparMarcacao(partida);gps.marcarServico(pedido.pos,partida);atualizar();
 }
 function mostrarPercurso(p){
  const aBordo=p.fase==='viagem';
  const trajeto=aBordo&&p.tipo==='candongueiro'?{rota:p.rota,indice:p.i}:null;
  gps.marcarServico(p.pos,aBordo?p.dest:p.encontro,trajeto);
 }
 function iniciar(){
  if(pedido)return;
  const id=tipo.value,aqui=posicao(),d=locais[+destino.value];
  if(viagem(id)&&emCarro()){mensagem='Sai do veículo para pedir uma viagem.';atualizar();return}
  if(id==='candongueiro'){prepararCandongueiro();return}
  const lista=bases.filter(b=>b.tipo===(viagem(id)?'mobilidade':id)).sort((a,b)=>dist(a,aqui)-dist(b,aqui));
  for(const base of lista.slice(0,8)){
   const rota=gps.percurso(base,aqui);if(!rota.length)continue;
   const fim=rota.at(-1),encontro={x:fim[0],z:fim[1]};
   if(dist(aqui,encontro)>180){mensagem='Aproxima-te de uma rua acessível para pedir atendimento.';atualizar();return}
   const segunda=viagem(id)?gps.percurso(encontro,d):[];
   if(viagem(id)&&segunda.length<2){mensagem='Escolhe outro destino com ligação rodoviária.';atualizar();return}
   pedido={tipo:id,base,dest:d,segunda,rota,i:1,pos:{x:rota[0][0],z:rota[0][1],angle:0},fase:'chegada',dono:identidade(),encontro};
   gps.marcarServico(pedido.pos,encontro);atualizar();return
  }
  mensagem='Nenhuma base com ligação rodoviária a este ponto.';atualizar()
 }
 enviar.onclick=iniciar;
 tipo.onchange=()=>{mensagem='';configurarDestinos(true);atualizar()};
 origem.onchange=()=>{mensagem='';configurarDestinos();atualizar()};
 agir.onclick=()=>{
  if(!pedido||pedido.fase!=='espera'||dist(pedido.pos,posicao())>55||emCarro())return;
  if(!viagem(pedido.tipo)){concluir();return}
  bloquearConducao(true);pedido.fase='viagem';pedido.rota=pedido.segunda;pedido.i=1;
  mostrarPercurso(pedido);document.querySelector('#telefone').close();atualizar()
 };
 function cancelarPedido(naViagem){
  if(naViagem)transportar(pedido.pos,true);
  bloquearConducao(false);pedido=null;
  mensagem=naViagem?'Saíste da viatura.':'Pedido cancelado.';
  gps.marcarServico(null);atualizar();
 }
 cancelar.onclick=()=>cancelarPedido(pedido?.fase==='viagem');
 painel.closest('dialog').querySelector('[data-servicos]').addEventListener('click',atualizar);
 function passo(dt){
  if(!pedido)return;
  if(pedido.dono!==identidade()){cancelarPedido(false);return}
  const p=pedido;
  if(p.fase!=='espera'){
   const antes={...p.pos};
   const obstaculos=bloqueios(p.pos);
   let restantes=dt*(viagem(p.tipo)?14:12);
   while(restantes>0&&p.i<p.rota.length){
    const [x,z]=p.rota[p.i],dx=x-p.pos.x,dz=z-p.pos.z,len=Math.hypot(dx,dz);
    if(len<=.01){p.i++;continue}
    const f=Math.min(1,restantes/len);
    const atual={...p.pos,tipo:tipoViatura(p.tipo)};
    const proximo={...atual,x:p.pos.x+dx*f,z:p.pos.z+dz*f,angle:Math.atan2(dx,dz)};
    if(obstaculos.some(v=>bloqueiaViatura(atual,proximo,v)))break;
    Object.assign(p.pos,proximo);
    if(len<=restantes){p.i++;restantes-=len}
    else restantes=0;
   }
   pneusDoTrajeto(p.pos,antes,p.pos,dt);
   if(p.fase==='viagem')transportar(p.pos,p.i===p.rota.length);
   if(p.i===p.rota.length){
    if(p.fase==='viagem'){concluir();return}
    p.fase='espera';atualizar()
   }
  }else animarPneus(p.pos,0,0,dt);
  tempoUI-=dt;if(tempoUI<=0){tempoUI=.4;mostrarPercurso(p);atualizar()}
 }
 function desenhar(){
  if(!pedido||dist(pedido.pos,posicao())>800)return;
  const p=pedido;
  if(p.tipo==='candongueiro')modelos.taxi(p.pos);
  else if(viagem(p.tipo))modelos.car(p.pos,p.tipo==='yango'?[.64,.52,.33]:[.22,.31,.36]);
  else modelos.servico(p.pos,p.tipo);
  modelos.escape({...p.pos,tipo:tipoViatura(p.tipo)});modelos.flush()
 }
 function veiculo(){return pedido?{...pedido.pos,tipo:tipoViatura(pedido.tipo)}:null}
 configurarDestinos();atualizar();return {passo,desenhar,
  get veiculo(){return veiculo()},
  get disponivel(){return pedido?.fase==='espera'?veiculo():null},
  retirar(){
   if(pedido?.fase!=='espera')return false;
   pedido=null;mensagem='Tomaste a condução da viatura.';gps.marcarServico(null);atualizar();return true
  },
  get passageiro(){return pedido?.fase==='viagem'}
 }
}
