const relogioAgenda=new Intl.DateTimeFormat('sv-SE',{
 timeZone:'Africa/Luanda',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});

function tempoLuanda(segundos){
 const partes=Object.fromEntries(relogioAgenda.formatToParts(new Date(segundos*1000)).map(p=>[p.type,p.value]));
 return {dia:partes.year+'-'+partes.month+'-'+partes.day,hora:Number(partes.hour),minuto:partes.hour+':'+partes.minute};
}

function criarAppAgenda({catalogo,marcar,abrirAplicacao,agora}){
 const programa=[
  {titulo:'Passeio pela Baixa',hora:9,osm:'way/408043157',app:'roteiros',botao:'Ver roteiros'},
  {titulo:'Recados na cidade',hora:12,osm:'node/1112900913',app:'biscates',botao:'Ver biscates'},
  {titulo:'Treino ao fim da tarde',hora:17,osm:'way/36963342',app:'penaltis',botao:'Ver campos'}
 ];
 return function abrir(secao,sinal){
  secao.innerHTML='<h3>Agenda da cidade</h3><p data-relogio-agenda></p>';
  const relogio=secao.querySelector('[data-relogio-agenda]');
  const artigos=[];
  function botao(pai,nome,clique){
   const b=document.createElement('button');b.type='button';b.textContent=nome;b.onclick=clique;pai.append(b);
  }
  for(const item of programa){
   const ponto=catalogo.get(item.osm);
   if(!ponto)continue;
   const cartao=document.createElement('article'),titulo=document.createElement('h4'),local=document.createElement('p');
   const estado=document.createElement('small'),acoes=document.createElement('div');
   titulo.textContent=item.titulo;local.textContent=ponto.name;
   acoes.className='tarefas-acoes';
   botao(acoes,item.botao,()=>abrirAplicacao(item.app));
   botao(acoes,'Marcar local',()=>marcar(ponto));
   cartao.append(estado,titulo,local,acoes);secao.append(cartao);
   artigos.push([item,estado]);
  }
  function atualizar(){
   const {hora,minuto}=tempoLuanda(agora());
   relogio.textContent='Programação do jogo · '+minuto+' em Luanda';
   for(const [item,estado] of artigos)estado.textContent=String(item.hora).padStart(2,'0')+':00'+(hora===item.hora?' · Em destaque':'');
  }
  atualizar();
  const temporizador=setInterval(atualizar,30000);
  sinal.addEventListener('abort',()=>clearInterval(temporizador),{once:true});
 }
}
