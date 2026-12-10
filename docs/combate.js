
const precoCaucaoSic=10000;
function aplicarSicLocal(perfil,acao,ocorrencia,agora){
 const ficha={estado:'livre',registos:0,...perfil.sic};
 let saldo=perfil.balance;
 if(acao==='registar'&&!ficha.vistos?.includes(ocorrencia)){
  ficha.vistos=[...(ficha.vistos??[]),ocorrencia].slice(-48);
  ficha.registos++;
  if(ficha.estado!=='detido')ficha.estado='procurado';
 }else if(acao==='deter'&&ficha.estado==='procurado'){
  Object.assign(ficha,{estado:'detido',caucaoEm:agora+15,saidaEm:agora+60});
 }else if(acao==='pagar'&&ficha.registos){
  if(ficha.estado==='procurado'||agora<(ficha.caucaoEm??0))throw Error('Aguarda o fim da contagem da detenção.');
  const custo=ficha.registos*precoCaucaoSic;
  if(saldo<custo)throw Error('Saldo insuficiente para pagar a caução.');
  saldo-=custo;Object.assign(ficha,{registos:0,estado:'livre',caucaoEm:0,saidaEm:0});
 }else if(acao==='cumprir'&&ficha.estado==='detido'){
  if(agora<(ficha.saidaEm??0))throw Error('O tempo de detenção ainda não terminou.');
  Object.assign(ficha,{estado:'livre',caucaoEm:0,saidaEm:0});
 }
 return {...perfil,balance:saldo,sic:ficha}
}

function criarCombate({peoes,linha,patrulhas,estado,agir,agora,impedirMenus,recolher,registarGolpe,baixa=()=>{}}){
 const painel=document.createElement('dialog');
 painel.id='sic-detencao';painel.setAttribute('aria-labelledby','sic-titulo');
 painel.innerHTML='<h2 id="sic-titulo">Foi detido pelo SIC</h2><p data-ficha></p><p data-contagem></p><p data-saldo></p><div class="sic-acoes"><button type="button" data-pagar>Pagar caução</button><button type="button" data-cumprir>Sair com registo</button></div><output role="status"></output>';
 document.body.append(painel);
 painel.oncancel=e=>e.preventDefault();
 const fichaEl=painel.querySelector('[data-ficha]'),contagem=painel.querySelector('[data-contagem]'),saldo=painel.querySelector('[data-saldo]');
 const pagar=painel.querySelector('[data-pagar]'),cumprir=painel.querySelector('[data-cumprir]'),aviso=painel.querySelector('output');
 const sinais=document.createElement('div');
 sinais.id='sic-ocorrencia';sinais.setAttribute('role','status');sinais.hidden=true;document.body.append(sinais);
 const feridos=new Map(),denuncias=[],fila=[];
 let golpe=null,tempo=0,proximo=0,repetir=0,ocupado=false,captura=false,ateAviso=0,ultimoPerfil=null;
 const distancia=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function escrever(el,texto){if(el.textContent!==texto)el.textContent=texto}
 function notificar(texto){escrever(sinais,texto);ateAviso=tempo+3.4;sinais.hidden=false}
 function revelar(incidente,mensagem){
  fila.push({acao:'registar',id:incidente});
  notificar(mensagem);
 }
 function atingir(inicio,id,p){
  const vizinhos=peoes(inicio);
  const alvo=vizinhos.find(n=>n.id===id);
  if(!alvo||morto(id)||distancia(p,alvo)>2.12||!linha(p,alvo))return;
  const caso=feridos.get(id)??{vida:100,incidente:crypto.randomUUID(),reportado:false,aDenunciar:false};
  caso.vida=Math.max(0,caso.vida-34);caso.impacto=tempo;
  const numero=caso.vida===0?3:(100-caso.vida)/34;
  if(registarGolpe){
   caso.confirmacao=(caso.confirmacao??Promise.resolve()).then(async()=>{
    try{await registarGolpe(id,caso.incidente,numero,alvo)}
    catch(e){caso.erro=e}
   });
  }
  caso.base=caso.vida===0?{...alvo,angle:p.angle+Math.PI}:null;
  feridos.set(id,caso);
  if(caso.vida===0){baixa();notificar('Aproxima-te para recolher o dinheiro.')}
  if(caso.reportado)return;
  if(patrulhas.viu(p)){caso.reportado=true;revelar(caso.incidente,'A polícia viu a agressão.');return}
  if(caso.aDenunciar)return;
  const testemunha=vizinhos.find(n=>n.id!==id&&distancia(n,p)<32&&!morto(n.id)&&linha(p,n));
  caso.aDenunciar=true;
  denuncias.push({caso,testemunha:testemunha?.id??id,quando:tempo+2.6});
 }
 function morto(id){return feridos.get(id)?.vida===0}
 function abaterNpc(alvo,cabeca=false){
  if(morto(alvo.id))return false;
  feridos.set(alvo.id,{vida:0,impacto:tempo,base:{...alvo},recolhido:true});
  baixa(cabeca);
  return true
 }
 function pose(id,p){
  const n=feridos.get(id);
  if(!n)return p;
  if(n.vida===0){
   const f=Math.min(1,(tempo-n.impacto)/.45);
   return {...n.base,caida:Math.max(.001,f*Math.PI/2)};
  }
  const impacto=Math.max(0,1-(tempo-n.impacto)*4);
  return impacto?{...p,caida:-.17*impacto}:p
 }
 function atacar(p,animar){
  if(!p||detido()||tempo<proximo)return false;
  const opcoes=peoes(p).filter(n=>!morto(n.id)&&distancia(n,p)<=1.95&&linha(p,n));
  opcoes.sort((a,b)=>distancia(a,p)-distancia(b,p));
  const n=opcoes[0],angulo=n?Math.atan2(n.x-p.x,n.z-p.z):p.angle;
  if(!animar(angulo))return false;
  proximo=tempo+.58;golpe=n?{id:n.id,origem:{...p},atinge:tempo+.22}:null;
  return true
 }
 function saqueProximo(p){
  let melhor=null,alcance=2.2;
  for(const [id,caso] of feridos){
   if(caso.vida!==0||caso.recolhido||caso.recolhendo||tempo-caso.impacto>120)continue;
   const d=distancia(p,caso.base);
   if(d<alcance&&linha(p,caso.base)){melhor={id,caso};alcance=d}
  }
  return melhor
 }
 async function saquear(p){
  const alvo=saqueProximo(p);
  if(!alvo||detido())return;
  const {id,caso}=alvo;
  caso.recolhendo=true;
  try{
   await caso.confirmacao;
   if(caso.erro)throw caso.erro;
   const valor=await recolher(id,caso);
   caso.recolhido=true;
   notificar(valor?'Recolheste '+kwanza(valor)+'.':'O cidadão não tinha dinheiro.');
  }catch(e){notificar(e.message)}
  finally{caso.recolhendo=false}
 }
 function procurado(){return estado().sic?.estado==='procurado'||fila.some(n=>n.acao==='registar')}
 function detido(){return captura||estado().sic?.estado==='detido'}
 function deter(){
  if(!procurado()||detido())return;
  captura=true;fila.push({acao:'deter'});
  impedirMenus();
 }
 async function processar(){
  if(ocupado||!fila.length||tempo<repetir)return;
  ocupado=true;
  const item=fila[0];
  try{await agir(item.acao,item.id);if(fila[0]===item)fila.shift();if(item.acao==='deter')captura=false}
  catch(e){repetir=tempo+.8;if(captura)escrever(aviso,e.message)}
  finally{ocupado=false}
 }
 async function libertar(acao){
  if(ocupado||fila.length)return;
  ocupado=true;escrever(aviso,'');
  try{await agir(acao);captura=false}
  catch(e){escrever(aviso,e.message)}
  finally{ocupado=false}
 }
 pagar.onclick=()=>void libertar('pagar');cumprir.onclick=()=>void libertar('cumprir');
 function mostrarDetencao(){
  if(!detido()){
   if(painel.open)painel.close();
   return
  }
  if(!painel.open){impedirMenus();painel.showModal()}
  const perfil=estado(),f=perfil.sic??{},n=f.registos??0,valor=n*precoCaucaoSic;
  const a=Math.max(0,(f.caucaoEm??agora())-agora()),b=Math.max(0,(f.saidaEm??agora())-agora());
  escrever(fichaEl,n+' '+(n===1?'registo criminal':'registos criminais')+' · '+kwanza(valor));
  escrever(contagem,captura?'A registar a detenção…':a>0?'Caução disponível em '+a+' s.':
   b>0?'Paga para limpar a ficha. Podes sair com registo em '+b+' s.':'Paga para limpar a ficha ou sai com registo.');
  escrever(saldo,'Saldo '+kwanza(perfil.balance));
  pagar.disabled=captura||a>0||ocupado||perfil.balance<valor;
  cumprir.hidden=captura||b>0;cumprir.disabled=ocupado;
 }
 function passo(dt,p,ativo){
  const identidade=estado().id;
  if(identidade!==ultimoPerfil){
   ultimoPerfil=identidade;denuncias.length=fila.length=0;captura=false;golpe=null;feridos.clear();patrulhas.repor();
  }
  tempo+=dt;
  for(let i=denuncias.length-1;i>=0;i--){
   const d=denuncias[i];
   if(tempo<d.quando)continue;
   denuncias.splice(i,1);d.caso.aDenunciar=false;
   if(!d.caso.reportado&&!morto(d.testemunha)){
    d.caso.reportado=true;revelar(d.caso.incidente,'Uma testemunha denunciou a agressão.');
   }
  }
  if(golpe&&tempo>=golpe.atinge){
   const {origem,id}=golpe;golpe=null;
   if(p&&ativo&&!detido())atingir(origem,id,p);
  }
  if(ativo)void processar();
  if(ativo)patrulhas.passo(dt,p,procurado()&&!detido(),deter);
  sinais.hidden=!ativo||detido()||tempo>=ateAviso;
  if(ativo)mostrarDetencao();else if(painel.open)painel.close();
 }
 function montar(secao,sinal){
  secao.innerHTML='<h3>Ficha do SIC</h3><p></p><button type="button">Pagar caução</button><output role="status"></output>';
  const botao=secao.querySelector('button'),sumario=secao.querySelector('p'),out=secao.querySelector('output');
  function atualizar(){
   const perfil=estado(),n=perfil.sic?.registos??0,custo=n*precoCaucaoSic;
   sumario.textContent=n?n+' '+(n===1?'registo criminal':'registos criminais')+' · Caução '+kwanza(custo):'Ficha limpa';
   botao.hidden=!n||perfil.sic?.estado!=='livre';
   botao.disabled=ocupado||perfil.balance<custo;
   out.textContent=botao.disabled&&!botao.hidden?'Saldo insuficiente.':'';
  }
  botao.onclick=async()=>{await libertar('pagar');if(!sinal.aborted)atualizar()};
  atualizar();
 }
 return {passo,atacar,abaterNpc,pose,morto,detido,procurado,montar,saqueProximo,saquear};
}
