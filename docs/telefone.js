function criarTelemovel(abrirMapa,contactos,config){
 const botao=document.createElement('button');botao.id='abrir-telefone';botao.textContent=modoToque.matches?'Telemóvel':'Telemóvel · T';
 const dlg=document.createElement('dialog');dlg.id='telefone';dlg.setAttribute('aria-labelledby','telefone-titulo');
 dlg.innerHTML=`<header class="telefone-topo"><div><small data-hora></small><h2 id="telefone-titulo">Luanda Link</h2></div><button data-fechar aria-label="Fechar telemóvel">×</button></header>
 <div class="telefone-corpo"><section data-inicio><nav aria-label="Aplicações">
  <button data-mapa><i class="app-mapa" aria-hidden="true">⌖</i>Mapa</button>
  <button data-jogo><i class="app-jogo" aria-hidden="true">▰</i>Jogo</button>
  <button data-amigos><i class="app-amigos" aria-hidden="true">✦</i>Amigos</button>
  <button data-servicos><i class="app-servicos" aria-hidden="true">◈</i>Serviços</button>
  <button data-definicoes><i class="app-def" aria-hidden="true">⚙</i>Definições</button>
  <a href="https://wa.me/351936924849" target="_blank" rel="noopener noreferrer"><i class="app-suporte" aria-hidden="true">↗</i>Suporte</a>
 </nav></section>
 <section data-controlos hidden><h3>Jogo e cidade</h3><div data-tempo></div><div data-radio></div>
  <small>NPC adaptados de <a href="https://sketchfab.com/3d-models/citizen-npc-pack-1-character-lowpoly-mobile-711ee48bcf80426bbf98ad01e1b9da1c" target="_blank" rel="noopener">Citizen NPC Pack 1, de 00amza</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></small>
 </section>
 <section data-config hidden><h3>Definições</h3>
  <label class="telefone-check"><input type="checkbox" name="som"> Som do jogo</label>
  <label>Volume geral <output for="telefone-volume"></output><input id="telefone-volume" name="volume" type="range" min="0" max="100"></label>
  <label>Ambiente e mar <output for="telefone-ambiente"></output><input id="telefone-ambiente" name="ambiente" type="range" min="0" max="100"></label>
  <label>Motor e pneus <output for="telefone-motor"></output><input id="telefone-motor" name="motor" type="range" min="0" max="100"></label>
  <label>Rádio <output for="telefone-radio"></output><input id="telefone-radio" name="radio" type="range" min="0" max="100"></label>
  <label>Sensibilidade da câmara <output for="telefone-camera"></output><input id="telefone-camera" name="camera" type="range" min="50" max="200"></label>
  <label>Resolução 3D <output for="telefone-qualidade"></output><input id="telefone-qualidade" name="qualidade" type="range" min="50" max="100" step="10"></label>
  <button data-restaurar>Restaurar predefinições</button>
  <details class="telefone-comando">
   <summary>Comando USB ou Bluetooth <span data-comando-estado></span></summary>
   <p>Liga o comando com um cabo USB de dados ou emparelha-o por Bluetooth. Depois, prime um botão com o jogo aberto para o navegador o reconhecer.</p>
   <p>Analógico esquerdo: movimento ou direção. Direito: câmara. L3: alternar corrida. R3: recentrar.</p>
   <p>✕ saltar · ○ agachar ou travão de mão · □ interagir · △ entrar ou sair do carro.</p>
   <p>L2 travar ou recuar · R2 acelerar · L1 mapa · R1 telemóvel · Options pausa.</p>
   <p>Share ou Select alterna o plano da câmara.</p>
   <p>L2 + □ ativa a capoeira quando estás a pé e parado.</p>
  </details>
 </section>
 <section data-contactos hidden><h3>Amigos do jogo</h3><p role="status"></p><ul></ul></section>
 <section data-lista hidden><h3>Serviços da cidade</h3><p>Pede assistência ou viaja de candongueiro entre paragens.</p>
 <label>Serviço <select data-tipo></select></label><label hidden>Paragem de origem <select data-origem></select></label><label>Destino da viagem <select data-destino></select></label>
 <button data-solicitar>Solicitar serviço</button><button data-atender hidden></button><button data-cancelar hidden>Cancelar pedido</button>
 <output aria-live="polite"></output><small data-bolsa></small></section></div>
 <footer><button data-voltar hidden>‹ Aplicações</button><span aria-hidden="true"></span></footer>`;
 document.body.append(botao,dlg);
 const amigos=dlg.querySelector('[data-contactos]'),servicos=dlg.querySelector('[data-lista]'),lista=amigos.querySelector('ul'),estado=amigos.querySelector('p');
 const inicio=dlg.querySelector('[data-inicio]'),controlos=dlg.querySelector('[data-controlos]'),
  ajustes=dlg.querySelector('[data-config]'),voltar=dlg.querySelector('[data-voltar]');
 const painelJogo=document.querySelector('#painel-jogo');
 controlos.append(painelJogo);
 painelJogo.hidden=false;
 const corpo=dlg.querySelector('.telefone-corpo'),grelha=inicio.querySelector('nav');
 const aplicacoes=new Map();
 let pedido=0,appEmCurso=null;
 function abrirApp(app){
  pedido++;appEmCurso?.abort();appEmCurso=null;
  for(const secao of corpo.children)secao.hidden=secao!==app;
  voltar.hidden=app===inicio;
  dlg.querySelector('.telefone-corpo').scrollTop=0;
 }
 function abrir(){
  if(dlg.open||document.querySelector('dialog[open]'))return;
  abrirApp(inicio);sincronizar();
  dlg.querySelector('[data-hora]').textContent=new Intl.DateTimeFormat('pt-AO',{timeZone:'Africa/Luanda',hour:'2-digit',minute:'2-digit'}).format(new Date());
  dlg.showModal();
 }
 botao.onclick=abrir;dlg.querySelector('[data-fechar]').onclick=()=>dlg.close();
 voltar.onclick=()=>abrirApp(inicio);
 function registarAplicacao({id,nome,icone,abrir}){
  const secao=document.createElement('section'),botao=document.createElement('button'),marca=document.createElement('i');
  secao.setAttribute('data-'+id,'');secao.hidden=true;corpo.append(secao);
  botao.type='button';botao.setAttribute('data-app-'+id,'');
  marca.className='app-'+id;marca.setAttribute('aria-hidden','true');marca.textContent=icone;
  botao.append(marca,nome);grelha.append(botao);
  aplicacoes.set(id,{secao,abrir});
  botao.onclick=()=>abrirAplicacao(id);
  return secao;
 }
 function abrirAplicacao(id){
  const app=aplicacoes.get(id);
  if(!app)return;
  abrirApp(app.secao);appEmCurso=new AbortController();
  app.abrir(app.secao,appEmCurso.signal);
 }
 dlg.querySelector('[data-jogo]').onclick=()=>abrirApp(controlos);
 dlg.querySelector('[data-mapa]').onclick=()=>{dlg.close();abrirMapa()};
 dlg.querySelector('[data-servicos]').onclick=()=>abrirApp(servicos);
 dlg.querySelector('[data-definicoes]').onclick=()=>{sincronizar();abrirApp(ajustes)};
 const campos=[...ajustes.querySelectorAll('input')];
 function sincronizar(){
  for(const campo of campos){
   if(campo.type==='checkbox')campo.checked=config.valores[campo.name];
   else{
    campo.value=config.valores[campo.name];
    campo.previousElementSibling.value=campo.value+'%';
   }
  }
 }
 ajustes.oninput=({target:campo})=>{
  if(!campos.includes(campo))return;
  config.mudar(campo.name,campo.type==='checkbox'?campo.checked:Number(campo.value));
  sincronizar();
 };
 ajustes.querySelector('[data-restaurar]').onclick=()=>{config.restaurar();sincronizar()};
 dlg.querySelector('[data-amigos]').onclick=async()=>{
  abrirApp(amigos);
  const atual=pedido;lista.replaceChildren();estado.textContent='A carregar contactos…';
  try{const rows=await contactos();if(atual!==pedido)return;
   if(rows===null){estado.textContent='Entra na tua conta em Vida em Luanda para veres os teus amigos.';return}
   estado.textContent=rows.length?'':'Ainda não tens amizades aceites.';
   for(const {nome} of rows){const li=document.createElement('li');li.textContent=nome;lista.append(li)}
  }catch{if(atual===pedido)estado.textContent='Não foi possível carregar os contactos. Toca em Amigos para tentar novamente.'}
 };
 dlg.addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='KeyT'&&!e.repeat){e.preventDefault();dlg.close()}});
 dlg.onclose=()=>{
  if(dlg.open)return;
  pedido++;appEmCurso?.abort();appEmCurso=null;lista.replaceChildren();
  if(!document.querySelector('dialog[open]'))document.querySelector('body>canvas').focus();
 };
 window.addEventListener('keydown',e=>{
  if(e.code==='KeyT'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!document.querySelector('dialog[open]')&&!e.target.closest('input,textarea,select,[contenteditable=true]')){
   e.preventDefault();e.stopImmediatePropagation();abrir()
  }
 },true);
 return {dlg,registarAplicacao,abrirAplicacao}
}
