function criarAppMicrofone(voltarAoJogo){
 const hud=document.createElement('button');
 hud.type='button';hud.id='microfone-hud';hud.hidden=true;
 document.body.append(hud);
 const suportado=!!navigator.mediaDevices?.getUserMedia;
 const inativo='Microfone desativado.';
 let stream=null,contexto=null,analisador=null,frame=0,vista=null;
 let versao=0,pendente=false,mensagem=inativo;

 function mostrar(){
  hud.hidden=!stream&&!pendente;
  hud.textContent=stream?'Microfone ativo · Desativar':'Microfone · Cancelar ativação';
  if(!vista)return;
  vista.botao.textContent=pendente?'Cancelar ativação':stream?'Desativar microfone':'Ativar microfone';
  vista.botao.setAttribute('aria-pressed',String(!!stream));
  vista.estado.textContent=mensagem;
  vista.nivel.hidden=!analisador;
  if(!analisador)vista.nivel.value=0;
 }
 function parar(texto=inativo){
  versao++;pendente=false;
  cancelAnimationFrame(frame);frame=0;analisador=null;
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;
  if(contexto&&contexto.state!=='closed')void contexto.close().catch(()=>{});
  contexto=null;mensagem=texto;mostrar();
 }
 function medir(){
  cancelAnimationFrame(frame);frame=0;
  if(!vista||!analisador)return;
  const amostras=new Float32Array(analisador.fftSize);
  function atualizar(){
   analisador.getFloatTimeDomainData(amostras);
   let energia=0;
   for(const valor of amostras)energia+=valor*valor;
   vista.nivel.value=Math.min(1,Math.sqrt(energia/amostras.length)*3);
   frame=requestAnimationFrame(atualizar);
  }
  atualizar();
 }
 async function alternar(){
  if(stream||pendente){parar();return}
  const pedido=++versao;
  pendente=true;mensagem='A aguardar autorização do microfone…';mostrar();
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(Audio){
    contexto=new Audio();
    void contexto.resume().catch(()=>{});
   }
   const audio=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   if(pedido!==versao||document.hidden){audio.getTracks().forEach(track=>track.stop());if(pedido===versao)parar();return}
   stream=audio;pendente=false;
   for(const track of audio.getAudioTracks())track.addEventListener('ended',()=>{
    if(stream===audio)parar('O microfone foi desligado.');
   },{once:true});
   if(contexto){
    analisador=contexto.createAnalyser();
    contexto.createMediaStreamSource(audio).connect(analisador);
   }
   mensagem='Microfone ativo para teste local.';mostrar();medir();
  }catch(e){
   if(pedido!==versao)return;
   parar(e.name==='NotAllowedError'?'O navegador recusou o acesso ao microfone.':e.name==='NotFoundError'?
    'Nenhum microfone foi encontrado.':'Não foi possível iniciar o microfone.');
  }
 }
 hud.onclick=()=>{parar();voltarAoJogo()};
 window.addEventListener('pagehide',()=>parar());
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&(stream||pendente))parar();
 });

 return function abrir(secao,sinal){
  secao.innerHTML='<h3>Microfone</h3><button type="button" data-ativar aria-pressed="false"></button> <button type="button" data-minimizar>Minimizar e voltar ao jogo</button> <meter min="0" max="1" value="0" aria-label="Nível do microfone" hidden></meter><p role="status"></p><p>Teste local. Para falar com outros jogadores, abre Amigos e inicia uma chamada.</p>';
  const botao=secao.querySelector('[data-ativar]'),nivel=secao.querySelector('meter'),estado=secao.querySelector('[role=status]');
  const atual={botao,nivel,estado};vista=atual;
  botao.disabled=!suportado;
  if(!suportado)mensagem='O microfone requer um navegador compatível e uma ligação segura (HTTPS).';
  botao.onclick=alternar;
  secao.querySelector('[data-minimizar]').onclick=voltarAoJogo;
  sinal.addEventListener('abort',()=>{
   if(vista!==atual)return;
   vista=null;cancelAnimationFrame(frame);frame=0;
  },{once:true});
  mostrar();medir();
 };
}
