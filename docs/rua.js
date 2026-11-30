function criarRua(gl,pos,col,ruta,livre,gps,radio,blender,alturaMobilia,aoSair){
 const modelos=streetModels(gl,pos,col),ui=document.querySelector('#rua'),texto=ui.querySelector('[data-tarefa]'),leitura=ui.querySelector('[data-leitura]'),acao=ui.querySelector('[data-usar]'),carroBtn=ui.querySelector('[data-carro]');
 const compr=[0];for(let i=1;i<ruta.length;i++)compr.push(compr[i-1]+Math.hypot(ruta[i][0]-ruta[i-1][0],ruta[i][1]-ruta[i-1][1]));
 function ponto(d,side=0){let i=1;while(i<ruta.length-1&&compr[i]<d)i++;const [a,b]=[ruta[i-1],ruta[i]],len=compr[i]-compr[i-1],f=(d-compr[i-1])/len,sx=(b[0]-a[0])/len,sz=(b[1]-a[1])/len;
 return{x:a[0]+f*(b[0]-a[0])-side*sz,z:a[1]+f*(b[1]-a[1])+side*sx,angle:Math.atan2(sx,sz)}}
 const distancia=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 let ativo=false,conduz=false,fase=0,vel=0,seg=0,passo=0,heading=0,carro,pessoa,camera=0,pausa=false,seguro=0,dano=0,mensagem='',ate=0,tempoRadar=0;
 const andamento=criarAndamento(),acoes=criarAcoesPe();
 const origem=ponto(4,4.0),destino=ponto(425,4.0),keys=new Set();
 const alvos=()=>fase===0?origem:destino;
 let vertical=0,apoiado=true,plataforma=null,recolha=null,entregue=null;
 function reiniciarPe(){
  vertical=0;apoiado=true;plataforma=null;recolha=null;acoes.pega=null;acoes.carga=false
 }
 function local(p,x,z){
  const c=Math.cos(p.angle),s=Math.sin(p.angle),dx=x-p.x,dz=z-p.z;
  return [dx*c-dz*s,dx*s+dz*c]
 }
 function relativo(p,x,z){
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  return {x:p.x+x*c+z*s,z:p.z-x*s+z*c,angle:p.angle}
 }
 function superficie(x,z){
  let y=alturaMobilia(x,z),veiculo=null;
  for(const v of [carro,...frota]){
   const p=v===carro?v:posicao(v),[lado,frente]=local(p,x,z);
   const bus=v.tipo==='autocarro';
   if(Math.abs(lado)>(bus?1.12:.96)||Math.abs(frente)>(bus?3.4:2.2))continue;
   const teto=bus?2.67:.87+.69*Math.min(1,Math.max(0,(1.08-frente)/.75),Math.max(0,(frente+1.52)/.7));
   if(teto>y){y=teto;veiculo=v}
  }
  if(fase===0&&!recolha){const [u,v]=local(origem,x,z);if(Math.abs(u)<.31&&Math.abs(v)<.25)y=Math.max(y,.46)}
  return {y,veiculo}
 }
 function gesto(code){
  if(recolha||!apoiado||(fase===1&&code!=='Space'))return;
  acoes.tecla(code);
  if(code==='Space'){vertical=6.6;apoiado=false;plataforma=null}
 }
 function moverVertical(dt){
  const base=superficie(pessoa.x,pessoa.z);
  const y=pessoa.y||0;
  if(apoiado&&base.y<y-.19)apoiado=false;
  if(!apoiado){vertical-=11.5*dt;pessoa.y=y+vertical*dt}
  if(Number.isFinite(base.y)&&(apoiado||(vertical<=0&&pessoa.y<=base.y&&y>=base.y-.19))){
   pessoa.y=base.y;vertical=0;apoiado=true;plataforma=base.veiculo;acoes.salto=-1
  }
 }
 function inicio(){
  reiniciarPe();entregue=null;
  acoes.limpar();radio.ocultar();ativo=true;fase=0;conduz=false;vel=seg=passo=dano=0;pausa=false;seguro=0;ate=0;tempoRadar=0;keys.clear();carro=ponto(14,1.3);pessoa=ponto(2,3.8);heading=pessoa.angle;andamento.parar(heading);camera=heading+Math.PI;ui.hidden=false;hud()
 }
 function dizer(s){mensagem=s;ate=performance.now()+2400}
 function usar(){
  if(!ativo||pausa)return;
  if(fase===2){inicio();return}
  if(conduz){dizer('Estaciona e sai do carro para entregar.');return}
  if(distancia(pessoa,alvos())>3.2){dizer('Aproxima-te do círculo amarelo.');return}
  if(recolha||!apoiado||(pessoa.y||0)>.05)return;
  const alvo=alvos(),angle=Math.atan2(alvo.x-pessoa.x,alvo.z-pessoa.z);
  recolha={alvo,angle,t:0,perto:false};
  acoes.limpar()
 }
 function manusear(dt){
  const r=recolha,alvo=r.alvo;
  const base=relativo({...alvo,angle:r.angle},0,-.45);
  if(!r.perto){
   const dx=base.x-pessoa.x,dz=base.z-pessoa.z,d=Math.hypot(dx,dz);
   if(d>.025){
    const dist=Math.min(dt*1.65,d),nx=pessoa.x+dx/d*dist,nz=pessoa.z+dz/d*dist;
    if(superficie(nx,nz).y>.2){recolha=null;dizer('Aproxima-te por um lado livre.');return}
    pessoa.x=nx;pessoa.z=nz;pessoa.angle=Math.atan2(dx,dz);passo+=dist*4.4;amplitudePasso=1;return
   }
   pessoa.angle=r.angle;andamento.parar(r.angle);amplitudePasso=0;r.perto=true
  }
  r.t=Math.min(1,r.t+dt/1.35);
  const t=r.t<.5?r.t*2:r.t*2-1;
  const poses=fase===0?[0,7,8]:[8,7,0];
  acoes.pega={de:poses[r.t<.5?0:1],para:poses[r.t<.5?1:2],peso:t*t*(3-2*t)};
  if(r.t<1)return;
  if(fase===0){fase=1;acoes.carga=true;dizer('Encomenda recolhida.')}
  else{fase=2;acoes.carga=false;entregue={...alvo,angle:r.angle};
   const old=Number(localStorage.getItem('lc.rua.melhor'));if(!old||seg<old)localStorage.setItem('lc.rua.melhor',seg.toFixed(1));dizer('Entrega concluída.')}
  recolha=null;acoes.pega=null;hud()
 }
 function entrar(){
  if(!ativo||pausa||recolha||!apoiado)return;
  if(!conduz){
   if(distancia(pessoa,carro)>3.8){dizer('Aproxima-te do carro laranja.');return}
   acoes.limpar();pessoa.y=0;plataforma=null;conduz=true;heading=carro.angle;camera=heading+Math.PI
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
   e.preventDefault();if(on&&!e.repeat)gesto(e.code);return true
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
   const transporte=plataforma&&plataforma!==carro?posicao(plataforma):null;
   moverTrafego(dt);
   if(transporte){
    const novo=posicao(plataforma);
    if(distancia(novo,transporte)<5){
     const [u,v]=local(transporte,pessoa.x,pessoa.z),dest=relativo(novo,u,v);
     if(Number.isFinite(alturaMobilia(dest.x,dest.z))){pessoa.x=dest.x;pessoa.z=dest.z}
    }else{plataforma=null;apoiado=false}
   }
   roda+=dt;seguro=Math.max(0,seguro-dt);if(fase===1)seg+=dt;
   if(conduz){const old=vel;
    vel+=forward*(forward<0&&vel>0?14:7)*dt;
    vel=Math.sign(vel)*Math.max(0,Math.abs(vel)-(keys.has('Space')?23:forward?.7:2.5)*dt);vel=Math.max(-4,Math.min(25,vel));
    const a=carro.angle-side*Math.sign(vel)*Math.min(1.6,Math.abs(vel)*.28)*dt,s=Math.sin(a),c=Math.cos(a),nx=carro.x+s*vel*dt,nz=carro.z+c*vel*dt;
    const passavel=[-1.8,1.8].every(front=>[-.82,.82].every(l=>livre(nx+s*front+c*l,nz+c*front-s*l)));
    const choque=frota.some(v=>{const p=posicao(v),dx=nx-p.x,dz=nz-p.z;return Math.abs(dx*Math.cos(p.angle)-dz*Math.sin(p.angle))<1.88&&Math.abs(dx*Math.sin(p.angle)+dz*Math.cos(p.angle))<(v.tipo==='autocarro'?5.4:4.15)});
    if(passavel&&!choque){carro.x=nx;carro.z=nz;carro.angle=a;giroPneus+=vel*dt/.34}else{vel=0;if(!seguro&&Math.abs(old)>4){seguro=1.3;dano++;dizer('Colisão · recua para recuperar.');}}
    const ideal=carro.angle+Math.PI;camera+=Math.atan2(Math.sin(ideal-camera),Math.cos(ideal-camera))*Math.min(1,dt*5);
   }else if(recolha){manusear(dt)}else{
    acoes.avancar(dt,!!(side||forward));
    const c=Math.cos(camera),s=Math.sin(camera);
    andamento.avancar(pessoa,side*c-forward*s,-side*s-forward*c,k('ShiftLeft','ShiftRight'),dt,
     (x,z)=>superficie(x,z).y<=(pessoa.y||0)+.19,acoes.agachado);
    moverVertical(dt);pessoa.angle=andamento.rumo;passo=andamento.fase;amplitudePasso=Math.min(1,andamento.velocidade);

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
    if(!(obst===pessoa&&plataforma===v)&&frente>0&&Math.abs(dx*dirZ-dz*dirX)<(obst===carro?1.95:1.45))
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
 const alturaPega=.399;
 function caixaPresa(){
  return fase===0?recolha?.t>=.5:fase===1&&!(recolha?.t>=.5)
 }
 function draw(passageiro=false){
  if(blender){
   blender.sedan(carro,giroPneus,1);modelos.shadow(carro,1.08,2.38);
   if(!conduz&&!passageiro){
    const mao=blender.morador(pessoa,passo,amplitudePasso,andamento.corrida,roda,false,acoes);modelos.shadow({...pessoa,y:Math.min(pessoa.y||0,superficie(pessoa.x,pessoa.z).y)},.32,.24);
    if(caixaPresa()){
     const [u,h,v]=mao||[0,.99,.34];
     modelos.parcel({...relativo(pessoa,u,v),y:(pessoa.y||0)+Math.max(0,h-alturaPega)})
    }
   }
  }else{
   modelos.car(carro);
   if(!conduz&&!passageiro)modelos.person(pessoa,passo,[.13,.37,.31],fase===1)
  }
  if(fase===0&&!caixaPresa())modelos.parcel(recolha?.perto?{...origem,angle:recolha.angle}:origem);
  if(entregue||(fase===1&&recolha?.t>=.5))modelos.parcel(entregue||{...destino,angle:recolha.angle});if(fase!==2)modelos.beacon(alvos(),roda);
  modelos.person({...destino,x:destino.x+1.15},0,[.48,.21,.10]);
  for(const v of frota){const p=posicao(v);if(Math.hypot(p.x-(conduz?carro:pessoa).x,p.z-(conduz?carro:pessoa).z)>650)continue;
   if(v.tipo==='autocarro')modelos.autocarro(p);else if(v.tipo==='taxi')modelos.taxi(p);else modelos.car(p,[.13,.19,.23])
  }
  for(let i=0;i<configuracaoCidade.peoes;i++){const t=ponto(19+i*67+11*Math.sin(roda*.11+i),5.2);if(Math.cos(roda*.11+i)<0)t.angle+=Math.PI;modelos.person(t,roda*3+i,[.16+i*.04,.17,.23])}
  modelos.flush()
 }
 acao.onclick=usar;carroBtn.onclick=entrar;ui.querySelector('[data-pausar]').onclick=pausar;
 ui.querySelector('[data-mapa]').onclick=()=>{radio.ocultar();ativo=false;ui.hidden=true;keys.clear();aoSair()};
 for(const b of ui.querySelectorAll('[data-gesto]'))b.onclick=()=>{if(!pausa&&!conduz)gesto(b.dataset.gesto)};
 for(const b of ui.querySelectorAll('[data-mover]')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.mover)};b.onlostpointercapture=()=>keys.delete(b.dataset.mover)}
 window.addEventListener('blur',()=>keys.clear());
 return{inicio,step,draw,input,olhar,get altura(){return conduz?0:pessoa.y||0},get conduzindo(){return conduz},transportar(p){reiniciarPe();acoes.carga=fase===1;acoes.limpar();pessoa={...p};andamento.parar(p.angle);heading=p.angle;camera=heading+Math.PI;keys.clear()},get ativo(){return ativo}}
}
