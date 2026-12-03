function criarRadio(){
 const estacoes=[
  ['Rádio Mais · Luanda','https://radios2.justweb.pt/8024/stream'],
  ['RNA · Canal A','https://paineldj5.com.br:20087/stream'],
  ['Rádio Cinco','https://paineldj5.com.br:20088/stream'],
  ['Girassol FM','https://radios.justweb.pt/8014/stream'],
  ['Ngola Yetu','https://live.paineldj.com.br/proxy/yetu?mp=/stream']
 ];
 const painel=document.createElement('section');painel.id='autoradio';painel.hidden=true;
 painel.setAttribute('aria-label','Rádio do carro');
 painel.innerHTML='<strong></strong><div><button data-ligar>Ligar rádio</button><button data-trocar>Trocar estação</button></div><small role="status"></small>';
 const nome=painel.querySelector('strong'),estado=painel.querySelector('small'),ligar=painel.querySelector('[data-ligar]');
 if(!modoToque.matches)painel.querySelector('[data-trocar]').textContent='Trocar (R)';
 let indice=0,audio=null,timer,volume=.42;
 nome.textContent=estacoes[0][0];
 function desligar(){
  clearTimeout(timer);
  if(audio){const antigo=audio;audio=null;antigo.pause();antigo.removeAttribute('src');antigo.load()}
  ligar.textContent='Ligar rádio';estado.textContent=''
 }
 function tocar(){
  desligar();const atual=new Audio();audio=atual;atual.volume=volume;
  nome.textContent=estacoes[indice][0];ligar.textContent='Desligar';estado.textContent='A sintonizar…';
  function falha(){if(audio!==atual)return;desligar();estado.textContent='Sem emissão. Tenta novamente ou troca de estação.'}
  atual.onplaying=()=>{if(audio===atual){clearTimeout(timer);estado.textContent='Em direto'}};
  atual.onerror=falha;timer=setTimeout(falha,20000);
  atual.src=estacoes[indice][1];atual.play().catch(falha)
 }
 function trocar(){indice=(indice+1)%estacoes.length;tocar()}
 ligar.onclick=()=>audio?desligar():tocar();
 painel.querySelector('[data-trocar]').onclick=trocar;
 window.addEventListener('keydown',e=>{
  if(painel.hidden||document.querySelector('dialog[open]')||e.code!=='KeyR'||e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();if(!e.repeat)trocar()
 });
 window.addEventListener('pagehide',desligar);
 return {mostrar(contentor){
  if(!configuracaoCidade.radio)return;
  const destino=modoToque.matches?document.querySelector('#telefone [data-radio]'):contentor;
  destino.append(painel);painel.hidden=false
 },ocultar(){desligar();painel.hidden=true},
  ajustarVolume(valor){volume=valor;if(audio)audio.volume=valor}}
}
