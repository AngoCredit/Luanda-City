function criarAdminCarros({pedido,enviar,executar}){
 const form=document.querySelector('#form-carro'),catalogo=document.querySelector('#lista-carros'),estado=document.querySelector('#estado-catalogo-carros');
 const detalhes=document.querySelector('#gestao-carros');
 let id='',visual='',origem='',linhas=[];
 function editar(c={}){
  id=c.id??'';visual=c.visual??'';origem=c.origem??'';
  form.reset();form.nome.value=c.nome??'';form.preco.value=c.preco??'';
  form.modelo.value=c.modelo??'glb';form.ativo.checked=c.ativo??true;
  estado.textContent=origem?'Ficheiro Blender associado.':'';
 }
 function mostrar(catalogo0){
  linhas=catalogo0;catalogo.replaceChildren();
  for(const c of linhas){
   const item=document.createElement('li'),b=document.createElement('button');
   b.type='button';b.className='sec';b.textContent=c.nome+' · '+kwanza(c.preco)+(c.ativo?'':' · Inativo');
   b.onclick=()=>editar(c);item.append(b);catalogo.append(item);
  }
 }
 detalhes.addEventListener('toggle',()=>{if(detalhes.open)executar(async()=>{mostrar(await pedido())})});
 document.querySelector('#novo-carro').onclick=()=>editar();
 form.onsubmit=e=>{
  e.preventDefault();
  executar(async()=>{
   if(!id)id='carro-'+crypto.randomUUID();
   const blend=form.blend.files[0],glb=form.glb.files[0],modelo=form.modelo.value;
   if(blend)origem=await enviar(blend,'blend');
   if(glb)visual=await enviar(glb,'glb');
   if(modelo==='glb'&&!visual)throw Error('Exporta o carro no Blender como GLB e anexa o modelo do jogo.');
   const dados={id,nome:form.nome.value.trim(),preco:form.preco.valueAsNumber,modelo,visual:visual||null,origem:origem||null,ativo:form.ativo.checked};
   mostrar(await pedido(dados));
   editar(linhas.find(c=>c.id===id));return 'Carro guardado no catálogo.';
  });
 };
}
