function criarAppEstabelecimentos({sessao,entrar,consultar,comprar,marcar}){
 const categorias={supermercado:'Supermercado',cafe:'Café',hamburgueria:'Hamburgueria'};
 const moeda=new Intl.NumberFormat('pt-AO');
 const valor=n=>moeda.format(n)+' Kz';
 const normalizar=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 return async function abrir(secao,sinal){
  secao.innerHTML='<h3>Estabelecimentos</h3>';
  if(!sessao()){
   const botao=document.createElement('button');
   botao.type='button';botao.textContent='Entrar em Vida em Luanda';
   botao.onclick=entrar;secao.append(botao);return;
  }
  secao.insertAdjacentHTML('beforeend','<p data-saldo></p><label>Pesquisar <input type="search" data-pesquisa></label><label>Categoria <select><option value="">Todas</option><option value="supermercado">Supermercados</option><option value="cafe">Cafés</option><option value="hamburgueria">Hamburguerias</option></select></label><label class="telefone-check"><input type="checkbox" data-meus> Os meus estabelecimentos</label><p role="status"></p><div data-negocios></div>');
  const saldo=secao.querySelector('[data-saldo]'),pesquisa=secao.querySelector('[data-pesquisa]');
  const filtro=secao.querySelector('select'),meus=secao.querySelector('[data-meus]');
  const mensagem=secao.querySelector('[role=status]'),lista=secao.querySelector('[data-negocios]');
  let estado,confirmar=null,pendente=false;
  function botao(nome,acao,desativado=false){
   const b=document.createElement('button');
   b.type='button';b.textContent=nome;b.onclick=acao;b.disabled=desativado;
   return b;
  }
  function desenhar(){
   if(!estado||sinal.aborted)return;
   saldo.textContent='Saldo disponível '+valor(estado.saldo);
   lista.replaceChildren();
   const termo=normalizar(pesquisa.value.trim());
   const resultados=estado.catalogo.filter(p=>
    (!filtro.value||p.tipo===filtro.value)&&(!meus.checked||p.meu)&&normalizar(p.nome).includes(termo));
   if(!resultados.length){lista.textContent='Nenhum estabelecimento encontrado.';return}
   for(const p of resultados){
    const grupo=document.createElement('article'),titulo=document.createElement('h4'),informacao=document.createElement('p');
    titulo.textContent=p.nome;
    informacao.textContent=categorias[p.tipo]+' · '+(p.meu?'Meu estabelecimento':p.disponivel?valor(p.preco):'Já adquirido');
    grupo.append(titulo,informacao,botao('Ver no mapa',()=>marcar({osm:p.id,name:p.nome,x:p.x,z:p.z})));
    if(p.disponivel&&confirmar===p.id){
     grupo.append(botao('Confirmar compra por '+valor(p.preco),()=>adquirir(p),pendente),
      botao('Cancelar',()=>{confirmar=null;desenhar()},pendente));
    }else if(p.disponivel){
     grupo.append(botao(estado.saldo<p.preco?'Saldo insuficiente':'Comprar',()=>{
      confirmar=p.id;desenhar();
      lista.querySelector('button[data-confirmar]')?.focus();
     },pendente||estado.saldo<p.preco));
    }
    if(confirmar===p.id&&p.disponivel)grupo.querySelectorAll('button')[1].dataset.confirmar='';
    lista.append(grupo);
   }
  }
  async function adquirir(p){
   if(pendente||sinal.aborted)return;
   pendente=true;mensagem.textContent='A processar a compra…';desenhar();
   try{
    const resultado=await comprar(p);
    if(sinal.aborted)return;
    estado.saldo=resultado.saldo;p.disponivel=false;p.meu=true;
    mensagem.textContent=p.nome+' foi adquirido.';
   }catch(erro){
    if(sinal.aborted)return;
    mensagem.textContent=erro.message;
    try {estado=await consultar()} catch {}
   }finally{
    pendente=false;confirmar=null;desenhar();
   }
  }
  pesquisa.oninput=filtro.onchange=meus.onchange=desenhar;
  async function carregar(){
   mensagem.textContent='A carregar estabelecimentos…';lista.replaceChildren();
   try{
    estado=await consultar();
    if(sinal.aborted)return;
    mensagem.textContent='';desenhar();
   }catch(erro){
    if(sinal.aborted)return;
    mensagem.textContent=erro.message;
    lista.append(botao('Tentar novamente',carregar));
   }
  }
  await carregar();
 };
}
