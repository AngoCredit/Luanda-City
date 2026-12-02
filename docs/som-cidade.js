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
 let ctx, som;
 const graus=definicoes.valores;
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
  const fundo=ganho(),mar=ganho(),rodagem=ganho(),motor=ganho();
  for(const node of [fundo,mar,rodagem,motor])node.connect(master);
  const buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
  const dados=buf.getChannelData(0);
  for(let i=0;i<dados.length;i++)dados[i]=Math.random()*2-1;
  const ruido=ctx.createBufferSource();ruido.buffer=buf;ruido.loop=true;
  ruido.connect(filtro('lowpass',220)).connect(fundo);
  ruido.connect(filtro('bandpass',540)).connect(mar);
  ruido.connect(filtro('bandpass',860)).connect(rodagem);
  ruido.start();
  const grave=ctx.createOscillator(),harmonico=ctx.createOscillator();
  const abafado=filtro('lowpass',350);
  grave.type='triangle';harmonico.type='sawtooth';
  grave.connect(abafado);harmonico.connect(ganho(.18)).connect(abafado);
  abafado.connect(motor);grave.start();harmonico.start();
  som={master,fundo,mar,rodagem,motor,grave,harmonico,abafado};
 }
 function desbloquear(){
  if(!Audio)return;
  try{
   if(!ctx)preparar();
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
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
 function atualizar({ativo,distanciaMar,velocidade,motorLigado,acelerar,trafego}){
  if(!som||ctx.state!=='running')return;
  const master=ativo&&graus.som&&!document.hidden?graus.volume/100:0;
  suavizar(som.master.gain,master);
  const ambiente=graus.ambiente/100;
  const costa=Math.max(0,1-distanciaMar/250);
  const onda=.64+.25*Math.sin(ctx.currentTime*.91)+.11*Math.sin(ctx.currentTime*1.7);
  const v=Math.abs(velocidade), motorVol=graus.motor/100;
  const rpm=28+v*2.7+(acelerar?13:0);
  suavizar(som.fundo.gain,ambiente*(.055+.065*trafego));
  suavizar(som.mar.gain,ambiente*costa*onda*.24);
  suavizar(som.rodagem.gain,motorLigado?motorVol*Math.min(.12,v*.004):0);
  suavizar(som.motor.gain,motorLigado?motorVol*(.12+Math.min(v*.005,.09)):motorVol*trafego*.033);
  suavizar(som.grave.frequency,motorLigado?rpm:35);
  suavizar(som.harmonico.frequency,motorLigado?rpm*2.015:70);
  suavizar(som.abafado.frequency,motorLigado?175+rpm*3:150);
 }
 return {desbloquear,atualizar};
}
