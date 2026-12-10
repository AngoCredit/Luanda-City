function criarAdminEstabelecimentos({pedido,executar}){
 const painel=document.querySelector('#gestao-estabelecimentos');
 const pesquisa=painel.querySelector('input[type=search]');
 const lista=painel.querySelector('[data-estabelecimentos]');
 const estado=painel.querySelector('output');
 const tipos={cafe:'Café',hamburgueria:'Hamburgueria',supermercado:'Supermercado'};
 const normalizar=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const registos=new Map();

 function filtrar(){
  const termo=normalizar(pesquisa.value.trim());
  let encontrados=0;
  for(const [form,chave] of registos){
   form.hidden=!chave.includes(termo);
   if(!form.hidden)encontrados++;
  }
  estado.textContent=encontrados+' de '+registos.size+' estabelecimentos';
 }

 function mostrar(catalogo){
  lista.replaceChildren();registos.clear();
  for(const negocio of catalogo){
   const form=document.createElement('form'),identidade=document.createElement('div'),nome=document.createElement('strong');
   const situacao=document.createElement('small'),rotulo=document.createElement('label'),preco=document.createElement('input');
   const venda=document.createElement('label'),ativa=document.createElement('input'),guardar=document.createElement('button');
   nome.textContent=negocio.nome;
   situacao.textContent=tipos[negocio.tipo]+' · '+(negocio.proprietario?'Proprietário: '+negocio.proprietario:'Sem proprietário');
   identidade.append(nome,document.createElement('br'),situacao);
   rotulo.textContent='Preço (Kz)';preco.type='number';preco.min=1;preco.max=999999999;preco.required=true;preco.value=negocio.preco;
   venda.textContent='À venda quando livre';ativa.type='checkbox';ativa.checked=negocio.ativa;
   guardar.textContent='Guardar';
   rotulo.append(preco);venda.append(ativa);form.append(identidade,rotulo,venda,guardar);lista.append(form);
   registos.set(form,normalizar([negocio.nome,tipos[negocio.tipo],negocio.proprietario??''].join(' ')));
   form.onsubmit=e=>{
    e.preventDefault();
    executar(async()=>{
     const catalogo=await pedido({id:negocio.id,preco:preco.valueAsNumber,ativa:ativa.checked});
     const guardado=catalogo.find(item=>item.id===negocio.id);
     if(!guardado)throw Error('Estabelecimento indisponível.');
     preco.value=guardado.preco;ativa.checked=guardado.ativa;
     estado.textContent=guardado.nome+' · Alterações guardadas.';
     return 'Estabelecimento atualizado.';
    });
   };
  }
  filtrar();
 }
 pesquisa.oninput=filtrar;
 painel.ontoggle=()=>{
  if(painel.open)executar(async()=>{mostrar(await pedido(null))});
 };
}
