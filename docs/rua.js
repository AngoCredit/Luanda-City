function criarRua(gl,pos,col,ruta,livre,gps,radio,blender,aoSair){
 const modelos=streetModels(gl,pos,col),ui=document.querySelector('#rua'),texto=ui.querySelector('[data-tarefa]'),leitura=ui.querySelector('[data-leitura]'),acao=ui.querySelector('[data-usar]'),carroBtn=ui.querySelector('[data-carro]');
 const compr=[0];for(let i=1;i<ruta.length;i++)compr.push(compr[i-1]+Math.hypot(ruta[i][0]-ruta[i-1][0],ruta[i][1]-ruta[i-1][1]));
 function ponto(d,side=0){let i=1;while(i<ruta.length-1&&compr[i]<d)i++;const [a,b]=[ruta[i-1],ruta[i]],len=compr[i]-compr[i-1],f=(d-compr[i-1])/len,sx=(b[0]-a[0])/len,sz=(b[1]-a[1])/len;
 return{x:a[0]+f*(b[0]-a[0])-side*sz,z:a[1]+f*(b[1]-a[1])+side*sx,angle:Math.atan2(sx,sz)}}
 const distancia=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 let ativo=false,conduz=false,fase=0,vel=0,seg=0,passo=0,heading=0,carro,pessoa,camera=0,pausa=false,seguro=0,dano=0,mensagem='',ate=0,tempoRadar=0;
 const andamento=criarAndamento(),acoes=criarAcoesPe();
 const origem=ponto(4,4.0),destino=ponto(425,4.0),keys=new Set();
 const alvos=()=>fase===0?origem:destino;
 function inicio(){
  acoes.limpar();radio.ocultar();ativo=true;fase=0;conduz=false;vel=seg=passo=dano=0;pausa=false;seguro=0;ate=0;tempoRadar=0;keys.clear();carro=ponto(14,1.3);pessoa=ponto(2,3.8);heading=pessoa.angle;andamento.parar(heading);camera=heading+Math.PI;ui.hidden=false;hud()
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
  if(!ativo||pausa||acoes.salto>=0)return;
  if(!conduz){
   if(distancia(pessoa,carro)>3.8){dizer('Aproxima-te do carro laranja.');return}
   acoes.limpar();conduz=true;heading=carro.angle;camera=heading+Math.PI
  }else{
   if(Math.abs(vel)>1){dizer('Trava antes de sair.');return}
   const right={x:Math.cos(carro.angle),z:-Math.sin(carro.angle)};
   let livreSaida=false;
   for(const lado of [-1.6,1.6,-2.3,2.3]){
    const x=carro.x+lado*right.x,z=carro.z+lado*right.z;if(livre(x,z)){pessoa={x,z,angle:carro.angle};livreSaida=true;break}}
   if(!livreSaida){dizer('Estaciona com espaço junto à porta.');return}
   andamento.parar(carro.angle);conduz=false;vel=0
  }if(conduz)radio.mostrar(ui.querySelector(".rua-job"));else radio.ocultar();keys.clear();hud()
 }
 function hud(){
  ui.querySelector("[data-gestos]").hidden=conduz;
  const p=conduz?carro:pessoa,d=Math.round(distancia(p,alvos()));
  texto.textContent=fase===2?'Entrega concluída':fase===0?'Recolhe a encomenda junto à berma':'Entrega a encomenda no ponto amarelo';
  leitura.textContent=performance.now()<ate?mensagem:fase===2?'Tempo '+seg.toFixed(1)+' s · Recorde '+Number(localStorage.getItem('lc.rua.melhor')).toFixed(1)+' s':(conduz?Math.round(Math.abs(vel)*3.6)+' km/h · ':'A pé · ')+d+' m até ao destino';
  acao.textContent=fase===2?'Repetir':fase===0?'E · Recolher':'E · Entregar';acao.disabled=fase!==2&&(conduz||d>3.2);
  carroBtn.textContent=conduz?'F · Sair do carro':'F · Entrar no carro';carroBtn.disabled=conduz?Math.abs(vel)>1:distancia(pessoa,carro)>3.8;
  ui.querySelector('[data-comandos]').textContent=conduz?'W/S acelerar e travar · A/D virar · Espaço travão de mão':'WASD mover · Shift correr · G acenar · C agachar/levantar · Espaço saltar';
  ui.querySelector('[data-pausar]').textContent=pausa?'Continuar':'Pausa'
 }
 function radar(){gps.radar(conduz?carro:pessoa,camera,fase===2?null:alvos(),conduz?null:carro)}
 function input(e,on){if(!ativo)return false;
  if(gps.aberto){keys.clear();return true}
  if(e.code==='KeyM'){e.preventDefault();if(on&&!e.repeat){keys.clear();gps.toggle()}return true}
  if(!conduz&&!pausa&&['KeyG','KeyC','Space'].includes(e.code)){
   e.preventDefault();if(on&&!e.repeat)acoes.tecla(e.code);return true
  }
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyF','KeyE','Escape'].includes(e.code)){
   e.preventDefault();if(on){if(!e.repeat){if(e.code==='KeyF')entrar();if(e.code==='KeyE')usar();if(e.code==='Escape')pausar()}keys.add(e.code)}else keys.delete(e.code)
  }return true
 }
 function pausar(){pausa=!pausa;keys.clear();hud()}
 function olhar(dx){if(!conduz&&!pausa)camera-=dx*.006}
 let roda=0,giroPneus=0,amplitudePasso=0;
 function step(dt){
  const k=(a,b)=>keys.has(a)||keys.has(b),forward=Number(k('KeyW','ArrowUp'))-Number(k('KeyS','ArrowDown')),side=Number(k('KeyD','ArrowRight'))-Number(k('KeyA','ArrowLeft'));
  if(gps.aberto){keys.clear()}else if(!pausa){
   moverTrafego(dt);roda+=dt;seguro=Math.max(0,seguro-dt);if(fase===1)seg+=dt;
   if(conduz){const old=vel;
    vel+=forward*(forward<0&&vel>0?14:7)*dt;
    vel=Math.sign(vel)*Math.max(0,Math.abs(vel)-(keys.has('Space')?23:forward?.7:2.5)*dt);vel=Math.max(-4,Math.min(25,vel));
    const a=carro.angle-side*Math.sign(vel)*Math.min(1.6,Math.abs(vel)*.28)*dt,s=Math.sin(a),c=Math.cos(a),nx=carro.x+s*vel*dt,nz=carro.z+c*vel*dt;
    const passavel=[-1.8,1.8].every(front=>[-.82,.82].every(l=>livre(nx+s*front+c*l,nz+c*front-s*l)));
    const choque=frota.some(v=>{const p=posicao(v),dx=nx-p.x,dz=nz-p.z;return Math.abs(dx*Math.cos(p.angle)-dz*Math.sin(p.angle))<1.88&&Math.abs(dx*Math.sin(p.angle)+dz*Math.cos(p.angle))<(v.tipo==='autocarro'?5.4:4.15)});
    if(passavel&&!choque){carro.x=nx;carro.z=nz;carro.angle=a;giroPneus+=vel*dt/.34}else{vel=0;if(!seguro&&Math.abs(old)>4){seguro=1.3;dano++;dizer('Colisão · recua para recuperar.');}}
    const ideal=carro.angle+Math.PI;camera+=Math.atan2(Math.sin(ideal-camera),Math.cos(ideal-camera))*Math.min(1,dt*5);
   }else{
    acoes.avancar(dt,!!(side||forward));
    const c=Math.cos(camera),s=Math.sin(camera);
    andamento.avancar(pessoa,side*c-forward*s,-side*s-forward*c,k('ShiftLeft','ShiftRight'),dt,
     (x,z)=>livre(x,z)&&Math.hypot(x-carro.x,z-carro.z)>1.03,acoes.agachado);
    pessoa.angle=andamento.rumo;passo=andamento.fase;amplitudePasso=Math.min(1,andamento.velocidade);

   }
  }
  tempoRadar-=dt;if(tempoRadar<=0){hud();radar();tempoRadar=.1}
  const p=conduz?carro:pessoa;return{x:p.x,z:p.z,yaw:camera,pitch:conduz?.20:.155,h:conduz?8.5:5.8}
 }
 const percurso=compr.at(-1),paragem=30;
 const frota=[
  {d:18,sentido:1,tipo:'autocarro'}, {d:78,sentido:-1,tipo:'taxi'},
  {d:215,sentido:1,tipo:'taxi'}, {d:350,sentido:-1,tipo:'autocarro'},
  {d:435,sentido:1,tipo:'car'}, {d:600,sentido:-1,tipo:'car'}
 ].slice(0,configuracaoCidade.veiculos).map(v=>({...v,vel:4,espera:0,atendeu:false}));
 function posicao(v){
  const p=ponto(v.d,v.sentido*1.72);
  if(v.sentido<0)p.angle+=Math.PI;
  return {...p,tipo:v.tipo}
 }
 function moverTrafego(dt){
  const anterior=frota.map(v=>v.d);
  for(const [i,v] of frota.entries()){
   if(v.espera>0){v.espera=Math.max(0,v.espera-dt);continue}
   let espaco=Infinity;
   for(const [j,outro] of frota.entries()){
    if(i===j||outro.sentido!==v.sentido)continue;
    const frente=((anterior[j]-v.d)*v.sentido+percurso)%percurso;
    espaco=Math.min(espaco,Math.max(0,frente-(outro.tipo==='autocarro'?3.45:2.3)-(v.tipo==='autocarro'?3.45:2.3)-1.4))
   }
   const pos=posicao(v),dirX=Math.sin(pos.angle),dirZ=Math.cos(pos.angle);
   for(const obst of (conduz?[carro]:[pessoa,carro])){
    const dx=obst.x-pos.x,dz=obst.z-pos.z,frente=dx*dirX+dz*dirZ;
    if(frente>0&&Math.abs(dx*dirZ-dz*dirX)<(obst===carro?1.95:1.45))
     espaco=Math.min(espaco,Math.max(0,frente-(v.tipo==='autocarro'?3.45:2.3)-(obst===carro?2.45:.65)))
   }
   const parar=v.tipo==='autocarro'&&v.sentido===1&&!v.atendeu&&v.d<=paragem;
   const limite=parar?Math.min(espaco,paragem-v.d):espaco;
   const alvo=Math.min(v.tipo==='autocarro'?7:9,Math.sqrt(6*limite));
   v.vel+=Math.max(-5*dt,Math.min(2*dt,alvo-v.vel));
   v.d+=v.sentido*Math.min(limite,v.vel*dt);
   if(parar&&paragem-v.d<.08){v.d=paragem;v.vel=0;v.espera=5;v.atendeu=true}
   if(v.d<0||v.d>=percurso){v.d=(v.d+percurso)%percurso;v.atendeu=false}
  }
 }
 function draw(passageiro=false){
  if(blender){
   blender.sedan(carro,giroPneus,1);modelos.shadow(carro,1.08,2.38);
   if(!conduz&&!passageiro){
    blender.morador(pessoa,passo,amplitudePasso,andamento.corrida,roda,false,acoes);modelos.shadow(pessoa,.32,.24);
    if(fase===1)modelos.caixaNasMaos(pessoa)
   }
  }else{
   modelos.car(carro);
   if(!conduz&&!passageiro)modelos.person(pessoa,passo,[.13,.37,.31],fase===1)
  }
  if(fase===0)modelos.parcel(origem);if(fase!==2)modelos.beacon(alvos(),roda);
  modelos.person({...destino,x:destino.x+1.15},0,[.48,.21,.10]);
  for(const v of frota){const p=posicao(v);if(Math.hypot(p.x-(conduz?carro:pessoa).x,p.z-(conduz?carro:pessoa).z)>650)continue;
   if(v.tipo==='autocarro')modelos.autocarro(p);else if(v.tipo==='taxi')modelos.taxi(p);else modelos.car(p,[.13,.19,.23])
  }
  for(let i=0;i<configuracaoCidade.peoes;i++){const t=ponto(19+i*67+11*Math.sin(roda*.11+i),5.2);if(Math.cos(roda*.11+i)<0)t.angle+=Math.PI;modelos.person(t,roda*3+i,[.16+i*.04,.17,.23])}
  modelos.flush()
 }
 acao.onclick=usar;carroBtn.onclick=entrar;ui.querySelector('[data-pausar]').onclick=pausar;
 ui.querySelector('[data-mapa]').onclick=()=>{radio.ocultar();ativo=false;ui.hidden=true;keys.clear();aoSair()};
 for(const b of ui.querySelectorAll('[data-gesto]'))b.onclick=()=>{if(!pausa&&!conduz)acoes.tecla(b.dataset.gesto)};
 for(const b of ui.querySelectorAll('[data-mover]')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.mover)};b.onlostpointercapture=()=>keys.delete(b.dataset.mover)}
 window.addEventListener('blur',()=>keys.clear());
 return{inicio,step,draw,input,olhar,get conduzindo(){return conduz},transportar(p){acoes.limpar();pessoa={...p};andamento.parar(p.angle);heading=p.angle;camera=heading+Math.PI;keys.clear()},get ativo(){return ativo}}
}
