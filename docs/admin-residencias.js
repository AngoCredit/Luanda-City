function criarAdminResidencias({pedido,executar}){
 const painel=document.querySelector('#gestao-residencias'),lista=painel.querySelector('[data-residencias]');
 const estado=painel.querySelector('output');
 function mostrar(casas){
  lista.replaceChildren();
  for(const c of casas){
   const form=document.createElement('form'),nome=document.createElement('strong');
   const rotulo=document.createElement('label'),preco=document.createElement('input');
   const venda=document.createElement('label'),ativa=document.createElement('input'),botao=document.createElement('button');
   nome.textContent=c.nome;rotulo.textContent='Preço (AOA)';venda.textContent='Disponível para compra';
   preco.type='number';preco.min=1;preco.max=100000000;preco.required=true;preco.value=c.preco;
   ativa.type='checkbox';ativa.checked=c.ativa;botao.textContent='Guardar residência';
   rotulo.append(preco);venda.append(ativa);form.append(nome,rotulo,venda,botao);lista.append(form);
   form.onsubmit=e=>{
    e.preventDefault();
    executar(async()=>{
     const atualizadas=await pedido({id:c.id,preco:preco.valueAsNumber,ativa:ativa.checked});
     const atual=atualizadas.find(n=>n.id===c.id);
     if(!atual)throw Error('Residência indisponível.');
     preco.value=atual.preco;ativa.checked=atual.ativa;
     estado.textContent=c.nome+' · Preço guardado.';
     return 'Alterações guardadas.'
    });
   }
  }
  estado.textContent=casas.length+' residências';
 }
 painel.ontoggle=()=>{
  if(painel.open)executar(async()=>{mostrar(await pedido(null))});
 };
}
