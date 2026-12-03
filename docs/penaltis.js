function criarAppPenaltis({catalogo,progresso,posicao,marcar}){
 const campos=[
  {id:'coqueiros',osm:'way/36963342',ritmo:2.2},
  {id:'mario-santiago',osm:'way/50543860',ritmo:3.1}
 ];
 return async function abrir(secao,sinal){
  secao.innerHTML='<h3>Penáltis</h3><p>Marca o campo no GPS. Lá tens cinco remates para bater o teu recorde.</p><output role="status">A carregar…</output>';
  const estado=secao.querySelector('output');
  let melhores;
  try{melhores=await progresso.ler('penaltis')}
  catch{if(!sinal.aborted)estado.textContent='Recordes indisponíveis. Volta a abrir Penáltis para tentar de novo.';return}
  if(sinal.aborted)return;
  estado.remove();
  for(const campo of campos){
   const ponto=catalogo.get(campo.osm);
   if(!ponto)continue;
   const artigo=document.createElement('article'),titulo=document.createElement('h4'),linha=document.createElement('div');
   const recorde=document.createElement('span'),botao=document.createElement('button');
   titulo.textContent=ponto.name;
   linha.className='app-cidade-linha';recorde.textContent='Recorde pessoal · '+(melhores.get(campo.id)??0)+'/5';
   botao.type='button';botao.textContent=distanciaCidade(posicao(),ponto)<=110?'Jogar':'Marcar';
   botao.onclick=()=>{
    if(distanciaCidade(posicao(),ponto)>110){marcar(ponto);return}
    jogarPenaltis(secao,sinal,ponto.name,campo.ritmo,
     pontos=>progresso.gravar('penaltis',campo.id,pontos),()=>abrir(secao,sinal));
   };
   linha.append(recorde,botao);artigo.append(titulo,linha);secao.append(artigo);
  }
 }
}

function jogarPenaltis(secao,sinal,campo,ritmo,guardar,voltar){
 secao.innerHTML='<h3></h3><canvas width="360" height="210" aria-label="Baliza e guarda-redes"></canvas>'+
  '<p>Escolhe o lado quando o guarda-redes se afastar.</p><output aria-live="polite"></output>'+
  '<div class="penaltis-acoes"><button type="button">Esquerda</button><button type="button">Centro</button><button type="button">Direita</button></div>'+
  '<button class="penaltis-voltar" type="button">Voltar aos campos</button>';
 secao.querySelector('h3').textContent=campo;
 const canvas=secao.querySelector('canvas'),ctx=canvas.getContext('2d'),estado=secao.querySelector('output');
 const botoes=[...secao.querySelectorAll('.penaltis-acoes button')],sair=secao.querySelector('.penaltis-voltar');
 const alvos=[92,180,268],comeco=performance.now();
 let tentativas=0,golos=0,remate=null,animacao,repor,terminou=false,fechado=false;
 const guarda=t=>180+Math.sin((t-comeco)*.001*ritmo)*95;
 function travar(valor){for(const b of botoes)b.disabled=valor}
 function limpar(){
  fechado=true;cancelAnimationFrame(animacao);clearTimeout(repor);
  sinal.removeEventListener('abort',limpar);
 }
 sinal.addEventListener('abort',limpar,{once:true});
 sair.onclick=()=>{limpar();voltar()};
 function pincel(cor,x,y,w,h){ctx.fillStyle=cor;ctx.fillRect(x,y,w,h)}
 function bola(x,y,r){
  ctx.fillStyle='#fff9df';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#20272a';ctx.beginPath();ctx.arc(x+r*.16,y-r*.12,r*.37,0,Math.PI*2);ctx.fill();
 }
 function desenhar(t){
  pincel('#143b36',0,0,360,210);
  for(let i=0;i<6;i++)pincel(i%2?'#307a4c':'#388653',0,87+i*21,360,22);
  pincel('#16352f',62,24,236,96);
  ctx.strokeStyle='#7fa394';ctx.lineWidth=1;ctx.beginPath();
  for(let x=69;x<299;x+=13){ctx.moveTo(x,25);ctx.lineTo(x,119)}
  for(let y=34;y<120;y+=11){ctx.moveTo(63,y);ctx.lineTo(298,y)}
  ctx.stroke();
  pincel('#e6f4e8',57,20,246,5);pincel('#e6f4e8',57,20,5,103);pincel('#e6f4e8',298,20,5,103);
  for(const x of alvos)pincel('#f2d57978',x-11,93,22,3);
  const x=remate?.guarda??guarda(t);
  pincel('#142b28',x-23,112,46,5);
  pincel('#e9a43c',x-13,69,26,27);pincel('#e9a43c',x-22,72,44,7);
  pincel('#db944C',x-7,54,14,14);pincel('#243638',x-10,96,7,17);pincel('#243638',x+3,96,7,17);
  const f=remate?Math.min(1,(t-remate.t)/360):0,alvo=remate?.x??180;
  bola(180+(alvo-180)*f,182-94*f,8-4*f);
  if(!terminou)animacao=requestAnimationFrame(desenhar);
 }
 estado.textContent='Remate 1 de 5';
 animacao=requestAnimationFrame(desenhar);
 async function guardarResultado(){
  if(fechado)return;
  const texto=golos+' golos em 5 remates';
  estado.textContent=texto+' · A guardar…';
  try{
   const melhor=await guardar(golos);
   if(!fechado)estado.textContent=texto+' · Recorde '+melhor+'/5';
  }catch{
   if(fechado)return;
   estado.textContent=texto+' · Resultado por guardar.';
   const tentar=document.createElement('button');
   tentar.type='button';tentar.textContent='Guardar resultado';
   tentar.onclick=()=>{tentar.remove();void guardarResultado()};
   estado.after(tentar);
  }
 }
 for(const [i,botao] of botoes.entries())botao.onclick=()=>{
  if(terminou||fechado||remate)return;
  const t=performance.now(),x=guarda(t),alvo=alvos[i];
  const golo=Math.abs(x-alvo)>32;
  remate={x:golo?alvo:x,t,guarda:x};
  travar(true);tentativas++;
  if(golo)golos++;
  estado.textContent=(golo?'Golo!':'Defesa!')+' · '+golos+'/'+tentativas;
  repor=setTimeout(()=>{
   if(tentativas===5){terminou=true;void guardarResultado();return}
   remate=null;travar(false);estado.textContent='Remate '+(tentativas+1)+' de 5 · '+golos+' golos';
  },530);
 };
}
