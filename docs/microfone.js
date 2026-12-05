function abrirMicrofone(secao, sinal) {
 secao.innerHTML='<h3>Microfone</h3><button type="button" aria-pressed="false">Ativar microfone</button> <meter min="0" max="1" value="0" aria-label="Nível do microfone" hidden></meter><p role="status">Microfone desativado.</p>';
 const botao=secao.querySelector('button'),nivel=secao.querySelector('meter'),estado=secao.querySelector('[role=status]');
 let stream=null,contexto=null,frame=0;

 function parar(mensagem='Microfone desativado.') {
  cancelAnimationFrame(frame);
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;
  if(contexto&&contexto.state!=='closed')void contexto.close().catch(()=>{});
  contexto=null;
  nivel.value=0;nivel.hidden=true;
  botao.textContent='Ativar microfone';
  botao.setAttribute('aria-pressed','false');
  estado.textContent=mensagem;
 }
 sinal.addEventListener('abort',()=>parar(),{once:true});
 window.addEventListener('pagehide',()=>parar(),{signal:sinal});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&stream)parar();
 },{signal:sinal});

 if(!navigator.mediaDevices?.getUserMedia){
  botao.disabled=true;
  estado.textContent='O microfone requer um navegador compatível e uma ligação segura (HTTPS).';
  return
 }

 botao.onclick=async()=>{
  if(stream){parar();return}
  botao.disabled=true;estado.textContent='A aguardar autorização do microfone…';
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(Audio){
    contexto=new Audio();
    void contexto.resume().catch(()=>{});
   }
   const audio=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   if(sinal.aborted||document.hidden){audio.getTracks().forEach(track=>track.stop());parar();return}
   stream=audio;
   for(const track of audio.getAudioTracks())track.addEventListener('ended',()=>{if(stream===audio)parar('O microfone foi desligado.')},{once:true,signal:sinal});
   botao.textContent='Desativar microfone';botao.setAttribute('aria-pressed','true');
   estado.textContent='Microfone ativo para teste local.';
   if(contexto){
    const analisador=contexto.createAnalyser();
    contexto.createMediaStreamSource(audio).connect(analisador);
    const amostras=new Float32Array(analisador.fftSize);
    nivel.hidden=false;
    function medir(){
     analisador.getFloatTimeDomainData(amostras);
     let energia=0;
     for(const valor of amostras)energia+=valor*valor;
     nivel.value=Math.min(1,Math.sqrt(energia/amostras.length)*3);
     frame=requestAnimationFrame(medir);
    }
    medir();
   }
  }catch(e){
   if(sinal.aborted)return;
   parar(e.name==='NotAllowedError'?'O navegador recusou o acesso ao microfone.':e.name==='NotFoundError'?
    'Nenhum microfone foi encontrado.':'Não foi possível iniciar o microfone.');
  }finally{if(!sinal.aborted)botao.disabled=false}
 };
}
