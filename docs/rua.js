function criarRua(gl,pos,col,ruta,livre,gps,radio,blender,alturaMobilia,aoSair,servicoAtual=()=>null,distanciaAoVermelho=()=>Infinity,aguaEm=()=>false,taxiModelo=null,viaturasRegionais=()=>[],cidadao=()=>false,frotaExterna={}){
 const modelos=streetModels(gl,pos,col),ui=document.querySelector('#rua'),texto=ui.querySelector('[data-tarefa]'),leitura=ui.querySelector('[data-leitura]'),acao=ui.querySelector('[data-usar]'),carroBtn=ui.querySelector('[data-carro]');
 const compr=[0];for(let i=1;i<ruta.length;i++)compr.push(compr[i-1]+Math.hypot(ruta[i][0]-ruta[i-1][0],ruta[i][1]-ruta[i-1][1]));
 function ponto(d,side=0){let i=1;while(i<ruta.length-1&&compr[i]<d)i++;const [a,b]=[ruta[i-1],ruta[i]],len=compr[i]-compr[i-1],f=(d-compr[i-1])/len,sx=(b[0]-a[0])/len,sz=(b[1]-a[1])/len;
 return{x:a[0]+f*(b[0]-a[0])-side*sz,z:a[1]+f*(b[1]-a[1])+side*sx,angle:Math.atan2(sx,sz)}}
 const estacionadas=[];
 let conducaoLivre=false;
 const distancia=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 let ativo=false,conduz=false,fase=0,vel=0,seg=0,passo=0,heading=0,carro,pessoa,camera=0,pausa=false,seguro=0,dano=0,mensagem='',ate=0,tempoHud=0;
 const andamento=criarAndamento(),acoes=criarAcoesPe();
 const origem=ponto(4,4.0),destino=ponto(425,4.0),keys=new Set();
 const alvos=()=>fase===0?origem:destino;
 let vertical=0,apoiado=true,plataforma=null,recolha=null,entregue=null;
 let cena=null,artigoNaMao=null,artigoGuardado=null,pesoBagagem=0;
 let intro=null, moradia=null, acelerando=false;
 let inclinacao=0, cameraManual=0;
 const encomenda={desenhar:p=>modelos.parcel(p)};

 function arrumar(retirar=false){
  if(cena||conduz||!apoiado||(pessoa.y||0)>.19||distanciaCarro(pessoa,carro)>2)return;
  const artigo=retirar?artigoGuardado:artigoNaMao;
  if(!artigo)return;
  if(carro.tipo&&carro.tipo!=='car'){
   artigoGuardado=retirar?null:artigo;artigoNaMao=retirar?artigo:null;acoes.carga=retirar;
   if(retirar)hud();else entrarCabine();
   return
  }
  const tras=relativo(carro,0,-2.62),porta=relativo(carro,-1.62,-.09);
  const pode=(x,z)=>caminhavel(x,z,0);
  const caminho=caminhoCarro(pessoa,tras,carro,relativo,pode);
  if(!caminho||(!retirar&&!caminhoCarro(tras,porta,carro,relativo,pode))){dizer('Deixa espaço atrás e junto à porta do condutor.');return}
  cena={etapa:'aproximar',caminho,porta,retirar,artigo,t:0,oculto:false};
  pesoBagagem=retirar?1:0;soltar();acoes.limpar();hud()
 }
 function proxima(nome){cena.etapa=nome;cena.t=0}
 function seguir(dt){
  const alvo=cena.caminho[0];if(!alvo)return true;
  const dx=alvo.x-pessoa.x,dz=alvo.z-pessoa.z,d=Math.hypot(dx,dz),s=Math.min(d,dt*1.7);
  if(d>.001){
   const nx=pessoa.x+s*dx/d,nz=pessoa.z+s*dz/d;
   if(!caminhavel(nx,nz,0)){
    dizer('Passagem ocupada. Tenta novamente quando estiver livre.');
    carro.tampa=carro.porta=0;cena=null;acoes.pega=null;return false
   }
   pessoa.x=nx;pessoa.z=nz;pessoa.angle=Math.atan2(dx,dz);passo+=s*4.4;amplitudePasso=1
  }
  if(d<=s+.001)cena.caminho.shift();
  return !cena.caminho.length
 }
 function entrarCabine(){
  conduz=true;pessoa.y=0;plataforma=null;heading=carro.angle;soltar();
  radio.mostrar(ui.querySelector('.rua-job'));hud();frotaExterna.aoEntrar?.(carro)
 }
 function filmar(dt){
  const c=cena;
  const suavizar=t=>t*t*(3-2*t);
  const tempo=d=>suavizar(Math.min(1,c.t/d));
  c.t+=dt;
  const ideal=carro.angle-2.23;camera+=Math.atan2(Math.sin(ideal-camera),Math.cos(ideal-camera))*Math.min(1,dt*3);
  if(c.etapa==='aproximar'||c.etapa==='andar'){
   if(seguir(dt)){
    amplitudePasso=0;pessoa.angle=carro.angle+(c.etapa==='andar'?Math.PI/2:0);
    proxima(c.etapa==='andar'?'abrirPorta':'abrirMala')
   }
  }else if(c.etapa==='abrirMala'){
   carro.tampa=tempo(.75);if(c.t>=.75)proxima('transferir')
  }else if(c.etapa==='transferir'){
   const percurso=[8,10,11,12],tempoMao=Math.min(3,c.t/.48);
   const faseMao=c.retirar?3-tempoMao:tempoMao,i=Math.min(2,Math.floor(faseMao));
   pesoBagagem=0;acoes.pega={de:percurso[i],para:percurso[i+1],peso:suavizar(faseMao-i)};
   if(c.t>=1.44){
    pesoBagagem=c.retirar?0:1;
    artigoGuardado=c.retirar?null:c.artigo;artigoNaMao=c.retirar?c.artigo:null;acoes.carga=!!artigoNaMao;acoes.pega=null;proxima('fecharMala')
   }
  }else if(c.etapa==='fecharMala'){
   carro.tampa=1-tempo(.65);
   if(c.t>=.65){
    if(c.retirar){cena=null;andamento.parar(pessoa.angle);hud();return}
    const caminho=caminhoCarro(pessoa,c.porta,carro,relativo,(x,z)=>caminhavel(x,z,0));
    if(!caminho){cena=null;dizer('Carga guardada. Aproxima-te da porta.');return}
    c.caminho=caminho;proxima('andar')
   }
  }else if(c.etapa==='abrirPorta'){
   carro.porta=tempo(.7);if(c.t>=.7)proxima('sentar')
  }else if(c.etapa==='sentar'){
   const f=tempo(.85),p=relativo(carro,-1.62+1.23*f,-.09+.18*f);
   pessoa.x=p.x;pessoa.z=p.z;pessoa.angle=carro.angle+Math.PI/2*(1-f);
   acoes.pega={de:0,para:4,peso:f};if(c.t>=.85){c.oculto=true;acoes.pega=null;proxima('fecharPorta')}
  }else{
   carro.porta=1-tempo(.6);
   if(c.t>=.6){cena=null;entrarCabine()}
  }
 }
 function desenharCarga(mao){
  const c=cena;
  if(!caixaPresa()&&!artigoGuardado&&!c)return;
  const pega=mao||[0,.99,.34],a=relativo(pessoa,pega[0],pega[2]);
  a.y=(pessoa.y||0)+Math.max(0,pega[1]-alturaPega);
  const b=relativo(carro,0,-1.87);b.y=.678;
  const f=c?pesoBagagem:artigoGuardado?1:0;
  if(f===1&&!carro.tampa)return;
  (artigoGuardado||c?.artigo||artigoNaMao||encomenda).desenhar({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,
   y:a.y+(b.y-a.y)*f,angle:f>.5?carro.angle:pessoa.angle})
 }
 const particulas=[];let tempoFumo=0;
 function motor(dt){
  for(let i=particulas.length-1;i>=0;i--){
   const p=particulas[i];p.t+=dt;if(p.t>=p.vida){particulas.splice(i,1);continue}
   p.x+=dt*p.dx;p.z+=dt*p.dz;p.y+=dt*(.24+p.t*.21)
  }
  tempoFumo-=dt;if(tempoFumo>0)return;tempoFumo=.085;
  const ativos=frota.map(v=>[posicao(v),v.vel]);
  if(conduz)ativos.push([carro,vel]);
  const serv=servicoAtual();if(serv)ativos.push([serv,3]);
  for(const [p,v] of ativos){
   if(p.giro||p.virado||distancia(p,conduz?carro:pessoa)>65)continue;
   const b=relativo(p,.62,-dimensoesCarro(p)[1]-.08),j=Math.random()-.5;
   particulas.push({...b,y:.68,t:0,vida:.76+Math.random()*.42,dx:-Math.sin(p.angle)*(.7+Math.abs(v)*.09)+j*.34,dz:-Math.cos(p.angle)*(.7+Math.abs(v)*.09)+j*.2})
  }
 }

 let nadando=false,mergulhar=false,profundidade=0,ar=0,resgate=null;
 function reiniciarPe(){
  nadando=mergulhar=false;acoes.nado=false;profundidade=ar=0;resgate=null;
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
  for(const v of [carro,...estacionadas.filter(visivelRede),...frotaVisivel(),servicoAtual(),...viaturasRegionais(),...frotaExterna.bloqueios?.({x,z})??[]].filter(Boolean)){
   const p=v.d===undefined?v:posicao(v),[lado,frente]=local(p,x,z);
   const [largura,comprimento,altura]=dimensoesCarro(p),bus=altura>2;
   if(Math.abs(lado)>largura||Math.abs(frente)>comprimento)continue;
   const teto=p.virado||p.giro?altura:bus?altura:.87+.69*Math.min(1,Math.max(0,(1.08-frente)/.75),Math.max(0,(frente+1.52)/.7));
   if(teto>y){y=teto;veiculo=v}
  }
  if(!conducaoLivre&&fase===0&&!recolha){const [u,v]=local(origem,x,z);if(Math.abs(u)<.31&&Math.abs(v)<.25)y=Math.max(y,.46)}
  return {y,veiculo}
 }
 function caminhavel(x,z,y){
  if(aguaEm(x,z))return true;
  if(superficie(x,z).y>(nadando?0:y)+.19)return false;
  // A capsule needs clearance on both sides, including at a bumper or a corner.
  for(const [dx,dz] of [[.23,0],[-.23,0],[0,.23],[0,-.23]]){
   const b=superficie(x+dx,z+dz);
   if(b.veiculo&&b.y>y+.19)return false
  }
  return true
 }
 function separarPe(){
  for(const p of [...estacionadas.filter(visivelRede),...frotaVisivel().map(posicao),servicoAtual(),...viaturasRegionais()].filter(Boolean)){
   const [u,v]=local(p,pessoa.x,pessoa.z),[w,l]=dimensoesCarro(p);
   if(Math.abs(u)>=w+.22||Math.abs(v)>=l+.22||(pessoa.y||0)>=superficie(pessoa.x,pessoa.z).y-.19)continue;
   const lados=[[Math.sign(u||1)*(w+.25),v],[u,Math.sign(v||1)*(l+.25)]];
   lados.sort((a,b)=>Math.hypot(a[0]-u,a[1]-v)-Math.hypot(b[0]-u,b[1]-v));
   for(const [a,b] of lados){const saida=relativo(p,a,b);
    if(caminhavel(saida.x,saida.z,pessoa.y||0)){pessoa.x=saida.x;pessoa.z=saida.z;break}}
  }
 }
 function gesto(code){
  if(nadando){if(code==='KeyC')mergulhar=!mergulhar;if(code==='Space')mergulhar=false;return}
  if(cena||recolha||!apoiado||(acoes.carga&&code!=='Space'))return;
  if(code==='KeyH'){
   const jogador=pessoa;
   const pode=()=>ativo&&pessoa===jogador&&!pausa&&!conduz&&!intro&&!cena&&!recolha&&!nadando&&apoiado&&!acoes.carga&&andamento.velocidade<.2&&!document.querySelector('dialog[open]');
   if(pode())void fazerCapoeira(acoes,blender?.morador,pode,()=>dizer('Não foi possível carregar a capoeira. Tenta novamente.'));
   return
  }
  acoes.tecla(code);
  if(code==='Space'){vertical=6.6;apoiado=false;plataforma=null}
 }
 function moverVertical(dt){
  if(aguaEm(pessoa.x,pessoa.z)){
   nadando=true;acoes.nado=true;apoiado=false;plataforma=null;vertical=0;acoes.agachado=false;acoes.salto=acoes.capoeira=-1;
   profundidade=Math.max(0,Math.min(3.2,profundidade+(mergulhar?.92:-1.6)*dt));
   pessoa.y=-1.98-profundidade+.075*Math.sin(roda*2.7);
   ar=Math.max(0,ar+(profundidade>.36?1:-3)*dt);
   if(ar>=configuracaoCidade.mundo.folego){
    const seguro=resgate||ponto(2,3.8);Object.assign(pessoa,seguro,{y:0});andamento.parar(pessoa.angle);
    reiniciarPe();acoes.carga=!!artigoNaMao;acoes.nado=false;dizer('Afogaste-te. Regressaste à margem.')
   }
   return
  }
  if(nadando){pessoa.y=0;apoiado=true;nadando=mergulhar=acoes.nado=false;ar=profundidade=0}
  const base=superficie(pessoa.x,pessoa.z);
  if(apoiado&&base.y===0)resgate={...pessoa};
  const y=pessoa.y||0;
  if(apoiado&&base.y<y-.19)apoiado=false;
  if(!apoiado){vertical-=11.5*dt;pessoa.y=y+vertical*dt}
  if(Number.isFinite(base.y)&&((apoiado&&base.y<=y+.19)||(vertical<=0&&pessoa.y<=base.y&&y>=base.y-.19))){
   pessoa.y=base.y;vertical=0;apoiado=true;plataforma=base.veiculo;acoes.salto=-1
  }
 }
 function definirCasa(){
  if(moradia)return moradia;
  for(const d of [33,52,68,92,115,142])for(const lado of [9,-9,12,-12]){
   const base=ponto(d,lado);base.angle+=Math.sign(lado)*Math.PI/2;
   const porta=relativo(base,0,2.1),saida=relativo(base,0,4.0);
   if([porta,saida,...[-3.1,3.1].flatMap(x=>[-2.2,2.2].map(z=>relativo(base,x,z)))].every(p=>livre(p.x,p.z))){
    moradia={base,porta,saida};return moradia;
   }
  }
  return null;
 }
 function inicio(){
  if(carro?.tipo)estacionadas.push(carro);
  conducaoLivre=false;reiniciarPe();entregue=null;cena=null;artigoNaMao=artigoGuardado=null;pesoBagagem=0;particulas.length=0;
  acoes.limpar();radio.ocultar();ativo=true;fase=0;conduz=false;vel=seg=passo=dano=0;pausa=false;seguro=0;ate=0;tempoHud=0;soltar();corrida.parar();inclinacao=cameraManual=0;carro=ponto(14,1.3);
  const casa=definirCasa();
  pessoa=casa?{...casa.porta,y:.185}:ponto(2,3.8);
  intro=casa?{destino:casa.saida,tempo:0}:null;
  if(casa)dizer('Casa da Marginal · Sai para a rua.');
  heading=pessoa.angle;andamento.parar(heading);camera=heading+(casa?Math.PI*.42:Math.PI);ui.hidden=false;hud()
 }
 function dizer(s){mensagem=s;ate=performance.now()+2400}
 function usar(){
  if(!ativo||pausa||cena||conducaoLivre)return;
  if(!conduz&&artigoGuardado){arrumar(true);return}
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
  if(fase===0){fase=1;artigoNaMao=encomenda;acoes.carga=true;dizer('Encomenda recolhida.')}
  else{fase=2;artigoNaMao=null;acoes.carga=false;entregue={...alvo,angle:r.angle};
   const old=Number(localStorage.getItem('lc.rua.melhor'));if(!old||seg<old)localStorage.setItem('lc.rua.melhor',seg.toFixed(1));dizer('Entrega concluída.')}
  recolha=null;acoes.pega=null;hud()
 }
 function distanciaCarro(pe,p){
  const [lado,frente]=local(p,pe.x,pe.z),[largura,comprimento]=dimensoesCarro(p);
  return Math.hypot(Math.max(0,Math.abs(lado)-largura),Math.max(0,Math.abs(frente)-comprimento))
 }
 function aoPe(pe){
  const opcoes=[
   ...estacionadas.filter(visivelRede).map(p=>({p,local:true})),
   ...frotaVisivel().map(v=>({p:posicao(v),trafego:v})),
   ...viaturasRegionais().map(p=>({p,regional:true}))
  ];
  if(carro)opcoes.unshift({p:carro});
  const servico=frotaExterna.servico?.();if(servico)opcoes.push({p:servico,servico:true});
  let maisPerto=null,dist=2;
  for(const item of opcoes){
   const d=distanciaCarro(pe,item.p);
   if(d<(maisPerto?dist:item.p===viaturaEntrada?2.8:dist)&&!item.p.giro&&!item.p.avariada){dist=d;maisPerto=item}
  }
  return maisPerto
 }
 function nomeViatura(p){
  return p?.tipo==='autocarro'?'autocarro':p?.tipo==='taxi'?'táxi':'carro'
 }
 function tomar(item){
  if(item.p===carro)return true;
  if(item.regional&&!frotaExterna.retirarRegional?.(item.p.idViatura))return false;
  if(item.servico&&!frotaExterna.retirarServico?.())return false;
  if(item.trafego)frota.splice(frota.indexOf(item.trafego),1);
  if(item.local)estacionadas.splice(estacionadas.indexOf(item.p),1);
  if(carro)estacionadas.push(carro);
  carro=item.p;vel=seguro=0;return true
 }
 function entrar(){
  if(!ativo||pausa||recolha||cena||!apoiado||nadando||(!conduz&&(pessoa.y||0)>.25))return;
  const item=conduz?{p:carro}:aoPe(pessoa);
  if(!item){dizer('Aproxima-te de uma viatura.');return}
  if(item.p.giro)return;
  if(!conduz&&artigoGuardado&&item.p!==carro){dizer('Retira a encomenda do carro atual antes de trocar.');return}
  if(!tomar(item))return;
  if(carro.virado){
   carro.virado=false;carro.rolagem=carro.elevacao=vel=0;hud();return
  }
  if(!conduz){
   if(artigoNaMao){arrumar();return}
   intro=null;acoes.limpar();camera=carro.angle+Math.PI;entrarCabine();return
  }
  if(Math.abs(vel)>1){dizer('Trava antes de sair.');return}
  const [largura]=dimensoesCarro(carro);
  let saida;
  for(const lado of [-1,1,-1.7,1.7]){
   const p=relativo(carro,Math.sign(lado)*largura+lado*.62,0);
   if(!aguaEm(p.x,p.z)&&caminhavel(p.x,p.z,0)&&!frotaExterna.bloqueiaPeao?.(p,p)){saida=p;break}
  }
  if(!saida){dizer('Estaciona com espaço junto à porta.');return}
  pessoa=saida;andamento.parar(carro.angle);conduz=false;vel=0;radio.ocultar();soltar();
  if(conducaoLivre){
   estacionadas.push(carro);carro=null;suspender();frotaExterna.aoSair?.(saida);return
  }
  hud()
 }
 let viaturaEntrada=null;
 function disponibilizar(pe,via){
  if(viaturaEntrada&&estacionadas.includes(viaturaEntrada))estacionadas.splice(estacionadas.indexOf(viaturaEntrada),1);
  viaturaEntrada=null;
  const direcao=via?.angle??pe.angle;
  const obstaculos=[...estacionadas,...frotaVisivel().map(posicao),...viaturasRegionais(),...frotaExterna.bloqueios?.(pe)??[],...peoes().filter(p=>!frotaExterna.mortoNpc?.(p.id)),...frotaExterna.peoes?.(pe)??[],servicoAtual(),carro].filter(Boolean);
  for(const dist of [3.4,3.8,4.2])for(let i=0;i<8;i++){
   const rumo=direcao+i*Math.PI/4,angle=i%2?direcao:rumo;
   const novo={x:pe.x+dist*Math.cos(rumo),z:pe.z+dist*Math.sin(rumo),angle,tipo:'sedan',cor:[.16,.31,.40]};
   const [w,l]=dimensoesCarro(novo);
   if(distanciaCarro(pe,novo)<2.8&&
     [-w,0,w].every(lado=>[-l,0,l].every(frente=>{const p=relativo(novo,lado,frente);return livre(p.x,p.z)}))&&
     !obstaculos.some(p=>tocaCarros(novo,p))){
    estacionadas.push(novo);viaturaEntrada=novo;return true
   }
  }
  return false
 }
 function entrarLivre(pe){
  if(ativo)return false;
  const item=aoPe(pe);
  if(!item||!tomar(item))return false;
  reiniciarPe();acoes.limpar();conducaoLivre=true;ativo=true;pausa=false;seguro=ate=0;intro=cena=null;
  artigoNaMao=artigoGuardado=recolha=entregue=null;inclinacao=cameraManual=0;
  pessoa={...pe,y:0};camera=carro.angle+Math.PI;ui.hidden=false;
  carro.virado=false;carro.rolagem=carro.elevacao=0;
  entrarCabine();return true
 }
 const joystick=criarJoystick(ui.querySelector('[data-joystick]'),()=>conduz);
 const pedais=ligarPedais(ui.querySelectorAll('[data-pedal]'));
 const toquePe=ui.querySelector('[data-acoes-pe]'),toqueCarro=ui.querySelector('[data-pedais]');
 const botaoCorrida=ui.querySelector('[data-correr]'),corrida=criarCorrida(botaoCorrida);
 const agachar=toquePe.querySelector('[data-gesto="KeyC"]'),saltar=toquePe.querySelector('[data-gesto="Space"]');
 const botoesCapoeira=[...ui.querySelectorAll('[data-gesto="KeyH"]')];
 function soltar(){
  keys.clear();joystick.parar();pedais.clear()
 }
 function hud(){
  ui.querySelector("[data-gestos]").hidden=conduz;
  toquePe.hidden=conduz;toqueCarro.hidden=!conduz;
  botaoCorrida.hidden=conduz||nadando;
  if(botaoCorrida.hidden&&corrida.ativa())corrida.parar();
  const p=conduz?carro:pessoa,d=Math.round(distancia(p,alvos()));
  texto.hidden=acao.hidden=mapa.hidden=conducaoLivre;
  ui.querySelector('.rua-job h2').textContent=conducaoLivre?'Condução livre':'Entrega na Marginal';
  texto.textContent=fase===2?'Entrega concluída':fase===0?'Recolhe a encomenda junto à berma':'Entrega a encomenda no ponto amarelo';
  leitura.textContent=performance.now()<ate?mensagem:conducaoLivre?Math.round(Math.abs(vel)*3.6)+' km/h':fase===2?'Tempo '+seg.toFixed(1)+' s · Recorde '+Number(localStorage.getItem('lc.rua.melhor')).toFixed(1)+' s':(conduz?Math.round(Math.abs(vel)*3.6)+' km/h · ':'A pé · ')+d+' m até ao destino';
  acao.textContent=fase===2?'Repetir':fase===0?'E · Recolher':'E · Entregar';acao.disabled=fase!==2&&(conduz||d>3.2);
  if(artigoGuardado&&!conduz){acao.textContent='E · Retirar da bagageira';acao.disabled=distanciaCarro(pessoa,carro)>2}
  const proxima=conduz?carro:aoPe(pessoa)?.p,nome=nomeViatura(proxima);
  carroBtn.textContent=proxima?.virado?'F · Endireitar '+nome:!conduz&&artigoNaMao?
   (proxima?.tipo&&proxima.tipo!=='car'?'F · Guardar e entrar':'F · Abrir porta-malas'):
   conduz?'F · Sair do '+nome:'F · Entrar no '+nome;
  carroBtn.disabled=!!proxima?.giro||(conduz?Math.abs(vel)>1:!proxima||!apoiado||(pessoa.y||0)>.25);
  if(cena){acao.disabled=carroBtn.disabled=true;leitura.textContent=cena.retirar?'A retirar a carga…':'A guardar a carga e entrar no carro…'}
  ui.querySelector('[data-comandos]').textContent=conduz?'W/S acelerar e travar · A/D virar · Espaço travão de mão':'WASD mover · Shift correr · G acenar · C agachar/levantar · Espaço saltar';
  if(nadando){
   leitura.textContent=profundidade>.36?'Oxigénio · '+Math.ceil(configuracaoCidade.mundo.folego-ar)+' s':'A nadar à superfície';
   ui.querySelector('[data-comandos]').textContent='WASD nadar · C mergulhar · Espaço subir';acao.disabled=carroBtn.disabled=true
  }
  if(modoToque.matches){
   acao.textContent=acao.textContent.replace('E · ','');
   carroBtn.textContent=carroBtn.textContent.replace('F · ','');
   agachar.textContent=nadando?'Mergulhar':acoes.agachado?'Levantar':'Agachar';
   agachar.setAttribute('aria-pressed',String(nadando?profundidade>.36:acoes.agachado));
   saltar.textContent=nadando?'Subir':'Saltar';
  }
  for(const botao of botoesCapoeira){
   botao.hidden=nadando||acoes.carga||!blender?.morador?.carregarCapoeira;
   botao.textContent=acoes.capoeiraCarregando?'A carregar…':'Capoeira';
   botao.disabled=acoes.capoeiraCarregando||acoes.capoeira>=0||!apoiado;
  }
  ui.querySelector('[data-pausar]').textContent=pausa?'Continuar':'Pausa'
 }
 function input(e,on){if(!ativo)return false;
  if(gps.aberto){soltar();return true}
  if(!conduz&&!pausa&&['KeyG','KeyC','KeyH','Space'].includes(e.code)){
   e.preventDefault();if(on&&!e.repeat)gesto(e.code);return true
  }
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyF','KeyE','Escape'].includes(e.code)){
   e.preventDefault();if(on){if(!e.repeat){if(e.code==='KeyF')entrar();if(e.code==='KeyE')usar();if(e.code==='Escape')pausar()}keys.add(e.code)}else keys.delete(e.code)
  }return true
 }
 function pausar(){pausa=!pausa;soltar();hud()}
 function olhar(dx,dy=0){
  if(pausa||cena||(!dx&&!dy))return;
  camera-=dx*.006;
  inclinacao=Math.max(-.09,Math.min(.57,inclinacao+dy*.004));
  if(conduz)cameraManual=1.6;
 }
 function recentrar(){camera=(conduz?carro.angle:pessoa.angle)+Math.PI;inclinacao=cameraManual=0}
 let roda=0,amplitudePasso=0;
 function step(dt,comando){
  const k=(a,b)=>keys.has(a)||keys.has(b)||pedais.has(a);
  const acelerar=Math.max(Number(k('KeyW','ArrowUp')),conduz?comando.acelerar:0);
  const travar=Math.max(Number(k('KeyS','ArrowDown')),conduz?comando.travar:0);
  const frenteTecla=acelerar-travar;
  const ladoTecla=Number(k('KeyD','ArrowRight'))-Number(k('KeyA','ArrowLeft'));
  const dx=joystick.x||comando.x,dy=joystick.y||comando.y;
  const forward=conduz?frenteTecla:frenteTecla||-dy,side=ladoTecla||dx;
  const analogico=!frenteTecla&&!ladoTecla;
  const intensidade=analogico?Math.min(1,Math.hypot(dx,dy)):1;
  acelerando=conduz&&forward>0&&dt>0;
  if(gps.aberto){soltar()}else if(!pausa&&dt>0){
   const transporte=plataforma?.d!==undefined?posicao(plataforma):null;
   if(transporte){
    const novo=posicao(plataforma);
    if(distancia(novo,transporte)<5){
     const [u,v]=local(transporte,pessoa.x,pessoa.z),dest=relativo(novo,u,v);
     if(Number.isFinite(alturaMobilia(dest.x,dest.z))){pessoa.x=dest.x;pessoa.z=dest.z}
    }else{plataforma=null;apoiado=false}
   }
   roda+=dt;seguro=Math.max(0,seguro-dt);if(!conducaoLivre&&fase===1)seg+=dt;
   if(configuracaoCidade.mundo?.fumo!==false)motor(dt);
   const [largura,comprimento]=dimensoesCarro(carro);
   const pisoLivre=p=>[-comprimento+.06,0,comprimento-.06].every(frente=>[-largura+.06,0,largura-.06].every(lado=>{
    const ponto=relativo(p,lado,frente);return livre(ponto.x,ponto.z)
   }));
   if(carro.giro){
    const g=carro.giro,deslizar=(g.recuo||0)*(1-g.t)*dt;
    const nx=carro.x+Math.sin(carro.angle)*deslizar,nz=carro.z+Math.cos(carro.angle)*deslizar;
    const novo={...carro,x:nx,z:nz};
    if(pisoLivre(novo)&&![...estacionadas,...viaturasRegionais(),...frotaExterna.bloqueios?.(novo)??[],servicoAtual()].some(p=>p&&tocaCarros(novo,p))&&!frotaVisivel().some(v=>tocaCarros(novo,posicao(v)))){carro.x=nx;carro.z=nz}
    avancarCapotamento(carro,dt)
   }
   if(cena){filmar(dt)}else if(conduz&&!carro.giro&&!carro.virado){const old=vel;
    vel+=forward*(forward<0&&vel>0?14:7)*dt;
    vel=Math.sign(vel)*Math.max(0,Math.abs(vel)-(keys.has('Space')||comando.mao?23:forward?.7:2.5)*dt);vel=Math.max(-4,Math.min(25,vel));
    const a=carro.angle-side*Math.sign(vel)*Math.min(1.6,Math.abs(vel)*.28)*dt,s=Math.sin(a),c=Math.cos(a),nx=carro.x+s*vel*dt,nz=carro.z+c*vel*dt;
    const obstaculos=[...estacionadas.filter(visivelRede),...viaturasRegionais(),...frotaExterna.bloqueios?.(carro)??[],servicoAtual()].filter(Boolean),amostras=Math.max(1,Math.ceil(Math.abs(vel)*dt/.23));
    let passavel=true,colidido=null,impactoServico=false;
    for(let i=1;i<=amostras;i++){
     const f=i/amostras,teste={tipo:carro.tipo,x:carro.x+(nx-carro.x)*f,z:carro.z+(nz-carro.z)*f,angle:carro.angle+(a-carro.angle)*f};
     passavel=pisoLivre(teste);
     colidido=frotaVisivel().find(v=>bloqueiaViatura(carro,teste,posicao(v)));
     impactoServico=obstaculos.some(v=>bloqueiaViatura(carro,teste,v));
     if(!passavel||colidido||impactoServico)break
    }
    const avancou=passavel&&!colidido&&!impactoServico;
    if(avancou){
     carro.x=nx;carro.z=nz;carro.angle=a
    }else{
     let impacto=Math.abs(old),lado=side||1;
     if(colidido){const outro=posicao(colidido);
      impacto=Math.hypot(old*s-colidido.vel*Math.sin(outro.angle),old*c-colidido.vel*Math.cos(outro.angle));
      lado=local(carro,outro.x,outro.z)[0];colidido.espera=1.3;colidido.vel=0;
      if(!colidido.virado&&colidido.tipo!=='autocarro')iniciarCapotamento(colidido,impacto,-lado)
     }
     vel=impacto>3?-old*.16:0;
     if(!seguro&&impacto>4){seguro=1.3;dano++;iniciarCapotamento(carro,impacto,lado);if(carro.giro){carro.giro.recuo=-old*.16;vel=0}dizer(carro.giro?'O carro capotou.':'Colisão · recua para recuperar.')}
    }
    animarPneus(carro,avancou?vel*dt:0,estercoDoComando(side,vel),dt);
    cameraManual=Math.max(0,cameraManual-dt);
    if(!cameraManual){
     const ideal=carro.angle+Math.PI;camera+=Math.atan2(Math.sin(ideal-camera),Math.cos(ideal-camera))*Math.min(1,dt*5);
     inclinacao*=Math.max(0,1-dt*4);
    }
   }else if(intro){
    const {destino}=intro,dx=destino.x-pessoa.x,dz=destino.z-pessoa.z,d=Math.hypot(dx,dz);
    if(d<.07||side||forward||intro.tempo>2.5){intro=null;amplitudePasso=0;andamento.parar(pessoa.angle)}
    else{
     intro.tempo+=dt;
     const mover=Math.min(d,dt*1.35);
     pessoa.x+=mover*dx/d;pessoa.z+=mover*dz/d;
     const piso=alturaMobilia(pessoa.x,pessoa.z);
     if(Number.isFinite(piso))pessoa.y+=(piso-pessoa.y)*Math.min(1,dt*11);
     passo+=mover*4.4;amplitudePasso=1;
    }
   }else if(recolha){manusear(dt)}else if(!conduz){
    separarPe();
    acoes.avancar(dt,!!(side||forward));
    const c=Math.cos(camera),s=Math.sin(camera);
    andamento.avancar(pessoa,acoes.soco>=0?0:side*c-forward*s,acoes.soco>=0?0:-side*s-forward*c,k('ShiftLeft','ShiftRight')||corrida.ativa(),dt,
     (x,z)=>caminhavel(x,z,pessoa.y||0)&&!frotaExterna.bloqueiaPeao?.(pessoa,{x,z}),acoes.agachado,intensidade,analogico);
    moverVertical(dt);pessoa.angle=andamento.rumo;passo=andamento.fase;amplitudePasso=Math.min(1,andamento.velocidade);

   }
  }
  tempoHud-=dt;if(tempoHud<=0){hud();tempoHud=.1}
  const p=cena?{x:(carro.x+pessoa.x)/2,z:(carro.z+pessoa.z)/2}:conduz?carro:pessoa;return{x:p.x,z:p.z,yaw:camera,pitch:cena?.30:(conduz?.20:.155)+inclinacao,h:cena?6.6:conduz?8.5:5.8}
 }
 const percurso=compr.at(-1),paragem=30;
 const frotaBase=[
  {d:28,sentido:1,tipo:'autocarro'}, {d:78,sentido:-1,tipo:'taxi'},
  {d:145,sentido:1,tipo:'taxi'}, {d:215,sentido:1,tipo:'taxi'},
  {d:285,sentido:-1,tipo:'taxi'}, {d:350,sentido:-1,tipo:'autocarro'},
  {d:435,sentido:1,tipo:'car'}, {d:505,sentido:-1,tipo:'taxi'},
  {d:600,sentido:-1,tipo:'car'}, {d:680,sentido:1,tipo:'taxi'},
  {d:760,sentido:-1,tipo:'taxi'}, {d:835,sentido:1,tipo:'car'}
 ];
 const lugaresExtra=[53,112,180,250,315,395,470,555,640,720,795]
  .map((d,i)=>({d,sentido:i%2?1:-1,tipo:i%3===0?'car':'taxi'})).filter(v=>v.d<percurso-8);
 const frota=[...frotaBase,...lugaresExtra].slice(0,Math.ceil(configuracaoCidade.veiculos*1.65)).map(v=>({...v,inicio:v.d,vel:4,espera:0,atendeu:false}));
 function visivelRede(p){return !frotaExterna.ocupada?.(p.origemRede)}
 function frotaVisivel(){return frota.filter(v=>!frotaExterna.ocupada?.("marginal:"+v.inicio))}
 function posicao(v){
  if(v.viragem!==undefined){
   const p=ponto(v.d),a=v.viragem*Math.PI,c=Math.cos(p.angle),s=Math.sin(p.angle);
   const l=v.sentido*1.72*Math.cos(a),f=v.sentido*1.72*Math.sin(a);
   return {...p,x:p.x-l*c+f*s,z:p.z+l*s+f*c,
    angle:Math.atan2(v.sentido*(Math.cos(a)*s+Math.sin(a)*c),v.sentido*(Math.cos(a)*c-Math.sin(a)*s)),tipo:v.tipo,origemRede:"marginal:"+v.inicio,rodagem:v.rodagem,esterco:v.esterco};
  }
  const p=ponto(v.d,v.sentido*1.72);
  if(v.sentido<0)p.angle+=Math.PI;
  return {...p,tipo:v.tipo,origemRede:"marginal:"+v.inicio,rolagem:v.rolagem,elevacao:v.elevacao,giro:v.giro,virado:v.virado,rodagem:v.rodagem,esterco:v.esterco}
 }
 function moverTrafego(dt,observador){
  const ativa=frotaVisivel(),anterior=ativa.map(v=>v.d);
  const externos=[...viaturasRegionais(),...frotaExterna.bloqueios?.(observador)??[],servicoAtual()].filter(Boolean);
  for(const [i,v] of ativa.entries()){
   if(v.giro){avancarCapotamento(v,dt);continue}
   if(v.virado)continue;
   if(v.espera>0){v.espera=Math.max(0,v.espera-dt);animarPneus(v,0,0,dt);continue}
   if(v.viragem!==undefined){
    const anterior=v.viragem,poseAnterior=posicao(v);
    v.viragem=Math.min(1,anterior+dt*.52);
    const p=posicao(v);
    if((carro&&ativo&&tocaCarros(p,carro))||estacionadas.some(o=>tocaCarros(p,o))||ativa.some(o=>o!==v&&tocaCarros(p,posicao(o)))||externos.some(o=>tocaCarros(p,o))){
     v.viragem=anterior;animarPneus(v,0,0,dt);continue;
    }
    pneusDoTrajeto(v,poseAnterior,p,dt);
    if(v.viragem===1){delete v.viragem;v.sentido*=-1;v.atendeu=false;v.vel=2;}
    continue;
   }
   let espaco=Infinity;
   for(const [j,outro] of ativa.entries()){
    if(i===j||outro.sentido!==v.sentido)continue;
    const frente=(anterior[j]-v.d)*v.sentido;
    if(frente<=0)continue;
    espaco=Math.min(espaco,Math.max(0,frente-(outro.tipo==='autocarro'?3.45:2.3)-(v.tipo==='autocarro'?3.45:2.3)-1.4))
   }
   const pos=posicao(v),dirX=Math.sin(pos.angle),dirZ=Math.cos(pos.angle);
   espaco=Math.min(espaco,Math.max(0,distanciaAoVermelho(pos)-(v.tipo==='autocarro'?3.45:2.3)-.8));
   let espacoPeao=Infinity;
   for(const obst of (ativo?(conduz?[carro]:[pessoa,carro]):[observador]).filter(Boolean)){
    const dx=obst.x-pos.x,dz=obst.z-pos.z,frente=dx*dirX+dz*dirZ;
    if(!(obst===pessoa&&plataforma===v)&&frente>0&&Math.abs(dx*dirZ-dz*dirX)<(obst===carro?1.95:1.45)){
     const folga=Math.max(0,frente-(v.tipo==='autocarro'?3.45:2.3)-(obst===carro?2.45:.65));
     if(obst===carro)espaco=Math.min(espaco,folga);
     else espacoPeao=folga;
    }
   }
   const parar=v.tipo==='autocarro'&&v.sentido===1&&!v.atendeu&&v.d<=paragem;
   const limite=parar?Math.min(espaco,paragem-v.d):espaco;
   const alvo=Math.min(v.tipo==='autocarro'?7:9,Math.sqrt(6*Math.min(limite,espacoPeao)));
   v.vel+=Math.max(-5*dt,Math.min(2*dt,alvo-v.vel));
   const anteriorD=v.d;
   v.d=Math.max(0,Math.min(percurso,v.d+v.sentido*Math.min(limite,v.vel*dt)));
   const proximo=posicao(v);
   if((carro&&ativo&&tocaCarros(proximo,carro))||estacionadas.some(o=>tocaCarros(proximo,o))||ativa.some(o=>o!==v&&tocaCarros(proximo,posicao(o)))||externos.some(p=>tocaCarros(proximo,p))){
    v.d=anteriorD;v.vel=0;animarPneus(v,0,0,dt);continue
   }
   if(parar&&paragem-v.d<.08){v.d=paragem;v.vel=0;v.espera=5;v.atendeu=true}
   pneusDoTrajeto(v,pos,posicao(v),dt);
   if(dt>0)frotaExterna.aoMoverViatura?.(pos,proximo,distancia(pos,proximo)/dt);
   if((v.sentido<0&&v.d===0)||(v.sentido>0&&v.d===percurso))v.viragem=0;
  }
 }
 const alturaPega=.399;
 function caixaPresa(){
  return fase===0?recolha?.t>=.5:fase===1&&!artigoGuardado&&!(recolha?.t>=.5)
 }
 function desenharViatura(p){
  if(!p.tipo&&blender){(blender.carroJogador??blender.sedan)(p);modelos.shadow(p,1.08,2.38)}
  else if(p.tipo==='autocarro')modelos.autocarro(p);
  else if(p.tipo==='taxi'&&taxiModelo)taxiModelo(p);
  else if(p.tipo==='taxi')modelos.taxi(p);
  else if(p.tipo&&p.tipo!=='car')modelos.servico(p,p.tipo);
  else modelos.car(p,p.cor||(p.tipo?[.13,.19,.23]:undefined));
  if(!p.tipo||p.tipo==='car')modelos.painels(p);
  modelos.flush();
  if(p.tipo==='autocarro')frotaExterna.bannerAutocarro?.(p)
 }
 function draw(passageiro=false,ocultarJogador=false,rumoMira=undefined,apoiarRifle){
  const carroVisivel=!conduz||!ocultarJogador;
  const pessoaVisivel=!conduz&&!passageiro&&!cena?.oculto&&!ocultarJogador;
  if(carroVisivel){desenharViatura(carro);modelos.escape(carro)}
  if(blender){
   if(pessoaVisivel){
    const morte=frotaExterna.morte?.()??-1,caida=frotaExterna.caida?.();
    const pose={...pessoa,angle:rumoMira??pessoa.angle,caida};
    const mirando=rumoMira!==undefined;
    const mao=blender.morador(pose,passo,caida||morte>=0?0:amplitudePasso,andamento.corrida,roda,false,
     {...acoes,morte,arma:!mirando&&frotaExterna.armado?.(),carga:mirando||acoes.carga},frotaExterna.visual?.());
    if(mirando)apoiarRifle?.(pose,mao);
    modelos.shadow({...pessoa,y:Math.min(pessoa.y||0,superficie(pessoa.x,pessoa.z).y)},.32,.24);
    if(morte<0)desenharCarga(mao)
   }
  }else{
   if(pessoaVisivel){modelos.person(pessoa,passo,[.13,.37,.31],false,acoes.soco);desenharCarga(null)}
  }
  if(!conducaoLivre){
   if(fase===0&&!caixaPresa())modelos.parcel(recolha?.perto?{...origem,angle:recolha.angle}:origem);
   if(entregue||(fase===1&&recolha?.t>=.5))modelos.parcel(entregue||{...destino,angle:recolha.angle});
   if(fase!==2)modelos.beacon(alvos(),roda);
   const destinatario={...destino,x:destino.x+1.15};
   if(cidadao(destinatario,0,1,false))modelos.shadow(destinatario,.30,.23);
   else modelos.person(destinatario,0,[.48,.21,.10]);
  }
  modelos.flush();modelos.desenharVapor(particulas)
 }
 let tempoMundo=0;
 let peoesMarginal=[];
 const percursoPeoes=new Map();
 function vida(dt,c){
  tempoMundo+=dt;moverTrafego(dt,c);
  const veiculos=[...frotaVisivel().map(posicao),...estacionadas.filter(visivelRede),carro,servicoAtual(),...viaturasRegionais(),...frotaExterna.bloqueios?.(c)??[]].filter(Boolean);
  const externos=frotaExterna.peoes?.(c)??[];
  const anteriores=new Map(peoesMarginal.map(p=>[p.id,p]));
  peoesMarginal=[];
  for(let i=0;i<configuracaoCidade.peoes;i++){
   const id='marginal:'+i,f=tempoMundo*.093+i,p=ponto(19+i*67+15*Math.sin(f),5.2);
   if(Math.cos(f)<0)p.angle+=Math.PI;
   const base={...p,id,tipo:'peao',variante:i};
   const anterior=anteriores.get(id);
   if(frotaExterna.mortoNpc?.(id)){peoesMarginal.push(anterior??base);continue}
   const origem=anterior??base,referencia=percursoPeoes.get(id)??base;
   percursoPeoes.set(id,base);
   const corpos=[...peoesMarginal,...anteriores.values()].filter(n=>n.id!==id&&!frotaExterna.mortoNpc?.(n.id));
   const bloqueios=[...veiculos,...externos,...corpos];
   const destino={...base,x:origem.x+base.x-referencia.x+(referencia.x-origem.x)*Math.min(1,dt*.8),
    z:origem.z+base.z-referencia.z+(referencia.z-origem.z)*Math.min(1,dt*.8)};
   const candidato=peaoLivre(origem,destino,bloqueios,livre)?destino:origem;
   const separado=separarPeao(candidato,bloqueios,livre);
   if(separado)peoesMarginal.push({...separado,movendo:distancia(separado,origem)>.005});
  }
 }
 function peoes(){return peoesMarginal}
 function desenharVida(c,opacidade){
  const alpha=p=>Math.max(0,Math.min(1,(740-distancia(p,c))/180));
  if(moradia&&alpha(moradia.base)>.01){
   opacidade(alpha(moradia.base));modelos.casa(moradia.base);modelos.flush();
  }
  const parque=ativo||!carro?estacionadas:[...estacionadas,carro];
  for(const p of [...frotaVisivel().map(posicao),...parque.filter(visivelRede)]){
   const visivel=alpha(p);
   if(visivel<.01)continue;
   opacidade(visivel);desenharViatura(p);
  }
  for(const p of peoes()){
   const i=p.variante,t=frotaExterna.poseNpc?.(p.id,p)??p,visivel=alpha(t);
   if(visivel<.01)continue;
   opacidade(visivel);
   if(cidadao(t,tempoMundo*4+i,i+2,p.movendo&&!t.caida))modelos.shadow(t,.30,.23);
   else modelos.person(t,t.caida?0:tempoMundo*4+i,[.16+i*.04,.17,.23]);
   modelos.flush();
  }
  opacidade(1);
 }
 acao.onclick=usar;carroBtn.onclick=entrar;ui.querySelector('[data-pausar]').onclick=pausar;
 function suspender(){if(!ativo)return false;radio.ocultar();ativo=false;ui.hidden=true;soltar();return true}
 function retomar(){if(!pessoa)return;ativo=true;ui.hidden=false;soltar();if(conduz)radio.mostrar(ui.querySelector('.rua-job'))}
 const mapa=ui.querySelector('[data-mapa]');
 if(modoToque.matches){mapa.setAttribute('aria-label','Explorar cidade');mapa.textContent='Cidade'}
 mapa.onclick=()=>{if(suspender())aoSair()};
 for(const b of ui.querySelectorAll('[data-gesto]'))b.onclick=()=>{if(!pausa&&!conduz)gesto(b.dataset.gesto)};
 window.addEventListener('blur',soltar);
 return {inicio,step,draw,input,olhar,peoes,
  get emPe(){return ativo&&!conduz&&!pausa&&!cena&&!recolha&&!nadando&&apoiado&&!artigoNaMao},
  get expostoAoTrafego(){return ativo&&!conduz&&!cena&&!intro&&!nadando&&(pessoa.y||0)<.42},
  get pe(){return this.emPe&&acoes.soco<0?pessoa:null},
  pararPersonagem(derrotado){
   ui.inert=derrotado;
   if(derrotado){acoes.limpar();andamento.parar(pessoa?.angle);amplitudePasso=0;soltar()}
  },
  golpear(angulo){if(!this.pe)return false;pessoa.angle=angulo;andamento.parar(angulo);acoes.tecla("KeyB");return true},recentrar,pausar,vida,desenharVida,definirCasa,suspender,retomar,soltar,
  interagir(){acao.click()}, alternarCarro(){entrar()},entrarLivre,
  disponibilizar,
  viaturaProxima(p){const item=aoPe(p);return item?nomeViatura(item.p):null}, gesto(code){if(!conduz&&!pausa)gesto(code)},
  alternarCorrida(){if(!conduz&&!pausa&&!nadando)corrida.alternar()},
  get casa(){return moradia?.base},
  get mapa(){return {rumo:(conduz?carro:pessoa).angle+Math.PI,alvo:conducaoLivre||fase===2?null:alvos(),carro:conduz?null:carro}},
  viaturas(c,alcance=55){return [...frotaVisivel().map(posicao),...estacionadas.filter(visivelRede),...(carro?[carro]:[])].filter(p=>distancia(p,c)<alcance)},
  alvosTrafego(c,alcance=55){return frotaVisivel().map(posicao).filter(p=>distancia(p,c)<alcance)},
  destruirViatura(origem){
   const v=frotaVisivel().find(v=>"marginal:"+v.inicio===origem);
   if(!v)return false;
   frota.splice(frota.indexOf(v),1);return true
  },
  obstaculos(){return [...estacionadas,...(carro?[carro]:[])]},
  perto(x,z){return ruta.some(([a,b])=>Math.hypot(a-x,b-z)<110)},
  pesoTrafego(c){return Math.min(1,frota.reduce((s,v)=>s+Math.max(0,1-distancia(c,posicao(v))/90),0))},
  get som(){return {velocidade:vel,motorLigado:ativo&&conduz,acelerar:acelerando,esterco:carro?.esterco,passoPe:ativo&&!conduz&&apoiado&&amplitudePasso>.22?passo:null}},
  get olhos(){return (pessoa?.y||0)+(acoes.agachado?1.13:1.65)},get cinematica(){return ativo&&!!cena},
  get submerso(){return nadando&&profundidade>.36},get altura(){return conduz?0:pessoa.y||0},get conduzindo(){return ativo&&conduz},
  get veiculoConduzido(){return ativo&&conduz?carro:null},
  transportar(p){intro=null;cena=null;carro.tampa=carro.porta=0;reiniciarPe();acoes.carga=!!artigoNaMao;acoes.limpar();pessoa={...p};andamento.parar(p.angle);heading=p.angle;camera=heading+Math.PI;soltar()},
  get ativo(){return ativo}
 };
}
