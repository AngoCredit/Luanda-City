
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

function criarAppResidencias({perfil,sessao,entrar,consultar,comprar,marcar,consultarMercado,agirMercado}){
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
  let catalogo,mercado={anuncios:[],arrendados:[]};
  try{[catalogo,mercado]=await Promise.all([consultar(),consultarMercado()])}
  catch(e){if(!sinal.aborted)estado.textContent=e.message;return}
  if(sinal.aborted)return;
  const casas=new Map();
  function atualizarCasas(){casas.clear();for(const c of catalogo)casas.set(c.id,c);for(const [id,c] of Object.entries(perfil().residencias??{}))if(!casas.has(id))casas.set(id,c)}
  atualizarCasas();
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
  async function operar(acao,id,valor,tipo){
   if(ocupado||sinal.aborted)return;ocupado=true;const botoes=[...lista.querySelectorAll('button:not(:disabled)')];botoes.forEach(b=>b.disabled=true);
   try{await agirMercado(acao,id,valor,tipo);[catalogo,mercado]=await Promise.all([consultar(),consultarMercado()]);atualizarCasas();if(!sinal.aborted)mostrar()}
   catch(e){if(!sinal.aborted){estado.textContent=e.message;botoes.forEach(b=>b.disabled=false)}}finally{ocupado=false}
  }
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
    const anuncio=mercado.anuncios.find(a=>a.imovel===c.id),contrato=mercado.arrendados.find(a=>a.imovel===c.id);
    if(contrato){preco.textContent=(contrato.inquilino?'Arrendada por ti':'Arrendada a outro jogador')+' até '+new Date(contrato.fim).toLocaleString('pt-PT',{timeZone:'Africa/Luanda'});continue}
    if(anuncio){preco.textContent=(anuncio.tipo==='venda'?'À venda · ':'Arrendamento 7 dias · ')+kwanza(anuncio.preco);
     if(minha){botao(acoes,'Retirar anúncio',()=>operar('cancelar',c.id,null,null));continue}
     botao(acoes,anuncio.tipo==='venda'?'Comprar ao jogador':'Arrendar 7 dias',()=>{if(confirm('Confirmar '+(anuncio.tipo==='venda'?'compra':'arrendamento de 7 dias')+' por '+kwanza(anuncio.preco)+'?'))void operar('aceitar',c.id,anuncio.preco,anuncio.tipo)});continue
    }
    if(minha){
     const editar=tipo=>{const anterior=card.querySelector('.confirmar-residencia');anterior?.remove();const painel=document.createElement('div');painel.className='confirmar-residencia';const label=document.createElement('label'),campo=document.createElement('input');label.textContent=tipo==='venda'?'Preço de venda (Kz virtuais)':'Renda total de 7 dias (Kz virtuais)';campo.type='number';campo.min='1';campo.max='100000000';campo.step='1';campo.required=true;label.append(campo);painel.append(label);card.append(painel);botao(painel,'Publicar anúncio',()=>{if(campo.reportValidity()&&Number.isInteger(campo.valueAsNumber))void operar('anunciar',c.id,campo.valueAsNumber,tipo)});botao(painel,'Cancelar',()=>painel.remove());campo.focus()};
     botao(acoes,'Vender',()=>editar('venda'));botao(acoes,'Arrendar',()=>editar('renda'));continue
    }
    if(c.proprietarios?.length)continue;
    const abrirCompra=botao(acoes,'Comprar',()=>{
     const painel=document.createElement('div');painel.className='confirmar-residencia';
     const valor=document.createElement('p');valor.textContent='Confirmar compra por '+kwanza(c.preco)+'?';
     painel.append(valor);card.append(painel);abrirCompra.hidden=true;
     botao(painel,'Confirmar compra',async()=>{
      if(ocupado||sinal.aborted)return;ocupado=true;
      const botoes=[...lista.querySelectorAll('button:not(:disabled)')];botoes.forEach(b=>b.disabled=true);
      try{await comprar(c);[catalogo,mercado]=await Promise.all([consultar(),consultarMercado()]);atualizarCasas();if(!sinal.aborted)mostrar()}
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
