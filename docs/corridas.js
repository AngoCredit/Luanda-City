
function criarCorridas({sessao,pedido,entrar,marcar,posicao,carroAtual,podeEmbarcar,sairDaViatura,atualizarSaldo}){
 const dlg=document.createElement('dialog');
 dlg.id='modo-transporte';dlg.setAttribute('aria-labelledby','modo-transporte-titulo');
 dlg.innerHTML='<h2 id="modo-transporte-titulo"></h2><p></p><div><button type="button" data-conduzir>Conduzir</button><button type="button" data-servico>Fazer táxi pela cidade</button></div><output role="status"></output>';
 document.body.append(dlg);
 const titulo=dlg.querySelector('h2'),texto=dlg.querySelector('p'),publicar=dlg.querySelector('[data-servico]'),estado=dlg.querySelector('output');
 const sair=document.createElement('button');
 sair.id='sair-corrida';sair.type='button';sair.textContent='Sair da corrida';sair.hidden=true;
 document.body.append(sair);
 const carros=new Map();
 let tarifa=300,motorista=null,passageiro=null,emCurso=null,ultima=-Infinity,menu=null,versao=0,veiculoPublicado=null;
 const nomeTipo=tipo=>tipo==='autocarro'?'Autocarro':'Táxi';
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
 async function executar(acao,alvo=null,p=null){
  if(emCurso){
   if(acao==='estado'||acao==='posicao')return null;
   try{await emCurso}catch{}
  }
  if(emCurso||!sessao())return null;
  const atual=versao;
  emCurso=pedido({acao,alvo,veiculo:p?.tipo??null,px:p?.x??null,pz:p?.z??null,angulo:p?anguloCircular(p.angle):null});
  try{
   const dados=await emCurso;
   if(atual!==versao||!sessao())return null;
   receber(dados);
   if(acao==='embarcar')atualizarSaldo(dados.saldo);
   return dados;
  }finally{emCurso=null}
 }
 function escolher(p){
  if(dlg.open||!['taxi','autocarro'].includes(p.tipo))return;
  titulo.textContent=nomeTipo(p.tipo);
  estado.textContent='';
  const online=sessao();
  texto.textContent=online?'As corridas com passageiros online custam '+kwanza(tarifa)+' por pessoa.':'Entra com a tua conta para transportar outros jogadores.';
  publicar.disabled=!online;dlg.showModal();
 }
 dlg.querySelector('[data-conduzir]').onclick=()=>dlg.close();
 publicar.onclick=async()=>{
  publicar.disabled=true;estado.textContent='A publicar a viatura…';
  try{
   const p=carroAtual();
   if(!p)throw Error('Entra num táxi ou autocarro primeiro.');
   const dados=await executar('iniciar',null,p);
   if(!dados?.a_conduzir)throw Error('Tenta publicar a viatura novamente.');
   veiculoPublicado=p;dlg.close();
  }catch(e){estado.textContent=e.message;publicar.disabled=false}
 };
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
   const chave=JSON.stringify([motorista,passageiro?.id,tarifa,ordenadas.map(v=>[v.id,v.nome,v.tipo,(v.passageiros??[]).length,distanciaCidade(p,v)<=45,podeEmbarcar()])]);
   if(chave===ultimaLista)return;
   ultimaLista=chave;lista.replaceChildren();msg.textContent='';
   if(passageiro){
    msg.textContent='Estás a viajar. Pagaste '+kwanza(tarifa)+'.';
    botao(lista,'Sair da corrida',acao('sair'));return
   }
   if(motorista){
    const viagem=carros.get(motorista);
    msg.textContent='Serviço ativo · '+(viagem?.passageiros?.length??0)+' a bordo · '+kwanza(tarifa)+' por passageiro';
    botao(lista,'Encerrar serviço',acao('encerrar'));return
   }
   if(!ordenadas.length)msg.textContent='Ainda não há táxis ou autocarros de jogadores disponíveis.';
   for(const v of ordenadas){
    const cartao=document.createElement('article'),rotulo=document.createElement('h4'),preco=document.createElement('p');
    rotulo.textContent=nomeTipo(v.tipo)+' · '+v.nome;preco.textContent=kwanza(tarifa);
    cartao.append(rotulo,preco);lista.append(cartao);
    if(distanciaCidade(p,v)<=45){
     const b=botao(cartao,'Embarcar · '+kwanza(tarifa),acao('embarcar',v.id));b.disabled=!podeEmbarcar();
    }else botao(cartao,'Ver no mapa',()=>marcar({...v,name:rotulo.textContent}));
   }
  }
  menu=mostrar;mostrar();
  sinal.addEventListener('abort',()=>{if(menu===mostrar)menu=null},{once:true});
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
 return {escolher,passo,montar,get menuAberto(){return dlg.open},
  get passageiro(){return passageiro&&(carros.get(passageiro.id)??{...passageiro,angle:passageiro.rumo})},
  get carros(){return carros.values()},
  ocupa(id){return [...carros.values()].some(p=>p.motorista===id||p.passageiros?.includes(id))}
 };
}
