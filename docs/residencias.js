
function portaResidencia(casa){
 return {x:casa.x+Math.sin(casa.angulo)*3.58,z:casa.z+Math.cos(casa.angulo)*3.58,angle:casa.angulo}
}
function pontoRetoma(perfil,ultimo,municipioEm){
 const [x,z]=ultimo;
 if(perfil?.sic?.estado==='detido'||perfil?.pvp?.vida===0)return {pos:ultimo};
 const municipio=municipioEm(x,z);
 if(!municipio)return {pos:ultimo};
 const candidatas=Object.values(perfil?.residencias??{}).filter(c=>c.municipio===municipio);
 candidatas.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
 if(!candidatas.length)return {pos:ultimo};
 const casa=candidatas[0],porta=portaResidencia(casa);
 return {pos:[porta.x,porta.z],casa,angle:porta.angle};
}

function situacaoResidencia(casa){
 const donos=casa.proprietarios??[];
 return donos.length?(donos.length===1?'Proprietário · ':'Proprietários · ')+donos.join(', '):kwanza(casa.preco);
}

function criarAppResidencias({perfil,sessao,entrar,consultar,comprar,marcar}){
 return async function abrir(secao,sinal,idResidencia=null){
  secao.innerHTML='<h3>Residências</h3><output role="status"></output><div class="residencias-lista"></div>';
  const lista=secao.querySelector('.residencias-lista'),estado=secao.querySelector('output');
  function botao(pai,nome,acao){
   const b=document.createElement('button');b.type='button';b.textContent=nome;b.onclick=acao;pai.append(b);
   return b
  }
  if(!sessao()){
   estado.textContent='Entra com a tua conta para comprar uma residência.';
   botao(lista,'Entrar com a minha conta',entrar);return
  }
  let catalogo;
  try{catalogo=await consultar()}
  catch(e){if(!sinal.aborted)estado.textContent=e.message;return}
  if(sinal.aborted)return;
  const propriedades=perfil().residencias??{};
  const casas=new Map(catalogo.map(c=>[c.id,c]));
  for(const [id,c] of Object.entries(propriedades))if(!casas.has(id))casas.set(id,c);
  let ocupado=false,foco=casas.get(idResidencia);
  if(foco){
   const todas=document.createElement('button');todas.type='button';todas.textContent='Ver todas as residências';
   todas.onclick=()=>{foco=null;todas.remove();filtro.hidden=false;mostrar()};lista.before(todas);
  }
  const filtro=document.createElement('label'),select=document.createElement('select');
  filtro.hidden=!!foco;filtro.textContent='Município';filtro.append(select);lista.before(filtro);
  select.add(new Option('Todos os municípios',''));
  for(const zona of [...new Set([...casas.values()].map(c=>c.municipio))].sort((a,b)=>a.localeCompare(b,'pt')))
   select.add(new Option(zona));
  function mostrar(){
   estado.textContent='Saldo · '+kwanza(perfil().balance);
   lista.replaceChildren();
   const itens=[...casas.values()].filter(c=>foco?foco.id===c.id:!select.value||c.municipio===select.value)
    .sort((a,b)=>Number(!!perfil().residencias?.[b.id])-Number(!!perfil().residencias?.[a.id])||a.nome.localeCompare(b.nome,'pt'));
   for(const c of itens){
    const card=document.createElement('article'),titulo=document.createElement('h4'),preco=document.createElement('p'),acoes=document.createElement('div');
    const minha=!!perfil().residencias?.[c.id];
    titulo.textContent=c.nome;preco.textContent=minha?'Propriedade tua':situacaoResidencia(c);
    acoes.className='tarefas-acoes';card.append(titulo,preco,acoes);lista.append(card);
    botao(acoes,'Ver no mapa',()=>marcar({...portaResidencia(c),name:c.nome}));
    if(minha||c.proprietarios?.length)continue;
    const abrirCompra=botao(acoes,'Comprar',()=>{
     const painel=document.createElement('div');painel.className='confirmar-residencia';
     const valor=document.createElement('p');valor.textContent='Confirmar compra por '+kwanza(c.preco)+'?';
     painel.append(valor);card.append(painel);abrirCompra.hidden=true;
     botao(painel,'Confirmar compra',async()=>{
      if(ocupado)return;ocupado=true;
      const botoes=[...lista.querySelectorAll('button:not(:disabled)')];botoes.forEach(b=>b.disabled=true);
      try{await comprar(c);if(!sinal.aborted)mostrar()}
      catch(e){if(!sinal.aborted){estado.textContent=e.message;botoes.forEach(b=>b.disabled=false)}}
      finally{ocupado=false}
     });
     botao(painel,'Cancelar',()=>{painel.remove();abrirCompra.hidden=false})
    });
   }
  }
  select.onchange=mostrar;mostrar();
 }
}
