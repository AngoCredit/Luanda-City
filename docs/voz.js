function criarVoz({identidade,pedido,aoConvidar,iceServers=[{urls:'stun:stun.l.google.com:19302'}]}){
 const painel=document.createElement('section');
 painel.id='voz-amigos';painel.hidden=true; painel.setAttribute('aria-label','Chamada de voz');
 painel.innerHTML='<output role="status"></output><button type="button" data-aceitar>Aceitar</button><button type="button" data-encerrar></button><button type="button" data-mudo aria-pressed="false"></button><button type="button" data-ouvir>Ativar som da chamada</button><audio autoplay playsinline></audio>';
 document.body.append(painel);
 const mensagem=painel.querySelector('output'),aceitar=painel.querySelector('[data-aceitar]'),encerrar=painel.querySelector('[data-encerrar]');
 const mudo=painel.querySelector('[data-mudo]'),ouvir=painel.querySelector('[data-ouvir]'),audio=painel.querySelector('audio');
 let chamada=null,stream=null,pc=null,conta=null,versao=0,polling=false,operacao=false;
 let silenciado=false,bloqueado=false,temporizador=0,prazoConexao=0,proximaConsulta=0,ultimaResposta=0,disponivel=true;
 const suportado=()=>!!(window.RTCPeerConnection&&navigator.mediaDevices?.getUserMedia);

 function mostrar(){
  const recebida=chamada&&!chamada.iniciei&&!chamada.aceite;
  painel.hidden=!chamada&&!mensagem.textContent;
  aceitar.hidden=!recebida;aceitar.disabled=operacao||!suportado();
  encerrar.hidden=!chamada;encerrar.textContent=recebida?'Recusar':chamada?.aceite?'Desligar chamada':'Cancelar convite';
  mudo.hidden=!chamada?.aceite||!stream;
  mudo.textContent=silenciado?'Reativar microfone':'Silenciar microfone';
  mudo.setAttribute('aria-pressed',String(silenciado));
  ouvir.hidden=!chamada?.aceite||!bloqueado;
 }
 function aviso(texto){
  clearTimeout(temporizador);
  mensagem.textContent=texto;mostrar();
  if(!chamada&&texto)temporizador=setTimeout(()=>{if(!chamada)aviso('')},6000);
 }
 function libertar(){
  versao++;chamada=null;operacao=false;prazoConexao=0;bloqueado=false;silenciado=false;
  pc?.close();pc=null;
  stream?.getTracks().forEach(track=>track.stop());stream=null;
  audio.pause();audio.srcObject=null;
 }
 function desligar(texto='Chamada de voz terminada.'){
  const id=chamada?.id;
  libertar();aviso(texto);
  if(id&&identidade())void pedido('encerrar',null,id).catch(()=>{});
 }
 function verificar(v){
  if(v!==versao||!identidade())throw new DOMException('Chamada interrompida.','AbortError');
 }
 async function captar(v){
  if(!suportado())throw Error('O microfone requer um navegador compatível e HTTPS.');
  const local=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
  if(v!==versao||!identidade()){local.getTracks().forEach(track=>track.stop());verificar(v)}
  stream=local;
  for(const track of local.getAudioTracks())track.addEventListener('ended',()=>{
   if(stream===local)desligar('O microfone foi desligado.');
  },{once:true});
 }
 function erroMicrofone(e){
  if(e.name==='NotAllowedError')return 'Autoriza o microfone no navegador para iniciar a chamada.';
  if(e.name==='NotFoundError')return 'Nenhum microfone foi encontrado.';
  return e.message;
 }
 async function reproduzir(){
  if(!audio.srcObject)return;
  const versaoAudio=versao;
  try{
   await audio.play();
   if(versaoAudio===versao){bloqueado=false;mostrar()}
  }catch{
   if(versaoAudio===versao){bloqueado=true;mostrar()}
  }
 }
 ouvir.onclick=()=>void reproduzir();
 mudo.onclick=()=>{
  silenciado=!silenciado;
  for(const track of stream?.getAudioTracks()??[])track.enabled=!silenciado;
  mostrar();
 };
 encerrar.onclick=()=>desligar();
 window.addEventListener('pagehide',()=>desligar(''));

 function criarLigacao(){
  const ligacao=new RTCPeerConnection({iceServers});
  pc=ligacao;prazoConexao=performance.now()+24000;
  for(const track of stream.getAudioTracks())ligacao.addTrack(track,stream);
  ligacao.ontrack=({track})=>{
   if(pc!==ligacao||track.kind!=='audio')return;
   audio.srcObject=new MediaStream([track]);
   void reproduzir();
  };
  ligacao.onconnectionstatechange=()=>{
   if(pc!==ligacao||!chamada)return;
   if(ligacao.connectionState==='connected'){
    prazoConexao=0;aviso('Em chamada com '+chamada.nome+'.');
   }else if(ligacao.connectionState==='failed')desligar('A ligação de voz falhou nesta rede.');
   else if(ligacao.connectionState==='disconnected'){
    prazoConexao=performance.now()+12000;aviso('A restabelecer a ligação de voz…');
   }
  };
  return ligacao
 }
 async function descrever(ligacao,descricao){
  await ligacao.setLocalDescription(descricao);
  if(ligacao.iceGatheringState!=='complete'){
   await new Promise(resolve=>{
    function concluir(){
     clearTimeout(limite);ligacao.removeEventListener('icegatheringstatechange',mudou);resolve();
    }
    function mudou(){if(ligacao.iceGatheringState==='complete')concluir()}
    const limite=setTimeout(concluir,5000);
    ligacao.addEventListener('icegatheringstatechange',mudou);
   });
  }
  return ligacao.localDescription?.sdp;
 }

 async function processar(dados,v){
  if(!dados){if(chamada){libertar();aviso('A chamada de voz terminou.')}return}
  if(chamada&&chamada.id!==dados.id){libertar();aviso('A chamada de voz terminou.');return}
  const primeira=!chamada;
  chamada=dados;mostrar();
  if(primeira&&!dados.iniciei)aviso(dados.nome+' quer falar contigo.');
  if(!dados.aceite||!stream)return;
  if(!pc){
   if(!dados.iniciei&&!dados.oferta)return;
   aviso('A estabelecer a chamada com '+dados.nome+'…');
   const ligacao=criarLigacao();
   if(!dados.iniciei)await ligacao.setRemoteDescription({type:'offer',sdp:dados.oferta});
   verificar(v);
   const tipo=dados.iniciei?'oferta':'resposta';
   const descricao=await (dados.iniciei?ligacao.createOffer():ligacao.createAnswer());
   const sdp=await descrever(ligacao,descricao);
   verificar(v);
   const estado=await pedido(tipo,null,dados.id,sdp);
   verificar(v);
   chamada=estado;
  }
  if(dados.iniciei&&dados.resposta&&!pc.remoteDescription)
   await pc.setRemoteDescription({type:'answer',sdp:dados.resposta});
 }
 async function convidar(id){
  if(chamada||operacao)throw Error('Já há uma chamada de voz em curso.');
  if(!identidade())throw Error('Entra no modo online para convidar um amigo.');
  const v=++versao;
  operacao=true;
  try{
   await captar(v);
   const dados=await pedido('convidar',id);
   if(v!==versao){
    if(dados?.id&&identidade())void pedido('encerrar',null,dados.id).catch(()=>{});
    verificar(v);
   }
   chamada=dados;
   aviso('Convite enviado a '+dados.nome+'.');
   aoConvidar?.();
  }catch(e){
   if(v===versao){libertar();throw Error(erroMicrofone(e))}
  }finally{if(v===versao){operacao=false;mostrar()}}
 }
 aceitar.onclick=async()=>{
  if(operacao||!chamada)return;
  const id=chamada.id,v=++versao;operacao=true;mostrar();
  try{
   await captar(v);
   const dados=await pedido('aceitar',null,id);
   verificar(v);
   chamada=dados;
   aviso('A estabelecer a chamada com '+dados.nome+'…');
  }catch(e){
   if(v===versao)desligar(erroMicrofone(e));
  }finally{if(v===versao){operacao=false;mostrar()}}
 };
 async function atualizar(t){
  const jogador=identidade();
  if(conta!==jogador){
   if(conta){libertar();aviso('')}
   conta=jogador;proximaConsulta=0;ultimaResposta=t;disponivel=true;
  }
  if(!jogador)return;
  if(chamada&&((prazoConexao&&t>prazoConexao)||t-ultimaResposta>29000)){desligar('A ligação de voz expirou.');return}
  if(!disponivel||polling||operacao||t<proximaConsulta)return;
  const v=versao;polling=true;
  proximaConsulta=t+(chamada?900:2600);
  try{
   const dados=await pedido('estado');
   if(v!==versao)return;
   ultimaResposta=t;
   try{await processar(dados,v)}
   catch(e){if(v===versao&&e.name!=='AbortError')desligar('Não foi possível estabelecer a ligação de voz.')}
  }catch(e){
   if(v===versao&&e.code==='PGRST202'){
    disponivel=false;
    if(chamada)desligar('A voz ainda não está disponível neste servidor.');
   }
  }finally{polling=false}
 }
 mostrar();
 return {convidar,atualizar,suportado}
}
