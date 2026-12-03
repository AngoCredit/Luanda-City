const pontosRotina={
 mercado:{name:'Maxi — Maianga',x:10,z:1485},
 cantina:{name:'Panela de Barro',x:158,z:3009},
 faculdade:{name:'Universidade Agostinho Neto',x:-107,z:786},
 banco:{name:'Banco Millennium Atlântico',x:-1016,z:731},
 quiosque:{name:'Mercado do Bairro Popular',x:3035,z:4158}
};
const turnosRotina={
 mercado:{nome:'Reposição no mercado',local:'mercado',pagamento:56,duracao:35,estudo:0},
 logistica:{nome:'Apoio ao armazém',local:'quiosque',pagamento:105,duracao:50,estudo:1}
};
const rotinaInicial={saciedade:85,energia:90,estudo:0,poupanca:0,turnos:0,cursoAte:0,quiosqueEm:0,meta:false,turno:null};

function progredirRotina(jogador,acao,opcao,posicao,agora){
 const r={...rotinaInicial,...jogador.rotina};
 let saldo=jogador.balance;
 const {x,z}=posicao;
 function perto(p){
  if(Math.hypot(x-p.x,z-p.z)>85)throw Error('Chega ao local para realizar esta atividade.');
 }
 function pagar(valor){
  if(saldo<valor)throw Error('Saldo insuficiente.');
  saldo-=valor;
 }
 function esforco(energia,saciedade){
  if(r.energia<energia||r.saciedade<saciedade)throw Error('Come e descansa antes da próxima atividade.');
  r.energia-=energia;r.saciedade-=saciedade;
 }
 switch(acao){
  case 'comer':
   perto(pontosRotina.cantina);pagar(12);r.saciedade=Math.min(100,r.saciedade+55);break;
  case 'descansar':
   perto({x:jogador.home[0],z:jogador.home[1]});r.energia=100;break;
  case 'estudar':
   perto(pontosRotina.faculdade);
   if(r.estudo||r.cursoAte)throw Error('Já tens uma formação iniciada ou concluída.');
   pagar(38);esforco(12,9);r.cursoAte=agora+45;break;
  case 'concluir':
   perto(pontosRotina.faculdade);
   if(!r.cursoAte||agora<r.cursoAte)throw Error('A formação ainda não terminou.');
   r.estudo=1;r.cursoAte=0;break;
  case 'trabalhar':{
   const t=turnosRotina[opcao];
   if(!Object.hasOwn(turnosRotina,opcao)||r.turno||r.estudo<t.estudo)throw Error('Turno indisponível.');
   perto(pontosRotina[t.local]);esforco(15,18);r.turno={id:opcao,ate:agora+t.duracao};break;
  }
  case 'receber':{
   if(!r.turno||agora<r.turno.ate)throw Error('O turno ainda não terminou.');
   const t=turnosRotina[r.turno.id];
   perto(pontosRotina[t.local]);saldo+=t.pagamento;r.turno=null;r.turnos++;break;
  }
  case 'depositar':
   perto(pontosRotina.banco);pagar(25);r.poupanca+=25;break;
  case 'levantar':
   perto(pontosRotina.banco);
   if(r.poupanca<25)throw Error('Poupança insuficiente.');
   r.poupanca-=25;saldo+=25;break;
  case 'abrir':
   perto(pontosRotina.quiosque);
   if(r.quiosqueEm)throw Error('Já tens um quiosque.');
   pagar(220);r.quiosqueEm=agora;break;
  case 'vendas':{
   perto(pontosRotina.quiosque);
   const lotes=Math.min(12,Math.floor((agora-r.quiosqueEm)/900));
   if(!r.quiosqueEm||lotes<1)throw Error('As vendas ainda não estão prontas.');
   saldo+=lotes*14;r.quiosqueEm=agora-(agora-r.quiosqueEm)%900;break;
  }
  case 'objetivo':
   if(r.meta||r.turnos<2||!r.estudo)throw Error('Conclui dois turnos e uma formação primeiro.');
   r.meta=true;saldo+=45;break;
  default:throw Error('Atividade indisponível.');
 }
 return {...jogador,balance:saldo,rotina:r};
}

function mostrarRotina(secao,{jogador,posicao,agora,acao,marcar,entrar}){
 secao.replaceChildren();
 const titulo=document.createElement('h3');
 titulo.textContent='Rotina urbana';secao.append(titulo);
 function botao(pai,rotulo,chamar){
  const b=document.createElement('button');b.type='button';b.textContent=rotulo;b.onclick=chamar;pai.append(b);
  return b;
 }
 if(!jogador){botao(secao,'Entrar em Vida em Luanda',entrar);return}
 const r={...rotinaInicial,...jogador.rotina};
 const saldo=document.createElement('p');saldo.className='rotina-saldo';
 saldo.textContent=kwanza(jogador.balance)+' disponíveis';secao.append(saldo);
 const medidores=document.createElement('div');medidores.className='rotina-medidores';secao.append(medidores);
 for(const [texto,valor] of [['Saciedade',r.saciedade],['Energia',r.energia]]){
  const label=document.createElement('label'),bar=document.createElement('meter');
  label.textContent=texto+' · '+valor+'%';bar.max=100;bar.low=20;bar.value=valor;
  label.append(bar);medidores.append(label);
 }
 const estado=document.createElement('output');estado.setAttribute('role','status');estado.hidden=true;secao.append(estado);
 async function executar(nome,opcao){
  try{await acao(nome,opcao)}
  catch(e){estado.hidden=false;estado.textContent=e.message}
 }
 function cartao(nome,descricao,ponto){
  const item=document.createElement('article');
  const h=document.createElement('h4'),p=document.createElement('p');
  h.textContent=nome;p.textContent=descricao;item.append(h,p);secao.append(item);
  const acoes=document.createElement('div');acoes.className='rotina-acoes';item.append(acoes);
  if(ponto&&Math.hypot(posicao.x-ponto.x,posicao.z-ponto.z)>85){
   botao(acoes,'Marcar no mapa',()=>marcar(ponto));
   return null;
  }
  return acoes;
 }
 function opcao(pai,rotulo,nome,valor='',desativado=false){
  if(!pai)return;
  const b=botao(pai,rotulo,()=>executar(nome,valor));
  b.disabled=desativado;
  return b;
 }
 function agendar(b,ate){
  if(!b)return;
  b.dataset.ate=ate;
  b.dataset.pronto=b.textContent;
 }
 const ativo=r.turno&&turnosRotina[r.turno.id];
 if(ativo){
  const item=cartao(ativo.nome+' · Turno em curso',pontosRotina[ativo.local].name,pontosRotina[ativo.local]);
  agendar(opcao(item,'Receber '+kwanza(ativo.pagamento),'receber'),r.turno.ate);
 }else for(const [id,t] of Object.entries(turnosRotina)){
  if(r.estudo<t.estudo)continue;
  const item=cartao(t.nome,pontosRotina[t.local].name+' · '+kwanza(t.pagamento)+' por turno',pontosRotina[t.local]);
  opcao(item,'Trabalhar','trabalhar',id);
 }
 const casa={name:'Minha casa',x:jogador.home[0],z:jogador.home[1]};
 opcao(cartao('Descanso',casa.name,casa),'Descansar','descansar');
 opcao(cartao('Refeição',pontosRotina.cantina.name,pontosRotina.cantina),'Comer · '+kwanza(12),'comer');
 if(!r.estudo){
  const item=cartao('Formação em logística',pontosRotina.faculdade.name,pontosRotina.faculdade);
  if(r.cursoAte)agendar(opcao(item,'Concluir formação','concluir'),r.cursoAte);
  else opcao(item,'Inscrever · '+kwanza(38),'estudar');
 }
 const banco=cartao('Poupança',pontosRotina.banco.name+' · '+kwanza(r.poupanca)+' depositados',pontosRotina.banco);
 opcao(banco,'Depositar '+kwanza(25),'depositar','',jogador.balance<25);opcao(banco,'Levantar '+kwanza(25),'levantar','',r.poupanca<25);
 const quiosque=cartao('Quiosque',pontosRotina.quiosque.name,pontosRotina.quiosque);
 if(r.quiosqueEm)agendar(opcao(quiosque,'Recolher vendas','vendas'),r.quiosqueEm+900);
 else opcao(quiosque,'Abrir · '+kwanza(220),'abrir');
 const objetivo=cartao('Primeiros passos',Math.min(r.turnos,2)+'/2 turnos · '+r.estudo+'/1 formação');
 if(r.meta){const texto=document.createElement('small');texto.textContent='Objetivo concluído';objetivo.append(texto)}
 else opcao(objetivo,'Receber '+kwanza(45),'objetivo','',r.turnos<2||!r.estudo);
 atualizarTemposRotina(secao,agora);
}

function atualizarTemposRotina(secao,agora){
 for(const botao of secao.querySelectorAll('button[data-ate]')){
  const falta=Math.max(0,Number(botao.dataset.ate)-agora);
  botao.disabled=falta>0;
  const tempo=falta>=60?Math.floor(falta/60)+' min '+falta%60+' s':falta+' s';
  const rotulo=falta?'Disponível em '+tempo:botao.dataset.pronto;
  if(botao.textContent!==rotulo)botao.textContent=rotulo;
 }
}
