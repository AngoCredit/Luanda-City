
function criarCorridas({sessao,pedido,entrar,marcar,posicao,carroAtual,tipoPartilhavel,podeEmbarcar,sairDaViatura,atualizarSaldo}){
 const dlg=document.createElement('dialog');
 dlg.id='modo-transporte';dlg.setAttribute('aria-labelledby','modo-transporte-titulo');
 dlg.innerHTML='<h2 id="modo-transporte-titulo"></h2><p></p><div><button type="button" data-conduzir>Conduzir a sós</button><button type="button" data-passeio>Passeio livre</button><button type="button" data-servico>Fazer táxi pela cidade</button></div><output role="status"></output>';
 document.body.append(dlg);
 const titulo=dlg.querySelector('h2'),texto=dlg.querySelector('p'),publicar=dlg.querySelector('[data-servico]'),estado=dlg.querySelector('output');
 const publicarPasseio=dlg.querySelector('[data-passeio]');
 const embarcar=document.createElement('button');
 embarcar.id='embarcar-corrida';embarcar.type='button';embarcar.hidden=true;
 const dica=document.createElement('span');dica.id='embarque-aviso';dica.setAttribute('role','status');dica.hidden=true;
 document.body.append(embarcar,dica);
 const sair=document.createElement('button');
 sair.id='sair-corrida';sair.type='button';sair.textContent='Sair da corrida';sair.hidden=true;
 document.body.append(sair);
 const carros=new Map();
 let tarifa=300,motorista=null,passageiro=null,emCurso=null,ultima=-Infinity,menu=null,versao=0,veiculoPublicado=null;
 const nomeTipo=tipo=>tipo==='autocarro'?'Autocarro':'Hiace';
 const lotacao=v=>v.lotacao??(v.tipo==='autocarro'?12:6);
 const aBordo=v=>1+(v?.passageiros?.length??0);
 const ocupacao=v=>aBordo(v)+'/'+lotacao(v)+' a bordo';
 const lotada=v=>aBordo(v)>=lotacao(v);
 function terminarViagem(veiculo){
  passageiro=null;sair.hidden=true;delete document.body.dataset.corridaPassageiro;
  sairDaViatura(veiculo);
 }
 function receber(dados){
  const vistos=new Set();
  for(const p of dados.corridas??[]){
   vistos.add(p.id);
   const v=carros.get(p.id);
   if(v)Object.assign(v,{...p,angle:v.angle,x:v.x,z:v.z,alvoX:p.x,alvoZ:p.z,alvoAngulo:p.rumo});
   else carros.set(p.id,{...p,angle:p.rumo,alvoX:p.x,alvoZ:p.z,alvoAngulo:p.rumo});
  }
  for(const id of carros.keys())if(!vistos.has(id))carros.delete(id);
  tarifa=dados.tarifa;motorista=dados.a_conduzir;
  const anterior=passageiro;
  passageiro=dados.passageiro?.encerrada?null:dados.passageiro;
  sair.hidden=!passageiro;
  if(passageiro)document.body.dataset.corridaPassageiro='';
  else if(anterior)terminarViagem(dados.passageiro??anterior);
 }
 async function executar(acao,alvo=null,p=null,modo=null){
  if(emCurso){
   if(acao==='estado'||acao==='posicao')return null;
   try{await emCurso}catch{}
  }
  if(emCurso||!sessao())return null;
  const atual=versao;
  emCurso=pedido({acao,alvo,veiculo:p?tipoPartilhavel(p):null,px:p?.x??null,pz:p?.z??null,angulo:p?anguloCircular(p.angle):null,modo:modo??'taxi',origem:p?.origemRede??null});
  try{
   const dados=await emCurso;
   if(atual!==versao||!sessao())return null;
   receber(dados);
   if(acao==='embarcar')atualizarSaldo(dados.saldo);
   return dados;
  }finally{emCurso=null}
 }
 function escolher(p){
  const tipo=tipoPartilhavel(p);
  if(dlg.open||!tipo)return;
  titulo.textContent=nomeTipo(tipo);
  estado.textContent='';
  const online=sessao();
  texto.textContent=online?'O passeio é gratuito. No serviço de táxi, cada passageiro paga '+kwanza(tarifa)+'.':'Entra com a tua conta para transportar outros jogadores.';
  publicar.disabled=publicarPasseio.disabled=!online;dlg.showModal();
 }
 dlg.querySelector('[data-conduzir]').onclick=()=>dlg.close();
 async function oferecer(modo){
  publicar.disabled=publicarPasseio.disabled=true;estado.textContent='A publicar a viatura…';
  try{
   const p=carroAtual();
   if(!p)throw Error('Entra num táxi ou autocarro primeiro.');
   const dados=await executar('iniciar',null,p,modo);
   if(!dados?.a_conduzir)throw Error('Tenta publicar a viatura novamente.');
   veiculoPublicado=p;dlg.close();
  }catch(e){estado.textContent=e.message;publicar.disabled=publicarPasseio.disabled=false}
 }
 publicar.onclick=()=>void oferecer('taxi');publicarPasseio.onclick=()=>void oferecer('passeio');
 sair.onclick=async()=>{
  sair.disabled=true;
  try{await executar('sair')}catch(e){sair.title=e.message}finally{sair.disabled=false}
 };
 function montar(secao,sinal){
  secao.innerHTML='<h3>Corridas</h3><div data-corridas></div><output role="status"></output>';
  const lista=secao.querySelector('[data-corridas]'),msg=secao.querySelector('output');
  const botao=(pai,rotulo,acao)=>{
   const el=document.createElement('button');el.type='button';el.textContent=rotulo;el.onclick=acao;pai.append(el);return el
  };
  if(!sessao()){
   msg.textContent='Entra com a tua conta para viajar de táxi ou autocarro.';
   botao(lista,'Entrar com a minha conta',entrar);return
  }
  function acao(nome,id){
   return async()=>{
    const botoes=[...lista.querySelectorAll('button:not(:disabled)')];botoes.forEach(b=>b.disabled=true);
    try{
     if(nome==='embarcar'&&!podeEmbarcar())throw Error('Sai da viatura atual antes de embarcar.');
     if(!await executar(nome,id))throw Error('Aguarda a ligação e tenta novamente.');
     if(!sinal.aborted)mostrar();
    }catch(e){if(!sinal.aborted)msg.textContent=e.message}
    finally{if(!sinal.aborted)botoes.forEach(b=>b.disabled=false)}
   }
  }
  let ultimaLista='';
  function mostrar(){
   const p=posicao(),ordenadas=[...carros.values()].sort((a,b)=>distanciaCidade(p,a)-distanciaCidade(p,b));
   const chave=JSON.stringify([motorista,passageiro?.id,tarifa,ordenadas.map(v=>[v.id,v.nome,v.tipo,v.modo,(v.passageiros??[]).length,distanciaCidade(p,v)<=45,podeEmbarcar()])]);
   if(chave===ultimaLista)return;
   ultimaLista=chave;lista.replaceChildren();msg.textContent='';
   if(passageiro){
    msg.textContent=passageiro.modo==='passeio'?'Estás num passeio gratuito.':'Estás a viajar. Pagaste '+kwanza(tarifa)+'.';
    botao(lista,'Sair da corrida',acao('sair'));return
   }
   if(motorista){
    const viagem=carros.get(motorista);
    msg.textContent=(viagem?.modo==='passeio'?'Passeio gratuito':'Serviço ativo · '+kwanza(tarifa)+' por pessoa')+' · '+(viagem?ocupacao(viagem):'1 a bordo');
    botao(lista,'Encerrar serviço',acao('encerrar'));return
   }
   if(!ordenadas.length)msg.textContent='Ainda não há táxis ou autocarros de jogadores disponíveis.';
   for(const v of ordenadas){
    const cartao=document.createElement('article'),rotulo=document.createElement('h4'),preco=document.createElement('p');
    rotulo.textContent=nomeTipo(v.tipo)+' · '+v.nome;preco.textContent=(v.modo==='passeio'?'Passeio gratuito':kwanza(tarifa))+' · '+ocupacao(v);
    cartao.append(rotulo,preco);lista.append(cartao);
    if(distanciaCidade(p,v)<=45){
     const b=botao(cartao,lotada(v)?'Viatura lotada':'Embarcar · '+(v.modo==='passeio'?'Grátis':kwanza(tarifa)),acao('embarcar',v.id));b.disabled=lotada(v)||!podeEmbarcar();
    }else botao(cartao,'Ver no mapa',()=>marcar({...v,name:rotulo.textContent}));
   }
  }
  menu=mostrar;mostrar();
  sinal.addEventListener('abort',()=>{if(menu===mostrar)menu=null},{once:true});
 }
 let mostrarEmbarque=false,fimDica=0;
 function proximo(){
  if(!mostrarEmbarque||passageiro||motorista||!sessao()||!podeEmbarcar())return null;
  const aqui=posicao();
  return [...carros.values()].filter(p=>distanciaCidade(p,aqui)<=7)
   .sort((a,b)=>distanciaCidade(a,aqui)-distanciaCidade(b,aqui))[0]??null
 }
 function embarcarProximo(){
  const v=proximo();
  if(!v)return false;
  if(lotada(v))return true;
  embarcar.disabled=true;
  void executar('embarcar',v.id).catch(e=>{dica.textContent=e.message;dica.hidden=false;fimDica=performance.now()+2400})
   .finally(()=>embarcar.disabled=false);
  return true
 }
 embarcar.onclick=embarcarProximo;
 function interacaoLocal(mostrar){
  mostrarEmbarque=mostrar;
  const v=proximo();embarcar.hidden=!v;
  if(v){
   const texto=lotada(v)?'Viatura lotada':'Embarcar · '+(v.modo==='passeio'?'Grátis':kwanza(tarifa));
   embarcar.disabled=lotada(v)||!!emCurso;
   if(embarcar.textContent!==texto)embarcar.textContent=texto;
  }
  if(!mostrar||performance.now()>=fimDica)dica.hidden=true;
  return !!v
 }
 function passo(t,dt){
  if(!sessao()){
   if(motorista||passageiro||carros.size)versao++;
   if(passageiro)terminarViagem(passageiro);
   carros.clear();motorista=null;return
  }
  for(const p of carros.values()){
   const f=Math.hypot(p.x-p.alvoX,p.z-p.alvoZ)>55?1:1-Math.exp(-dt*5);
   const anterior={x:p.x,z:p.z,angle:p.angle};
   p.x+=(p.alvoX-p.x)*f;p.z+=(p.alvoZ-p.z)*f;
   p.angle+=anguloCircular(p.alvoAngulo-p.angle)*f;
   if(dt>0)pneusDoTrajeto(p,anterior,p,dt);
  }
  if(t-ultima<1200||emCurso||document.hidden)return;
  ultima=t;
  const p=carroAtual();
  const acao=motorista?(p&&p===veiculoPublicado?'posicao':'encerrar'):'estado';
  void executar(acao,null,p).then(()=>menu?.()).catch(()=>{});
 }
 return {escolher,passo,montar,interacaoLocal,embarcarProximo,
  get minha(){return motorista},ocupaOrigem(id){return !!id&&[...carros.values()].some(p=>p.origem===id)},
  get menuAberto(){return dlg.open},
  get passageiro(){return passageiro&&(carros.get(passageiro.id)??{...passageiro,angle:passageiro.rumo})},
  get carros(){return carros.values()},
  ocupa(id){return [...carros.values()].some(p=>p.motorista===id||p.passageiros?.includes(id))}
 };
}
