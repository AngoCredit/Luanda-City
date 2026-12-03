function criarGuiaJogo(modoToque){
 const chave='lc.guia-jogo.v1';
 let concluido=false,etapa=-1,restante=0;
 try{concluido=localStorage.getItem(chave)==='1'}catch{}
 const dicas=[
  ['Começa a explorar','Usa WASD para andar e arrasta o cenário para rodar a câmara.','Usa o joystick para andar e arrasta o cenário para rodar a câmara.'],
  ['Orienta-te pelo mapa','Prime M ou Ampliar no minimapa. Escolhe um local para traçar a rota.','Toca em Ampliar no minimapa. Escolhe um local para traçar a rota.'],
  ['Entra numa viatura','Aproxima-te de uma viatura e prime F para entrar. Trava antes de sair.','Aproxima-te de uma viatura e toca em Entrar. Trava antes de sair.'],
  ['Encontra missões','Abre o telemóvel com T e escolhe Missões. Cada cartão mostra o percurso e o prémio em AOA.','Toca no ícone do telemóvel e abre Missões. Cada cartão mostra o percurso e o prémio em AOA.'],
  ['Usa os serviços da cidade','No Luanda Link, abre Serviços para chamar ajuda ou pedir uma corrida.','No Luanda Link, abre Serviços para chamar ajuda ou pedir uma corrida.']
 ];
 const painel=document.createElement('section');
 painel.id='guia-jogo';painel.hidden=true;painel.setAttribute('aria-label','Guia do jogo');
 painel.innerHTML='<div role="status" aria-atomic="true"><strong></strong><p></p></div><div class="guia-acoes"><button type="button" data-cancelar>Cancelar guia</button><button type="button" data-seguir>Próxima dica</button></div>';
 document.body.append(painel);
 const titulo=painel.querySelector('strong'),texto=painel.querySelector('p'),proximo=painel.querySelector('[data-seguir]');
 function terminar(){
  etapa=-1;painel.hidden=true;concluido=true;
  try{localStorage.setItem(chave,'1')}catch{}
 }
 function mostrar(){
  const [nome,teclado,toque]=dicas[etapa];
  titulo.textContent=nome;texto.textContent=modoToque.matches?toque:teclado;
  proximo.textContent=etapa===dicas.length-1?'Concluir':'Próxima dica';
  restante=20;
 }
 function avancar(){
  etapa++;
  if(etapa>=dicas.length)terminar();else mostrar();
 }
 painel.querySelector('[data-cancelar]').onclick=terminar;proximo.onclick=avancar;
 return {
  reiniciar(){concluido=false;etapa=0;mostrar()},
  passo(dt,disponivel){
   if(!disponivel||document.hidden||concluido){painel.hidden=true;return}
   if(etapa<0){etapa=0;mostrar()}
   painel.hidden=false;restante-=dt;
   if(restante<=0&&!painel.contains(document.activeElement))avancar()
  }
 };
}
