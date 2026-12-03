function criarAppGaragem({sessao,pedido,jogador,agir,entrar}){
 return async function abrir(secao,sinal){
  secao.innerHTML='<h3>Carros e garagem</h3><output role="status"></output><div class="garagem-lista"></div>';
  const lista=secao.querySelector('.garagem-lista'),estado=secao.querySelector('output');
  function botao(pai,nome,fn){
   const b=document.createElement('button');b.type='button';b.textContent=nome;b.onclick=fn;pai.append(b);
  }
  if(!sessao()){
   estado.textContent='Entra em Vida em Luanda com a tua conta para comprar carros.';
   botao(lista,'Entrar em Vida em Luanda',entrar);return;
  }
  let catalogo;
  try{const r=await pedido();catalogo=r.catalogo}
  catch(e){if(!sinal.aborted)estado.textContent=e.message;return}
  if(sinal.aborted)return;
  const me=jogador(),garagem=me.garagem??{},proprios=garagem.carros??{};
  const carros=new Map(catalogo.map(c=>[c.id,c]));
  for(const [id,p] of Object.entries(proprios))if(!carros.has(id))carros.set(id,p);
  estado.textContent='Saldo · '+kwanza(me.balance);
  let ocupado=false;
  async function executar(acao,id){
   if(ocupado)return;
   ocupado=true;
   const botoes=[...lista.querySelectorAll('button:not(:disabled)')];botoes.forEach(b=>b.disabled=true);
   try{await agir(acao,id);if(!sinal.aborted)void abrir(secao,sinal)}
   catch(e){if(!sinal.aborted){estado.textContent=e.message;botoes.forEach(b=>b.disabled=false)}}
   finally{ocupado=false}
  }
  for(const [id,p] of carros){
   const card=document.createElement('article'),h=document.createElement('h4'),texto=document.createElement('p');
   const possui=Object.hasOwn(proprios,id);
   h.textContent=p.nome;
   texto.textContent=garagem.equipado===id?'Selecionado para condução':possui?'Na tua garagem':kwanza(p.preco);
   card.append(h,texto);lista.append(card);
   if(garagem.equipado===id)continue;
   if(possui)botao(card,'Selecionar para conduzir',()=>executar('equipar',id));
   else{
    botao(card,'Comprar',()=>{
     const painel=document.createElement('div');painel.className='tarefas-acoes';
     painel.textContent='Confirmar compra por '+kwanza(p.preco)+'?';
     const compra=card.querySelector('button');compra.hidden=true;card.append(painel);
     botao(painel,'Confirmar',()=>executar('comprar',id));
     botao(painel,'Cancelar',()=>{painel.remove();compra.hidden=false});
    });
   }
  }
 }
}
