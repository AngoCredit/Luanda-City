function criarTelemovel(abrirMapa,contactos){
 const botao=document.createElement('button');botao.id='abrir-telefone';botao.textContent='Telemóvel (T)';
 const dlg=document.createElement('dialog');dlg.id='telefone';dlg.setAttribute('aria-labelledby','telefone-titulo');
 dlg.innerHTML=`<header><h2 id="telefone-titulo">Telemóvel</h2><button data-fechar aria-label="Fechar telemóvel">Fechar</button></header>
 <nav aria-label="Aplicações"><button data-mapa>Mapa</button><button data-amigos>Amigos</button><button data-servicos>Serviços públicos</button><a href="https://wa.me/351936924849" target="_blank" rel="noopener noreferrer">Suporte no WhatsApp ↗</a></nav>
 <section data-contactos hidden><h3>Amigos do jogo</h3><p role="status"></p><ul></ul></section>
 <section data-lista hidden><h3>Serviços públicos de Angola</h3>
 <p><strong>EPAL · Água de Luanda</strong><br><a href="tel:+244921553333">Ligar para +244 921 553 333</a> · <a href="https://www.epal.co.ao/contactos.php" target="_blank" rel="noopener">Contactos oficiais</a></p>
 <p><strong>ENDE · Eletricidade</strong><br><a href="https://sepe.gov.ao/catalogo/eservicos/fale-com-o-provedor-do-cliente-ende" target="_blank" rel="noopener">Contactar o provedor do cliente ↗</a></p></section>`;
 document.body.append(botao,dlg);
 const amigos=dlg.querySelector('[data-contactos]'),servicos=dlg.querySelector('[data-lista]'),lista=amigos.querySelector('ul'),estado=amigos.querySelector('p');
 let pedido=0;
 function abrir(){amigos.hidden=true;servicos.hidden=true;dlg.showModal()}
 botao.onclick=abrir;dlg.querySelector('[data-fechar]').onclick=()=>dlg.close();
 dlg.querySelector('[data-mapa]').onclick=abrirMapa;
 dlg.querySelector('[data-servicos]').onclick=()=>{pedido++;amigos.hidden=true;servicos.hidden=false};
 dlg.querySelector('[data-amigos]').onclick=async()=>{
  const atual=++pedido;servicos.hidden=true;amigos.hidden=false;lista.replaceChildren();estado.textContent='A carregar contactos…';
  try{const rows=await contactos();if(atual!==pedido)return;
   if(rows===null){estado.textContent='Entra na tua conta em Vida em Luanda para veres os teus amigos.';return}
   estado.textContent=rows.length?'':'Ainda não tens amizades aceites.';
   for(const {nome} of rows){const li=document.createElement('li');li.textContent=nome;lista.append(li)}
  }catch{if(atual===pedido)estado.textContent='Não foi possível carregar os contactos. Toca em Amigos para tentar novamente.'}
 };
 dlg.addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='KeyT'&&!e.repeat){e.preventDefault();dlg.close()}});
 dlg.onclose=()=>{pedido++;lista.replaceChildren();botao.focus()};
 window.addEventListener('keydown',e=>{
  if(e.code==='KeyT'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!document.querySelector('dialog[open]')&&!e.target.closest('input,textarea,select,[contenteditable=true]')){
   e.preventDefault();e.stopImmediatePropagation();abrir()
  }
 },true);
 return dlg
}
