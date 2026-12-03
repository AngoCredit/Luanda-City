const biscatesCidade=[
 {id:'baixa',nome:'Recado na Baixa',artigo:'Envelope',inicio:'node/1112900913',fim:'node/10286512369',premio:24,tempo:20},
 {id:'maianga',nome:'Encomenda na Maianga',artigo:'Caixa de produtos',inicio:'node/3142788342',fim:'node/860586637',premio:42,tempo:36},
 {id:'campo',nome:'Material para o treino',artigo:'Saco de bolas',inicio:'node/1651417156',fim:'way/135664878',premio:48,tempo:42}
];

function progredirBiscate(jogador,acao,opcao,posicao,agora,catalogo,rotas=biscatesCidade,campo='biscates'){
 const estado=jogador[campo]??{},dia=tempoLuanda(agora).dia;
 let ativo=estado.ativo??null,saldo=jogador.balance;
 const feitos=estado.dia===dia?{...estado.feitos}:{};
 const rota=rotas.find(b=>b.id===(acao==='aceitar'?opcao:ativo?.id));
 function perto(osm){
  const ponto=typeof osm==='string'?catalogo.get(osm):osm;
  if(!ponto||distanciaCidade(posicao,ponto)>(campo==='missoes'?100:90))throw Error('Aproxima-te do local indicado no GPS.');
 }
 if(acao==='cancelar'){
  ativo=null;
 }else if(!rota){
  throw Error('Biscate indisponível.');
 }else if(acao==='aceitar'){
  if(ativo)throw Error('Conclui ou cancela o biscate atual.');
  if(feitos[opcao])throw Error('Já concluíste este biscate hoje.');
  ativo={id:opcao,desde:null};
 }else if(acao==='recolher'){
  if(ativo.desde!==null)throw Error('Já recolheste a encomenda.');
  perto(rota.inicio);ativo={...ativo,desde:agora};
 }else if(acao==='entregar'){
  if(ativo.desde===null)throw Error('Recolhe primeiro a encomenda.');
  perto(rota.fim);
  if(agora-ativo.desde<rota.tempo)throw Error('Aguarda o tempo mínimo do percurso.');
  saldo+=rota.premio;feitos[rota.id]=true;ativo=null;
 }else{
  throw Error('Ação indisponível.');
 }
 return {...jogador,balance:saldo,[campo]:{dia,feitos,ativo}};
}

function criarAppBiscates({catalogo,posicao,marcar,jogador,agir,entrar,limparGps,agora,
 rotas=()=>biscatesCidade,campo='biscates',tituloApp='Biscates'}){
 const missao=campo==='missoes',tarefa=missao?'missão':'biscate';
 const resolver=p=>typeof p==='string'?catalogo.get(p):p;
 return function abrir(secao,sinal){
  secao.innerHTML='<h3></h3><output role="status"></output>';
  secao.querySelector('h3').textContent=tituloApp;
  const estado=secao.querySelector('output'),perfil=jogador();
  function botao(pai,nome,clique){
   const b=document.createElement('button');b.type='button';b.textContent=nome;b.onclick=clique;pai.append(b);
   return b;
  }
  if(!perfil){
   estado.textContent='Entra em Vida em Luanda para aceitar tarefas e receber Kwanza.';
   botao(secao,'Entrar em Vida em Luanda',entrar);
   return;
  }
  const progressos=perfil[campo]??{},ativo=progressos.ativo;
  const feitos=progressos.dia===tempoLuanda(agora()).dia?progressos.feitos:{};
  const saldo=document.createElement('p');saldo.textContent=kwanza(perfil.balance)+' disponíveis';secao.append(saldo);
  async function executar(acao,opcao,mensagem,limpar){
   const botoes=[...secao.querySelectorAll('button:not(:disabled)')];
   botoes.forEach(b=>b.disabled=true);
   try{
    await agir(acao,opcao);
    if(limpar)limparGps(limpar);
    if(!sinal.aborted){abrir(secao,sinal);secao.querySelector('output').textContent=mensagem}
   }catch(e){
    if(!sinal.aborted){estado.textContent=e.message;botoes.forEach(b=>b.disabled=false)}
   }
  }
  const tarefas=rotas();
  if(ativo&&!tarefas.some(t=>t.id===ativo.id)){
   estado.textContent='A tarefa foi retirada. Podes cancelá-la para escolher outra.';
   botao(secao,'Cancelar tarefa',()=>executar('cancelar','','Tarefa cancelada.'));
   return;
  }
  if(!tarefas.length){estado.textContent='Sem tarefas publicadas.';return}
  for(const rota of tarefas){
   if(ativo&&ativo.id!==rota.id)continue;
   const inicio=resolver(rota.inicio),fim=resolver(rota.fim);
   if(!inicio||!fim)continue;
   const cartao=document.createElement('article'),titulo=document.createElement('h4'),resumo=document.createElement('p'),acoes=document.createElement('div');
   titulo.textContent=rota.nome;
   resumo.textContent=inicio.name+' → '+fim.name+' · '+kwanza(rota.premio);
   acoes.className='tarefas-acoes';cartao.append(titulo,resumo,acoes);secao.append(cartao);
   if(!ativo){
    if(feitos?.[rota.id])botao(acoes,'Concluído hoje',null).disabled=true;
    else botao(acoes,'Aceitar',()=>executar('aceitar',rota.id,'Tarefa aceite. Segue para o ponto de recolha.'));
    continue;
   }
   const recolhido=ativo.desde!==null,ponto=recolhido?fim:inicio;
   const objetivo=document.createElement('p');
   objetivo.textContent=(recolhido?'Entrega em ':'Recolhe em ')+ponto.name+' · '+rota.artigo;
   resumo.after(objetivo);
   if(distanciaCidade(posicao(),ponto)>(missao?100:90))botao(acoes,'Marcar no GPS',()=>marcar(ponto));
   else if(recolhido)botao(acoes,'Entregar',()=>executar('entregar','',kwanza(rota.premio)+' recebidos.',fim));
   else botao(acoes,'Recolher',()=>executar('recolher','','Encomenda recolhida. Segue para a entrega.',inicio));
   botao(acoes,'Cancelar '+tarefa,()=>executar('cancelar','', 'Tarefa cancelada.',ponto));
  }
 }
}
