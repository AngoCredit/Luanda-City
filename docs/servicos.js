function criarServicos({bases,locais,gps,posicao,transportar,emCarro,identidade,modelos}){
 const tipos={
  policia:['Polícia','Patrulha atendida'],bombeiros:['Bombeiros','Assistência prestada'],
  agua:['Cisterna de água','Água entregue'],comida:['Takeaway','Refeição entregue'],
  yango:['Yango','Viagem concluída'],heetch:['Heetch','Viagem concluída']
 };
 const painel=document.querySelector('#telefone [data-lista]'),tipo=painel.querySelector('[data-tipo]'),
 destino=painel.querySelector('[data-destino]'),enviar=painel.querySelector('[data-solicitar]'),
 agir=painel.querySelector('[data-atender]'),cancelar=painel.querySelector('[data-cancelar]'),
 estado=painel.querySelector('output'),bolsa=painel.querySelector('[data-bolsa]');
 const aviso=document.createElement('button');aviso.id='pedido-ativo';aviso.hidden=true;document.body.append(aviso);
 aviso.onclick=()=>{document.querySelector('#abrir-telefone').click();document.querySelector('#telefone [data-servicos]').click()};
 for(const [id,[nome]] of Object.entries(tipos))tipo.add(new Option(nome,id));
 locais.forEach((v,i)=>destino.add(new Option(v.name,i)));
 const viagem=id=>id==='yango'||id==='heetch',dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 let pedido=null,mensagem='',tempoUI=0;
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
  tipo.disabled=destino.disabled=!!pedido;destino.parentElement.hidden=!viagem(tipo.value);
  enviar.hidden=!!pedido;cancelar.hidden=!pedido;agir.hidden=!pedido||pedido.fase!=='espera';
  aviso.hidden=!pedido;
  if(!pedido){estado.textContent=mensagem;return}
  const p=pedido,metros=Math.round(dist(p.pos,posicao()));
  const situacao=p.fase==='espera'?'À espera de ti · '+metros+' m':p.fase==='viagem'?'A caminho de '+p.dest.name:'A caminho · '+metros+' m em linha reta';
  estado.textContent=tipos[p.tipo][0]+' · '+p.base.nome+' · '+situacao;
  aviso.textContent=tipos[p.tipo][0]+' · '+situacao;
  agir.textContent=viagem(p.tipo)?'Entrar no carro':'Receber atendimento';
  agir.disabled=metros>55||emCarro()
 }
 function iniciar(){
  if(pedido)return;
  const id=tipo.value,origem=posicao(),d=locais[+destino.value];
  if(viagem(id)&&emCarro()){mensagem='Sai do veículo para pedir uma viagem.';atualizar();return}
  const lista=bases.filter(b=>b.tipo===(viagem(id)?'mobilidade':id)).sort((a,b)=>dist(a,origem)-dist(b,origem));
  for(const base of lista.slice(0,8)){
   const rota=gps.percurso(base,origem);if(!rota.length)continue;
   const fim=rota.at(-1),encontro={x:fim[0],z:fim[1]};
   if(dist(origem,encontro)>180){mensagem='Aproxima-te de uma rua acessível para pedir atendimento.';atualizar();return}
   const segunda=viagem(id)?gps.percurso(encontro,d):[];
   if(viagem(id)&&segunda.length<2){mensagem='Escolhe outro destino com ligação rodoviária.';atualizar();return}
   pedido={tipo:id,base,dest:d,segunda,rota,i:1,pos:{x:rota[0][0],z:rota[0][1],angle:0},fase:'chegada',dono:identidade(),encontro};
   gps.marcarServico(pedido.pos,encontro);atualizar();return
  }
  mensagem='Nenhuma base com ligação rodoviária a este ponto.';atualizar()
 }
 enviar.onclick=iniciar;tipo.onchange=()=>{mensagem='';atualizar()};
 agir.onclick=()=>{
  if(!pedido||pedido.fase!=='espera'||dist(pedido.pos,posicao())>55||emCarro())return;
  if(!viagem(pedido.tipo)){concluir();return}
  bloquearConducao(true);pedido.fase='viagem';pedido.rota=pedido.segunda;pedido.i=1;
  gps.marcarServico(pedido.pos,pedido.dest);document.querySelector('#telefone').close();atualizar()
 };
 cancelar.onclick=()=>{bloquearConducao(false);pedido=null;mensagem='Pedido cancelado.';gps.marcarServico(null);atualizar()};
 painel.closest('dialog').querySelector('[data-servicos]').addEventListener('click',atualizar);
 function passo(dt){
  if(!pedido)return;
  if(pedido.dono!==identidade()){cancelar.onclick();return}
  const p=pedido;
  if(p.fase!=='espera'){
   let restantes=dt*(viagem(p.tipo)?14:12);
   while(restantes>0&&p.i<p.rota.length){
    const [x,z]=p.rota[p.i],dx=x-p.pos.x,dz=z-p.pos.z,len=Math.hypot(dx,dz);
    if(len>.01)p.pos.angle=Math.atan2(dx,dz);
    if(len<=restantes){p.pos.x=x;p.pos.z=z;p.i++;restantes-=len}
    else{p.pos.x+=dx*restantes/len;p.pos.z+=dz*restantes/len;restantes=0}
   }
   if(p.fase==='viagem')transportar(p.pos,p.i===p.rota.length);
   if(p.i===p.rota.length){
    if(p.fase==='viagem'){concluir();return}
    p.fase='espera';atualizar()
   }
  }
  tempoUI-=dt;if(tempoUI<=0){tempoUI=.4;gps.marcarServico(p.pos,p.fase==='viagem'?p.dest:p.encontro);atualizar()}
 }
 function desenhar(){
  if(!pedido||dist(pedido.pos,posicao())>800)return;
  const p=pedido;
  if(viagem(p.tipo))modelos.taxi(p.pos);
  else modelos.servico(p.pos,p.tipo);
  modelos.escape({...p.pos,tipo:p.tipo});modelos.flush()
 }
 atualizar();return {passo,desenhar,get veiculo(){return pedido?{...pedido.pos,tipo:pedido.tipo}:null},get passageiro(){return pedido?.fase==='viagem'}}
}
