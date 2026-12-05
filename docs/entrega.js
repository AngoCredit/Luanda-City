function criarEntrega(gl, pos, col, pontos, aoSair, livre=()=>true, viaturasMundo=()=>[]) {
 const hud=document.getElementById('entrega-hud'), objetivo=hud.querySelector('[data-objetivo]'), dados=hud.querySelector('.dados'), barra=hud.querySelector('progress'), interagir=hud.querySelector('[data-interagir]'), teclas=new Set();
 const comprimentos=[0];
 for(let i=1;i<pontos.length;i++)comprimentos.push(comprimentos[i-1]+Math.hypot(pontos[i][0]-pontos[i-1][0],pontos[i][1]-pontos[i-1][1]));
 const fim=comprimentos.at(-1), recolha=245, limite=130;
 let ativo=false, fase='', distancia=0, faixa=1.6, velocidade=0, tempo=0, danos=0, protecao=0, angulo=0, pausado=false,aviso='',avisoAte=0;
 let solto=null;const pneus={},rodas=streetModels(gl,pos,col);
 const titulo=hud.querySelector('h2'),alternativa=hud.querySelector('[data-livre]');
 let giroCamera=0,inclinacao=.32,acelerando=false;
 const joystick=criarJoystick(hud.querySelector('[data-joystick]'),()=>true);
 const pedais=ligarPedais(hud.querySelectorAll('[data-pedal]'));
 function soltar(){teclas.clear();joystick.parar();pedais.clear()}
 const geometria=gl.createBuffer();
 function trecho(d,l=0){
  d=Math.max(0,Math.min(fim,d));let i=1;while(i<pontos.length-1&&comprimentos[i]<d)i++;
  const [a,b]=[pontos[i-1],pontos[i]],len=comprimentos[i]-comprimentos[i-1],t=(d-comprimentos[i-1])/len;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  return {x:a[0]+(b[0]-a[0])*t-dz*l,z:a[1]+(b[1]-a[1])*t+dx*l,angle:Math.atan2(dx,dz)};
 }
 const pontosGPS={recolher:{...trecho(recolha,1.4),name:'Recolher encomenda'},entregar:{...trecho(fim-6,1.4),name:'Entregar encomenda'}};
 function inicio(){
  solto=null;pneus.rodagem=pneus.esterco=0;titulo.textContent='Entrega na Marginal';alternativa.textContent='Condução livre';ativo=true;fase='recolher';distancia=0;faixa=1.6;tempo=0;danos=0;velocidade=0;protecao=0;avisoAte=0;pausado=false;soltar();angulo=trecho(0).angle;
  recentrar();hud.hidden=false;hud.querySelector('[data-pausa]').hidden=false;hud.querySelector('[data-pausa]').textContent='Pausa';hud.querySelector('[data-reiniciar]').hidden=true;atualizar()
 }
 function alternar(){if(!ativo||terminou())return;pausado=!pausado;soltar();hud.querySelector('[data-pausa]').textContent=pausado?'Continuar':'Pausa';atualizar()}
 function terminou(){return fase==='ganhou'||fase==='perdeu'}
 function terminar(ganhou){
  fase=ganhou?'ganhou':'perdeu';velocidade=0;soltar();
  if(ganhou){const antigo=Number(localStorage.getItem('luanda.entrega.recorde'));if(!antigo||tempo<antigo)localStorage.setItem('luanda.entrega.recorde',tempo.toFixed(2))}
  hud.querySelector('[data-pausa]').hidden=true;hud.querySelector('[data-reiniciar]').hidden=false;atualizar()
 }
 function alvo(){return fase==='recolher'?recolha:fim-6}
 function acao(){
  if(!ativo||pausado||terminou()||solto)return;
  if(Math.abs(alvo()-distancia)>10||Math.abs(velocidade)>1){aviso='Para dentro da zona amarela para interagir.';avisoAte=tempo+2;return}
  if(fase==='recolher'){fase='entregar';aviso='Encomenda a bordo.';avisoAte=tempo+2}else terminar(true);
  atualizar()
 }
 function atualizar(){
  if(solto){
   objetivo.textContent=pausado?'Condução em pausa':modoToque.matches?'Explora Luanda':'Explora Luanda · A/D viram o volante.';
   dados.textContent=Math.round(Math.abs(velocidade)*3.6)+' km/h';barra.hidden=true;interagir.hidden=true;return
  }
  barra.hidden=false;
  const falta=Math.round(Math.abs(alvo()-distancia)),perto=falta<=10;
  const instrucao=modoToque.matches?'Trava para ':'Trava e usa E para ';
  objetivo.textContent=pausado?'Missão em pausa':fase==='ganhou'?'Entrega concluída · melhor tempo: '+Number(localStorage.getItem('luanda.entrega.recorde')).toFixed(1)+' s':fase==='perdeu'?(danos>=3?'O carro precisa de reparação.':'O prazo de entrega terminou.'):avisoAte>tempo?aviso:perto?instrucao+(fase==='recolher'?'recolher.':'entregar.'):(fase==='recolher'?'Recolhe a encomenda':'Entrega a encomenda')+' · '+falta+' m';
  dados.textContent=Math.round(Math.abs(velocidade)*3.6)+' km/h · '+Math.ceil(Math.max(0,limite-tempo))+' s · Danos '+danos+'/3';
  barra.value=distancia/fim;interagir.hidden=terminou()||!perto||pausado;
  interagir.textContent=(fase==='recolher'?'Recolher':'Entregar')+(modoToque.matches?'':' (E)')
 }
 function olhar(dx,dy){
  if(pausado)return;
  giroCamera-=dx*.006;
  inclinacao=Math.max(.12,Math.min(.76,inclinacao+dy*.004));
 }
 function recentrar(){giroCamera=0;inclinacao=.32}
 function passo(dt,comando){
  acelerando=false;
  if(dt>0&&!pausado&&!terminou()){
   tempo+=dt;protecao=Math.max(0,protecao-dt);
   const premida=(a,b)=>teclas.has(a)||teclas.has(b)||pedais.has(a);
   const acel=Math.max(Number(premida('KeyW','ArrowUp')),comando.acelerar),trav=Math.max(Number(premida('KeyS','ArrowDown')),comando.travar);
   const mao=teclas.has('Space')||comando.mao;
   const direcao=(Number(premida('KeyD','ArrowRight'))-Number(premida('KeyA','ArrowLeft')))||joystick.x||comando.x;
   acelerando=acel>trav;
   velocidade+=(acel*7-trav*(velocidade>0?14:3.2))*dt;
   const atrito=mao ? 24 : (acel || trav ? .45 : 2.4);
   velocidade=Math.sign(velocidade)*Math.max(0,Math.abs(velocidade)-atrito*dt);
   velocidade=Math.max(-4,Math.min(23,velocidade));
   const antes=solto?{...solto}:trecho(distancia,faixa);
   const velocidadeAntes=velocidade;
   if(solto){
    solto.angle-=direcao*Math.sign(velocidade)*Math.min(1.45,Math.abs(velocidade)*.18)*dt;
    const dx=Math.sin(solto.angle),dz=Math.cos(solto.angle),nx=solto.x+dx*velocidade*dt,nz=solto.z+dz*velocidade*dt;
    const frente=velocidade>=0?1.85:-1.85;
    if([-0.8,0.8].every(side=>livre(nx+dx*frente+dz*side,nz+dz*frente-dx*side))){solto.x=nx;solto.z=nz}else velocidade=0;
   }else{
   faixa=Math.max(-2.2,Math.min(2.2,faixa+direcao*Math.min(4,Math.abs(velocidade)*.52)*dt));
   distancia=Math.max(0,Math.min(fim,distancia+velocidade*dt));
   if((distancia===0&&velocidade<0)||(distancia===fim&&velocidade>0))velocidade=0;
   }
   const posicao=solto||trecho(distancia,faixa);
   const metros=Math.hypot(posicao.x-antes.x,posicao.z-antes.z)*Math.sign(velocidadeAntes);
   const curva=anguloCircular(posicao.angle-antes.angle);
   const esterco=estercoDoComando(direcao,velocidadeAntes)+(!solto&&metros?Math.atan(2.44*curva/metros):0);
   animarPneus(pneus,metros,esterco,dt);
   if(dt>0&&!protecao&&viaturasMundo(posicao).some(outro=>tocaCarros(posicao,outro))){
    danos++;velocidade=0;protecao=3;aviso='Colisão · muda de faixa para ultrapassar.';avisoAte=tempo+2;
   }
   if(!solto&&(tempo>=limite||danos>=3))terminar(false)
  }
  atualizar();if(solto)return {...solto,yaw:solto.angle+Math.PI+giroCamera,pitch:inclinacao};const p=trecho(distancia,faixa),f=trecho(distancia+5,faixa);
  const a=distancia<fim-5?Math.atan2(f.x-p.x,f.z-p.z):p.angle;angulo+=Math.atan2(Math.sin(a-angulo),Math.cos(a-angulo))*Math.min(1,6*dt);
  return {...p,yaw:angulo+Math.PI+giroCamera,pitch:inclinacao}
 }
 function desenhar(ocultarCarro=false){
  const verts=[];
  function caixa(p,ox,oy,oz,w,h,l,color){
   const si=Math.sin(p.angle),co=Math.cos(p.angle),corners=[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]];
   for(const [a,b,c,d,light] of [[4,5,6,7,1],[0,1,5,4,.72],[1,2,6,5,.82],[2,3,7,6,.94],[3,0,4,7,.70]]){
    for(const i of [a,b,c,a,c,d]){const k=corners[i],u=ox+k[0]*w/2,v=oz+k[2]*l/2;
     verts.push(p.x+co*u+si*v,.35+oy+k[1]*h,p.z-si*u+co*v,...color.map(n=>n*light))}
   }
  }
  function carro(p,tinta,carga){
   for(const u of [-.83,.83])for(const v of [-1.22,1.22])rodas.wheel(p,u,v,.31,.105);
   caixa(p,0,.33,0,1.72,.57,3.8,tinta);caixa(p,0,.9,-.04,1.42,.56,1.78,[.13,.25,.30]);caixa(p,0,1.46,-.08,1.44,.09,1.45,tinta);
   for(const u of [-.55,.55]){caixa(p,u,.58,1.90,.32,.16,.08,[.96,.82,.43]);caixa(p,u,.60,-1.90,.35,.13,.08,[.76,.045,.02])}
   if(carga)caixa(p,0,.91,-1.40,.75,.45,.64,[.68,.37,.13])
  }
  const destino=trecho(alvo(),1.4);
  if(!solto&&!terminou()){for(const u of [-2,2])caixa(destino,u,.01,0,.16,.09,12,[1,.57,.03]);
    for(const v of [-6,6])caixa(destino,0,.01,v,4,.09,.16,[1,.57,.03]);
    caixa(destino,3,0,0,.18,4,.18,[.9,.55,.08]);caixa(destino,3.5,3.3,0,1,.6,.1,[1,.6,.04])}
  if(!ocultarCarro){
   carro({...(solto||trecho(distancia,faixa)),...pneus},[.9,.24,.055],fase==='entregar');
   rodas.flush();
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,geometria);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,verts.length/6)
 }
 function tecla(e,on){
  if(!ativo)return false;
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyE','Escape'].includes(e.code)){
   e.preventDefault();if(on){if(!e.repeat&&e.code==='KeyE')acao();if(!e.repeat&&e.code==='Escape')alternar();teclas.add(e.code)}else teclas.delete(e.code)
  }
  return true
 }
 alternativa.onclick=()=>{
  if(solto){inicio();return}
  solto=trecho(distancia,faixa);fase='livre';velocidade=0;pausado=false;soltar();
  titulo.textContent='Condução livre';alternativa.textContent='Iniciar entrega';hud.querySelector('[data-reiniciar]').hidden=true;
  hud.querySelector('[data-pausa]').hidden=false;hud.querySelector('[data-pausa]').textContent='Pausa';atualizar()
 };
 interagir.onclick=acao;hud.querySelector('[data-pausa]').onclick=alternar;hud.querySelector('[data-reiniciar]').onclick=inicio;
 hud.querySelector('[data-sair]').onclick=()=>{ativo=false;hud.hidden=true;soltar();aoSair()};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&ativo&&!pausado&&!terminou())alternar()});
 window.addEventListener('blur',()=>{if(ativo&&!pausado&&!terminou())alternar()});
 return {inicio,passo,desenhar,tecla,soltar,olhar,recentrar,pausar:alternar,interagir:acao,get ativo(){return ativo},get veiculo(){return ativo?{...(solto||trecho(distancia,faixa)),tipo:'car'}:null},get mapa(){return {rumo:(solto?.angle??angulo)+Math.PI,alvo:pontosGPS[fase]}},get som(){
  return {velocidade,motorLigado:ativo&&!pausado,acelerar:acelerando,esterco:pneus.esterco};
 }}
}
