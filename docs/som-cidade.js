function criarDefinicoesJogo(){
 const chave='luanda.definicoes.v1';
 const padrao={som:true,volume:70,ambiente:58,motor:72,radio:60,camera:100,qualidade:100};
 const valores={...padrao};
 const listeners=new Set();
 function limpar(nome,valor){
  if(nome==='som')return typeof valor==='boolean'?valor:padrao.som;
  const minimo=nome==='camera'||nome==='qualidade'?50:0;
  return Number.isFinite(valor)?Math.min(nome==='camera'?200:100,Math.max(minimo,valor)):padrao[nome];
 }
 try{
  const guardado=JSON.parse(localStorage.getItem(chave))||{};
  for(const nome of Object.keys(padrao))valores[nome]=limpar(nome,guardado[nome]);
 }catch{}
 function guardar(){
  try{localStorage.setItem(chave,JSON.stringify(valores))}catch{}
  for(const avisar of listeners)avisar(valores);
 }
 return {
  valores,
  mudar(nome,valor){if(Object.hasOwn(padrao,nome)){valores[nome]=limpar(nome,valor);guardar()}},
  restaurar(){Object.assign(valores,padrao);guardar()},
  observar(fn){listeners.add(fn);fn(valores)}
 };
}

function criarSomCidade(definicoes){
 const Audio=window.AudioContext||window.webkitAudioContext;
 let ctx,som,velAnterior=0,motorAnterior=false,passoAnterior=-1,impactoEm=-10;
 const graus=definicoes.valores,gravacoes=new Map(),passos=[];
 const radioSic=new Map();
 let filaSic=Promise.resolve(),radioRestante=0;
 let pediuGravacoes=false,ultimoPasso=-1;
 async function lerGravacao(nome,extensao='mp3'){
  const resposta=await fetch('assets/audio-cidade/'+nome+'.'+extensao,{signal:AbortSignal.timeout(12000)});
  if(!resposta.ok)throw Error('Áudio indisponível: '+nome);
  return ctx.decodeAudioData(await resposta.arrayBuffer());
 }
 function carregarGravacoes(){
  if(pediuGravacoes||typeof fetch!=='function')return;
  pediuGravacoes=true;
  for(const nome of ['trafego','margem','vento','motor']){
   void lerGravacao(nome).then(buffer=>{
    const fonte=ctx.createBufferSource(),volume=ganho();
    fonte.buffer=buffer;fonte.loop=true;
    fonte.connect(volume).connect(som.master);fonte.start();
    gravacoes.set(nome,{fonte,volume});
   }).catch(()=>{});
  }
  for(const nome of ['passo-1','passo-2','passo-3','passo-4'])
   void lerGravacao(nome).then(buffer=>passos.push(buffer)).catch(()=>{});
 }
 function ganho(valor=0){
  const node=ctx.createGain();node.gain.value=valor;return node;
 }
 function filtro(tipo,frequencia){
  const node=ctx.createBiquadFilter();node.type=tipo;node.frequency.value=frequencia;return node;
 }
 function preparar(){
  ctx=new Audio();
  const master=ganho();
  const compressor=ctx.createDynamicsCompressor();
  master.connect(compressor).connect(ctx.destination);
  const fundo=ganho(),mar=ganho(),rodagem=ganho(),motor=ganho(),resvalar=ganho(),efeitos=ganho();
  const vento=ganho(),jato=ganho();
  for(const node of [fundo,mar,rodagem,motor,resvalar,efeitos,vento,jato])node.connect(master);
  const buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
  const dados=buf.getChannelData(0);
  let ruidoGrave=0;
  for(let i=0;i<dados.length;i++){
   const branco=Math.random()*2-1;ruidoGrave=ruidoGrave*.84+branco*.16;
   dados[i]=branco*.57+ruidoGrave*.43;
  }
  const ruido=ctx.createBufferSource();ruido.buffer=buf;ruido.loop=true;
  ruido.connect(filtro('lowpass',220)).connect(fundo);
  ruido.connect(filtro('bandpass',540)).connect(mar);
  const bandaPiso=filtro('bandpass',860),bandaDerrape=filtro('bandpass',2350);
  ruido.connect(bandaPiso).connect(rodagem);
  ruido.connect(bandaDerrape).connect(resvalar);
  const bandaVento=filtro('bandpass',380),bandaJato=filtro('bandpass',920);
  bandaVento.Q.value=.55;bandaJato.Q.value=.8;
  ruido.connect(bandaVento).connect(vento);
  ruido.connect(bandaJato).connect(jato);
  ruido.start();
  const grave=ctx.createOscillator(),harmonico=ctx.createOscillator(),pulso=ctx.createOscillator();
  const abafado=filtro('lowpass',350);
  grave.type='triangle';harmonico.type='sawtooth';
  grave.connect(abafado);harmonico.connect(ganho(.18)).connect(abafado);
  pulso.type='sine';pulso.connect(ganho(.27)).connect(abafado);
  abafado.connect(motor);grave.start();harmonico.start();pulso.start();
  const turbina=ctx.createOscillator(),turbinaFiltro=filtro('lowpass',1150);
  turbina.type='triangle';turbina.frequency.value=170;
  turbina.connect(turbinaFiltro).connect(ganho(.11)).connect(jato);turbina.start();
  som={master,fundo,mar,rodagem,motor,resvalar,efeitos,vento,jato,bandaVento,bandaJato,turbina,
   grave,harmonico,pulso,abafado,bandaPiso,buf};
 }
 function desbloquear(){
  if(!Audio)return;
  try{
   if(!ctx)preparar();
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   carregarGravacoes();
  }catch{}
 }
 document.addEventListener('visibilitychange',()=>{
  if(!som)return;
  if(document.hidden){
   som.master.gain.cancelScheduledValues(ctx.currentTime);
   som.master.gain.setTargetAtTime(0,ctx.currentTime,.05);
  }
 });
 function suavizar(param,valor,t=.13){param.setTargetAtTime(valor,ctx.currentTime,t)}
 function misturarGravacao(nome,volume,ritmo=1){
  const gravacao=gravacoes.get(nome);
  if(!gravacao)return 1;
  suavizar(gravacao.volume.gain,volume);
  suavizar(gravacao.fonte.playbackRate,ritmo);
  return .28;
 }
 function reproduzirPasso(){
  if(!passos.length)return false;
  const escolha=passos.length===1?0:(ultimoPasso+1+Math.floor(Math.random()*(passos.length-1)))%passos.length;
  ultimoPasso=escolha;
  const fonte=ctx.createBufferSource(),volume=ganho(.43);
  fonte.buffer=passos[escolha];fonte.playbackRate.value=.93+Math.random()*.14;
  fonte.connect(volume).connect(som.efeitos);
  fonte.onended=()=>{fonte.disconnect();volume.disconnect()};
  fonte.start();return true;
 }
 function batida(frequencia,volume,duracao,tipo,pan=0){
  if(volume<.002)return;
  const inicio=ctx.currentTime,fonte=ctx.createBufferSource(),g=ganho();
  const banda=filtro(tipo,frequencia),posicao=pan&&ctx.createStereoPanner?.();
  fonte.buffer=som.buf;fonte.connect(banda).connect(g);
  if(posicao){posicao.pan.value=pan;g.connect(posicao).connect(som.efeitos)}
  else g.connect(som.efeitos);
  fonte.onended=()=>{fonte.disconnect();banda.disconnect();g.disconnect();posicao?.disconnect?.()};
  g.gain.setValueAtTime(volume,inicio);g.gain.exponentialRampToValueAtTime(.001,inicio+duracao);
  fonte.start(inicio,Math.random()*2);fonte.stop(inicio+duracao);
 }
 function arma(tipo,distancia=0){
  if(!graus.som||!graus.volume)return;
  desbloquear();
  if(!som)return;
  if(tipo==='disparo'){
   batida(3400,.68,.095,'highpass',.17);
   batida(290,.53,.24,'lowpass',.12);
   if(distancia<150)batida(1650,.14/(1+distancia/18),.11,'bandpass');
  }else if(tipo==='zoom'){
   batida(2750,.19,.043,'bandpass',.15);
  }else{
   batida(1150,.24,.086,'bandpass',.21);
   batida(4200,.15,.035,'highpass',.22)
  }
 }
 function panSic(origem,ouvinte,rumo){
  const dx=origem.x-ouvinte.x,dz=origem.z-ouvinte.z,d=Math.hypot(dx,dz);
  return Math.max(-1,Math.min(1,(Math.cos(rumo)*dx-Math.sin(rumo)*dz)/Math.max(3,d)))
 }
 function sirenes(unidades,ouvinte,rumo,t){
  if(!som)return;
  som.sirenes??=[0,1].map(()=>{
   const onda=ctx.createOscillator(),volume=ganho(),pan=ctx.createStereoPanner?.();
   onda.type='triangle';onda.connect(filtro('lowpass',2200)).connect(volume);
   if(pan)volume.connect(pan).connect(som.efeitos);else volume.connect(som.efeitos);
   onda.start();return {onda,volume,pan}
  });
  const perto=unidades.map(v=>({v,d:Math.hypot(v.x-ouvinte.x,v.z-ouvinte.z)})).sort((a,b)=>a.d-b.d);
  som.sirenes.forEach(({onda,volume,pan},i)=>{
   const fonte=perto[i],d=fonte?.d??Infinity;
   suavizar(volume.gain,d<220?.19*(1-d/220)/(1+d/45):0,.12);
   if(!fonte||d>=220)return;
   const fase=t*.001*(i===0?1:1.13)+i*.55;
   suavizar(onda.frequency,710+370*(1+Math.sin(fase*4.4))*.5,.047);
   if(pan)suavizar(pan.pan,panSic(fonte.v,ouvinte,rumo),.13);
  })
 }
 function radioPolicia(codigo,volume=1){
  if(!graus.som||!graus.volume||!volume||radioRestante>=2)return;
  desbloquear();
  if(!som)return;
  if(!radioSic.has(codigo))radioSic.set(codigo,lerGravacao('sic-'+codigo,'wav').catch(()=>{
   radioSic.delete(codigo);return null
  }));
  const gravacao=radioSic.get(codigo);
  radioRestante++;
  filaSic=filaSic.then(async()=>{
   const audio=await gravacao;
   if(!audio||!graus.som||ctx.state!=='running'||document.hidden)return;
   const fonte=ctx.createBufferSource(),voz=ganho(.60*volume),alto=filtro('highpass',420),baixo=filtro('lowpass',2800);
   fonte.buffer=audio;fonte.connect(alto).connect(baixo).connect(voz).connect(som.efeitos);
   batida(1800,.13,.10,'bandpass');
   await new Promise(resolve=>{
    fonte.onended=()=>{fonte.disconnect();alto.disconnect();baixo.disconnect();voz.disconnect();resolve()};
    fonte.start(ctx.currentTime+.105);
   });
   batida(1650,.10,.095,'bandpass');
  }).catch(()=>{radioSic.delete(codigo)}).finally(()=>{radioRestante--})
 }
 function disparoPolicia(origem,ouvinte,rumo){
  if(!som)return;
  const d=Math.hypot(origem.x-ouvinte.x,origem.z-ouvinte.z),pan=panSic(origem,ouvinte,rumo);
  const nivel=.6/(1+d/20);
  batida(3200,nivel,.10,'highpass',pan);
  batida(280,nivel*.65,.22,'lowpass',pan);
 }
 function atualizar({ativo,distanciaMar,velocidade,motorLigado,acelerar,trafego,esterco=0,passoPe=null,
  voo=false,altitude=0,impulso=0,config=somMundoPadrao}){
  if(!som||ctx.state!=='running')return;
  const master=ativo&&graus.som&&config.ativo&&!document.hidden?graus.volume*config.geral/10000:0;
  suavizar(som.master.gain,master);
  const ambiente=graus.ambiente*config.ambiente/10000,costa=Math.max(0,1-distanciaMar/250);
  const onda=.64+.25*Math.sin(ctx.currentTime*.91)+.11*Math.sin(ctx.currentTime*1.7);
  const v=Math.abs(velocidade), motorVol=graus.motor*config.motor/10000,fx=config.efeitos/100;
  const rpm=28+v*2.7+(acelerar?13:0)+Math.sin(ctx.currentTime*8)*1.3;
  const derrape=motorLigado?Math.min(.18,Math.max(0,v-5)*Math.abs(esterco)*.009):0;
  const altura=voo?Math.max(0,altitude):0;
  const pertoDoSolo=1/(1+(altura/120)**2);
  const aereo=voo?1-Math.exp(-altura/1100):0;
  const ar=Math.exp(-altura/41000);
  const potencia=voo?Math.max(0,Math.min(1,impulso)):0;
  const rajada=.9+.07*Math.sin(ctx.currentTime*1.6)+.03*Math.sin(ctx.currentTime*5.2);
  const misturaTrafego=misturarGravacao('trafego',ambiente*(.18+.31*trafego)*pertoDoSolo);
  const misturaMargem=misturarGravacao('margem',ambiente*costa*onda*.52*pertoDoSolo);
  const ventoVoo=voo?ambiente*(.046+.19*aereo+.035*potencia)*ar*rajada:0;
  const misturaVento=misturarGravacao('vento',ventoVoo*2.35,.93+.20*aereo+.12*potencia);
  const misturaMotor=misturarGravacao('motor',motorLigado?motorVol*(.31+Math.min(v*.008,.22)+(acelerar?.08:0)):0,
   Math.min(1.95,.83+v*.025+(acelerar?.14:0)));
  suavizar(som.fundo.gain,ambiente*(.055+.065*trafego)*pertoDoSolo*misturaTrafego);
  suavizar(som.mar.gain,ambiente*costa*onda*.24*pertoDoSolo*misturaMargem);
  suavizar(som.vento.gain,ventoVoo*misturaVento);
  suavizar(som.bandaVento.frequency,380+320*aereo+105*potencia);
  suavizar(som.jato.gain,voo?motorVol*(.18+.26*potencia):0,.09);
  suavizar(som.bandaJato.frequency,920+650*potencia);
  suavizar(som.turbina.frequency,170+135*potencia+Math.sin(ctx.currentTime*8)*3,.09);
  suavizar(som.efeitos.gain,fx);
  suavizar(som.rodagem.gain,motorLigado?motorVol*Math.min(.16,v*.005):0);
  suavizar(som.resvalar.gain,fx*derrape,.05);
  suavizar(som.bandaPiso.frequency,570+v*25);
  suavizar(som.motor.gain,motorLigado?motorVol*(.12+Math.min(v*.005,.09))*misturaMotor:motorVol*trafego*.033*pertoDoSolo);
  suavizar(som.grave.frequency,motorLigado?rpm:35);
  suavizar(som.harmonico.frequency,motorLigado?rpm*2.015:70);
  suavizar(som.pulso.frequency,motorLigado?rpm*.5:17.5);
  suavizar(som.abafado.frequency,motorLigado?175+rpm*3:150);
  if(master&&motorLigado&&motorAnterior&&velAnterior-v>4.5&&ctx.currentTime-impactoEm>.45){
   impactoEm=ctx.currentTime;
   batida(180,Math.min(.34,(velAnterior-v)*.021),.27,'lowpass');
   batida(850,.10,.12,'bandpass');
  }
  velAnterior=v;motorAnterior=motorLigado;
  const passo=voo||passoPe===null?-1:Math.floor(passoPe/Math.PI);
  if(master&&fx>0&&passo>=0&&passoAnterior!==-1&&passo!==passoAnterior&&!reproduzirPasso()){
   batida(costa>.55?650:295,costa>.55?.10:.16,.11,'bandpass');
   batida(112,.08,.105,'lowpass');
  }
  passoAnterior=passo;
 }
 function missaoCompletada(){
  if(!graus.som||!graus.volume||!som||ctx.state!=='running')return;
  const inicio=ctx.currentTime;
  for(const [frequencia,atraso,duracao,nivel] of [
   [246.94,0,.60,.09],[369.99,0,.65,.065],[493.88,.18,.62,.08],
   [587.33,.36,.83,.075],[739.99,.53,.88,.065],[987.77,.68,.78,.045]
  ]){
   const nota=ctx.createOscillator(),envelope=ganho();
   nota.type='triangle';nota.frequency.value=frequencia;
   nota.connect(envelope).connect(som.efeitos);
   const t=inicio+atraso;
   envelope.gain.setValueAtTime(.0001,t);
   envelope.gain.exponentialRampToValueAtTime(nivel,t+.05);
   envelope.gain.exponentialRampToValueAtTime(.0001,t+duracao);
   nota.onended=()=>{nota.disconnect();envelope.disconnect()};
   nota.start(t);nota.stop(t+duracao)
  }
 }
 return {desbloquear,atualizar,arma,sirenes,radioPolicia,disparoPolicia,missaoCompletada};
}
