function criarInvestigacaoKilamba({chamar,jogador,posicao,entrar,modelos,avisar,focar,concluir}){
 const botao=document.querySelector('#denunciar-kilamba');
 const origem={x:3892,z:21265};
 const roupas={
  'verde-vermelho':[[.12,.34,.19],[.59,.055,.05]],
  'cinza-vermelho':[[.26,.27,.25],[.59,.055,.05]],
  'verde-escuro':[[.12,.34,.19],[.075,.085,.12]]
 };
 let cena=null,ocupado=false,consultaEm=0,amostraEm=0,alvo=null,indisponivel=false;
 function receber(dados){
  if(dados?.estado==='concluida')concluir('O Homem de Calças Vermelhas',dados.mensagem);
  else if(dados?.mensagem)avisar(dados.mensagem);
  cena=dados?.estado==='activa'?dados:null;
  amostraEm=performance.now();
 }
 async function enviar(acao,p,id=null){
  if(ocupado)return;
  const conta=jogador();
  if(!conta)return;
  ocupado=true;
  try{
   const dados=await chamar(acao,p,id);
   if(conta!==jogador())return;
   receber(dados);
   return dados
  }
  catch(e){
   if(e.code==='PGRST202')indisponivel=true;
   if(acao==='iniciar'||acao==='denunciar')avisar(e.message)
  }
  finally{ocupado=false}
 }
 async function iniciar(){
  const p=posicao();
  if(!p||Math.hypot(p.x-origem.x,p.z-origem.z)>35){
   avisar('Aproxima-te a pé do centro da área de investigação.');
   return false
  }
  const dados=await enviar('iniciar',p);
  if(dados?.estado!=='activa')return false;
  entrar(dados.pos);
  return true
 }
 function passos(t){
  const p=posicao();
  if(!p||Math.hypot(p.x-origem.x,p.z-origem.z)>100){
   botao.hidden=true;alvo=null;return
  }
  if(t>=consultaEm&&!ocupado&&!indisponivel){
   const podeAndar=cena&&p.x>=3886&&p.x<=3913&&p.z>=21220&&p.z<=21310;
   consultaEm=t+(podeAndar?430:2500);
   void enviar(podeAndar?'andar':'consultar',p)
  }
  alvo=null;
  if(!cena){botao.hidden=true;return}
  const tLocal=Math.min(.65,Math.max(0,(t-amostraEm)/1000));
  let perto=3.25;
  for(const peao of cena.peoes){
   const atual={...peao,z:peao.z+Math.cos(peao.angle)*1.18*tLocal};
   const [camisa,calcas]=roupas[peao.roupa];
   modelos.person(atual,t*.007+peao.id,camisa,false,-1,calcas);
   const d=Math.hypot(atual.x-p.x,atual.z-p.z);
   if(d<perto){perto=d;alvo=peao.id}
  }
  modelos.flush();
  botao.hidden=alvo===null||cena.espera>0;
 }
 botao.onclick=()=>{
  if(!botao.hidden&&alvo!==null)void enviar('denunciar',null,alvo);
  focar()
 };
 return {iniciar,passos,limpar(){cena=null;alvo=null;botao.hidden=true}}
}
