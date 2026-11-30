function criarRua(gl,pos,col,ruta,livre,aoSair){
 const modelos=streetModels(gl,pos,col),ui=document.querySelector('#rua'),texto=ui.querySelector('[data-tarefa]'),leitura=ui.querySelector('[data-leitura]'),acao=ui.querySelector('[data-usar]'),carroBtn=ui.querySelector('[data-carro]'),mapa=ui.querySelector('canvas'),mc=mapa.getContext('2d');
 const compr=[0];for(let i=1;i<ruta.length;i++)compr.push(compr[i-1]+Math.hypot(ruta[i][0]-ruta[i-1][0],ruta[i][1]-ruta[i-1][1]));
 function ponto(d,side=0){let i=1;while(i<ruta.length-1&&compr[i]<d)i++;const [a,b]=[ruta[i-1],ruta[i]],len=compr[i]-compr[i-1],f=(d-compr[i-1])/len,sx=(b[0]-a[0])/len,sz=(b[1]-a[1])/len;
 return{x:a[0]+f*(b[0]-a[0])-side*sz,z:a[1]+f*(b[1]-a[1])+side*sx,angle:Math.atan2(sx,sz)}}
 const distancia=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 let ativo=false,conduz=false,fase=0,vel=0,seg=0,passo=0,heading=0,carro,pessoa,camera=0,pausa=false,seguro=0,dano=0,mensagem='',ate=0,tempoRadar=0;
 const origem=ponto(4,4.0),destino=ponto(425,4.0),keys=new Set();
 const alvos=()=>fase===0?origem:destino;
 function inicio(){
  ativo=true;fase=0;conduz=false;vel=seg=passo=dano=0;pausa=false;seguro=0;ate=0;tempoRadar=0;keys.clear();carro=ponto(14,1.3);pessoa=ponto(2,3.8);heading=pessoa.angle;camera=heading+Math.PI;ui.hidden=false;hud()
 }
 function dizer(s){mensagem=s;ate=performance.now()+2400}
 function usar(){
  if(!ativo||pausa)return;
  if(fase===2){inicio();return}
  if(conduz){dizer('Estaciona e sai do carro para entregar.');return}
  if(distancia(pessoa,alvos())>3.2){dizer('Aproxima-te do círculo amarelo.');return}
  if(fase===0){fase=1;dizer('Encomenda recolhida. O teu carro está junto à berma.')}
  else{fase=2;const old=Number(localStorage.getItem('lc.rua.melhor'));if(!old||seg<old)localStorage.setItem('lc.rua.melhor',seg.toFixed(1));dizer('Entrega concluída.')}
  hud()
 }
 function entrar(){
  if(!ativo||pausa)return;
  if(!conduz){
   if(distancia(pessoa,carro)>3.8){dizer('Aproxima-te do carro laranja.');return}
   conduz=true;heading=carro.angle;camera=heading+Math.PI
  }else{
   if(Math.abs(vel)>1){dizer('Trava antes de sair.');return}
   const right={x:Math.cos(carro.angle),z:-Math.sin(carro.angle)};
   let livreSaida=false;
   for(const lado of [-1.6,1.6,-2.3,2.3]){
    const x=carro.x+lado*right.x,z=carro.z+lado*right.z;if(livre(x,z)){pessoa={x,z,angle:carro.angle};livreSaida=true;break}}
   if(!livreSaida){dizer('Estaciona com espaço junto à porta.');return}
   conduz=false;vel=0
  }keys.clear();hud()
 }
 function hud(){
  const p=conduz?carro:pessoa,d=Math.round(distancia(p,alvos()));
  texto.textContent=fase===2?'Entrega concluída':fase===0?'Recolhe a encomenda junto à berma':'Entrega a encomenda no ponto amarelo';
  leitura.textContent=performance.now()<ate?mensagem:fase===2?'Tempo '+seg.toFixed(1)+' s · Recorde '+Number(localStorage.getItem('lc.rua.melhor')).toFixed(1)+' s':(conduz?Math.round(Math.abs(vel)*3.6)+' km/h · ':'A pé · ')+d+' m até ao destino';
  acao.textContent=fase===2?'Repetir':fase===0?'E · Recolher':'E · Entregar';acao.disabled=fase!==2&&(conduz||d>3.2);
  carroBtn.textContent=conduz?'F · Sair do carro':'F · Entrar no carro';carroBtn.disabled=conduz?Math.abs(vel)>1:distancia(pessoa,carro)>3.8;
  ui.querySelector('[data-comandos]').textContent=conduz?'W/S acelerar e travar · A/D virar · Espaço travão de mão':'WASD mover · Shift correr · Arrasta para olhar';
  ui.querySelector('[data-pausar]').textContent=pausa?'Continuar':'Pausa'
 }
 function radar(){
  const p=conduz?carro:pessoa;mc.clearRect(0,0,180,120);mc.fillStyle='#193634';mc.fillRect(0,0,180,120);
  const target=alvos(),scale=Math.min(1.3,72/Math.max(34,distancia(p,target))),rot=camera-Math.PI;
  function local(v){const dx=v.x-p.x,dz=v.z-p.z;return[90+(-dx*Math.cos(rot)+dz*Math.sin(rot))*scale,64-(dx*Math.sin(rot)+dz*Math.cos(rot))*scale]}
  mc.beginPath();ruta.forEach(([x,z],i)=>{const a=local({x,z});i?mc.lineTo(...a):mc.moveTo(...a)});mc.strokeStyle='#77928b';mc.lineWidth=5;mc.stroke();
  function dot(v,c,r){mc.fillStyle=c;mc.beginPath();mc.arc(...local(v),r,0,Math.PI*2);mc.fill()}
  dot(target,'#ffd06d',5);if(!conduz)dot(carro,'#ff8154',4);dot(p,'#fff',3)
 }
 function input(e,on){if(!ativo)return false;
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyF','KeyE','Escape'].includes(e.code)){
   e.preventDefault();if(on){if(!e.repeat){if(e.code==='KeyF')entrar();if(e.code==='KeyE')usar();if(e.code==='Escape')pausar()}keys.add(e.code)}else keys.delete(e.code)
  }return true
 }
 function pausar(){pausa=!pausa;keys.clear();hud()}
 function olhar(dx){if(!conduz&&!pausa)camera-=dx*.006}
 let roda=0;
 function step(dt){
  const k=(a,b)=>keys.has(a)||keys.has(b),forward=Number(k('KeyW','ArrowUp'))-Number(k('KeyS','ArrowDown')),side=Number(k('KeyD','ArrowRight'))-Number(k('KeyA','ArrowLeft'));
  if(!pausa){
   roda+=dt;seguro=Math.max(0,seguro-dt);if(fase===1)seg+=dt;
   if(conduz){const old=vel;
    vel+=forward*(forward<0&&vel>0?14:7)*dt;
    vel=Math.sign(vel)*Math.max(0,Math.abs(vel)-(keys.has('Space')?23:forward?.7:2.5)*dt);vel=Math.max(-4,Math.min(25,vel));
    const a=carro.angle-side*Math.sign(vel)*Math.min(1.6,Math.abs(vel)*.28)*dt,s=Math.sin(a),c=Math.cos(a),nx=carro.x+s*vel*dt,nz=carro.z+c*vel*dt;
    const passavel=[-1.8,1.8].every(front=>[-.82,.82].every(l=>livre(nx+s*front+c*l,nz+c*front-s*l)));
    const choque=trafego().some(v=>Math.hypot(v.x-nx,v.z-nz)<2.9);
    if(passavel&&!choque){carro.x=nx;carro.z=nz;carro.angle=a}else{vel=0;if(!seguro&&Math.abs(old)>4){seguro=1.3;dano++;dizer('Colisão · recua para recuperar.');}}
    const ideal=carro.angle+Math.PI;camera+=Math.atan2(Math.sin(ideal-camera),Math.cos(ideal-camera))*Math.min(1,dt*5);
   }else{
    const n=Math.max(1,Math.hypot(forward,side)),speed=k('ShiftLeft','ShiftRight')?5.8:2.9;
    const dx=(side*Math.cos(camera)-forward*Math.sin(camera))*speed*dt/n,dz=(-side*Math.sin(camera)-forward*Math.cos(camera))*speed*dt/n;
    const nx=pessoa.x+dx,nz=pessoa.z+dz;
    if(livre(nx,pessoa.z)&&Math.hypot(nx-carro.x,pessoa.z-carro.z)>1.03)pessoa.x=nx;
    if(livre(pessoa.x,nz)&&Math.hypot(pessoa.x-carro.x,nz-carro.z)>1.03)pessoa.z=nz;
    if(dx||dz){heading=Math.atan2(dx,dz);passo+=dt*speed*3.1}
    pessoa.angle=heading
   }
  }
  tempoRadar-=dt;if(tempoRadar<=0){hud();radar();tempoRadar=.1}
  const p=conduz?carro:pessoa;return{x:p.x,z:p.z,yaw:camera,pitch:conduz?.20:.155,h:conduz?8.5:5.8}
 }
 function trafego(){return [45,175,365,520].map((n,i)=>ponto((n+roda*(6+i*.7))%compr.at(-1),i%2?-1.5:1.55))}
 function draw(){
  modelos.car(carro);
  if(!conduz)modelos.person(pessoa,passo,[.13,.37,.31],fase===1);
  if(fase===0)modelos.parcel(origem);if(fase!==2)modelos.beacon(alvos(),roda);
  modelos.person({...destino,x:destino.x+1.15},0,[.48,.21,.10]);
  for(const [i,t] of trafego().entries())modelos.car(t,[[.11,.25,.30],[.52,.47,.40],[.12,.15,.19],[.32,.11,.08]][i]);
  for(let i=0;i<5;i++){const t=ponto(19+i*67+11*Math.sin(roda*.11+i),5.2);if(Math.cos(roda*.11+i)<0)t.angle+=Math.PI;modelos.person(t,roda*3+i,[.16+i*.04,.17,.23])}
  modelos.flush()
 }
 acao.onclick=usar;carroBtn.onclick=entrar;ui.querySelector('[data-pausar]').onclick=pausar;
 ui.querySelector('[data-mapa]').onclick=()=>{ativo=false;ui.hidden=true;keys.clear();aoSair()};
 for(const b of ui.querySelectorAll('[data-mover]')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.mover)};b.onlostpointercapture=()=>keys.delete(b.dataset.mover)}
 window.addEventListener('blur',()=>keys.clear());
 return{inicio,step,draw,input,olhar,get ativo(){return ativo}}
}
