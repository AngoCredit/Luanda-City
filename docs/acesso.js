const acessoInicial = (() => {
 const dialogo = document.querySelector('#acesso-overlay');
 const form = dialogo.querySelector('form');
 const campos = form.elements;
 const enviar = form.querySelector('[type=submit]');
 const visitante = dialogo.querySelector('#acesso-visitante');
 const continuar = dialogo.querySelector('#acesso-continuar');
 const conta = dialogo.querySelector('#acesso-conta');
 const cartao = dialogo.querySelector('#acesso-cartao');
 const estado = dialogo.querySelector('#acesso-status');
 const titulo = dialogo.querySelector('#acesso-titulo');
 const olho = form.querySelector('.acesso-olho');
 const google = form.querySelector('.acesso-google');
 const audio = dialogo.querySelector('audio');
 const som = dialogo.querySelector('#acesso-musica');
 const callback = new URL(location.pathname, location.origin).href;
 let modo = 'entrar';
 let ocupado = false;
 let somAtivo = true;
 let sessaoRetorno = null;
 let resolverJogo, rejeitarJogo;
 const jogo = new Promise((resolve, reject) => {
  resolverJogo = resolve;
  rejeitarJogo = reject;
 });
 jogo.catch(() => {});

 audio.volume = .5;
 function estadoSom() {
  som.textContent = audio.error ? 'Trilha indisponível' : audio.paused ? 'Ativar som · 50%' : 'Silenciar som · 50%';
  som.setAttribute('aria-pressed', String(!audio.paused));
 }
 async function tocar() {
  if (!somAtivo || !dialogo.open || !audio.paused) return;
  try { await audio.play() } catch {}
  estadoSom();
 }
 function tocarNaInteracao(e) {
  if (!dialogo.contains(e.target) || som.contains(e.target)) return;
  if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Tab')) return;
  tocar();
 }
 function fechar() {
  dialogo.close();
  audio.pause();
  document.querySelector('canvas').focus();
 }
 som.onclick = () => {
  somAtivo = audio.paused;
  if (somAtivo) tocar();
  else audio.pause();
 };
 for (const evento of ['play', 'pause', 'error']) audio.addEventListener(evento, estadoSom);
 dialogo.addEventListener('click', tocarNaInteracao, true);
 dialogo.addEventListener('keydown', tocarNaInteracao, true);
 dialogo.addEventListener('cancel', e => e.preventDefault());
 dialogo.showModal();
 tocar();

 const textos = {
  entrar: ['Acesso ao jogo', 'Iniciar sessão'],
  registar: ['Criar conta', 'Registar agora'],
  personagem: ['Criar personagem', 'Entrar no mundo aberto'],
  recuperar: ['Recuperar palavra-passe', 'Enviar link'],
  nova: ['Nova palavra-passe', 'Guardar palavra-passe']
 };
 function mostrarConta(abrir) {
  cartao.hidden = !abrir;
  conta.setAttribute('aria-expanded', String(abrir));
  conta.textContent = abrir ? 'Ocultar formulário' : 'A minha conta';
  if (abrir) titulo.focus();
  else {
   campos.password.value = '';
   estado.textContent = '';
   conta.focus();
  }
 }
 function definirModo(novo) {
  modo = novo;
  const login = modo === 'entrar';
  const registo = modo === 'registar';
  const personagem = modo === 'personagem';
  const senha = login || registo || modo === 'nova';
  const mostrar = (input, ativo, seletor) => {
   input.disabled = !ativo;
   input.required = ativo;
   input.closest(seletor).hidden = !ativo;
  };
  mostrar(campos.email, !personagem && modo !== 'nova', '.acesso-campo');
  mostrar(campos.password, senha, '.acesso-campo');
  mostrar(campos.nome, registo || personagem, '.acesso-campo');
  mostrar(campos.nascimento, registo || personagem, '.acesso-campo');
  for (const elemento of form.querySelectorAll('.acesso-opcoes,.acesso-ou,.acesso-google,.acesso-registo')) elemento.hidden = !login;
  form.querySelector('.acesso-voltar').hidden = login || modo === 'nova';
  campos.password.value = '';
  campos.password.type = 'password';
  campos.password.minLength = login ? 0 : 6;
  campos.password.autocomplete = login ? 'current-password' : 'new-password';
  olho.setAttribute('aria-pressed', 'false');
  olho.setAttribute('aria-label', 'Mostrar palavra-passe');
  titulo.textContent = textos[modo][0];
  enviar.textContent = textos[modo][1];
  estado.textContent = '';
  mostrarConta(true);
 }
 function mensagem(erro) {
  const codigo = erro.code;
  if (codigo === 'invalid_credentials') return 'Confirma o email e a palavra-passe.';
  if (codigo === 'email_not_confirmed') return 'Confirma o teu email antes de iniciares sessão.';
  return erro.message || 'Não foi possível concluir o pedido.';
 }
 async function executar(acao) {
  if (ocupado) return;
  ocupado = enviar.disabled = visitante.disabled = continuar.disabled = conta.disabled = google.disabled = true;
  estado.textContent = 'A aguardar…';
  try { await acao(await jogo) }
  catch (erro) { estado.textContent = mensagem(erro) }
  finally { ocupado = enviar.disabled = visitante.disabled = continuar.disabled = conta.disabled = google.disabled = false }
 }
 conta.onclick = () => {
  if (cartao.hidden) definirModo(modo === 'nova' && sessaoRetorno ? 'nova' : 'entrar');
  else mostrarConta(false);
 };
 olho.onclick = () => {
  const visivel = campos.password.type === 'password';
  campos.password.type = visivel ? 'text' : 'password';
  olho.setAttribute('aria-pressed', String(visivel));
  olho.setAttribute('aria-label', visivel ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe');
 };
 form.querySelectorAll('[data-acesso-modo]').forEach(botao => {
  botao.onclick = () => { if (!ocupado) definirModo(botao.dataset.acessoModo) };
 });
 visitante.onclick = () => executar(api => { api.visitante(); fechar() });
 continuar.onclick = () => executar(async api => {
  if (await api.retomar()) fechar();
  else definirModo('personagem');
 });
 google.onclick = () => executar(async api => {
  const disponivel = await api.google(callback);
  if (!disponivel) estado.textContent = 'A entrada com Google ainda está desativada. Podes entrar com email.';
 });
 form.onsubmit = e => {
  e.preventDefault();
  const dados = new FormData(form);
  const email = String(dados.get('email') || '').trim();
  const senha = String(dados.get('password') || '');
  executar(async api => {
   if (modo === 'recuperar') {
    await api.recuperar(email, callback);
    estado.textContent = 'Se existir uma conta para este email, receberás um link de recuperação.';
    return;
   }
   if (modo === 'nova') {
    await api.novaSenha(senha, sessaoRetorno);
    sessaoRetorno = null;
    definirModo('entrar');
    estado.textContent = 'Palavra-passe atualizada. Inicia sessão.';
    return;
   }
   if (modo === 'registar' || modo === 'personagem') {
    const nome = String(dados.get('nome') || '').trim();
    const nascimento = String(dados.get('nascimento') || '');
    const resultado = await api.registar({email, senha, nome, nascimento, callback});
    if (resultado === 'confirmar') {
     definirModo('entrar');
     estado.textContent = 'Confirma a conta pelo link enviado para o teu email.';
     return;
    }
   } else if (!await api.entrar(email, senha, dados.has('lembrar'))) {
    definirModo('personagem');
    estado.textContent = 'A tua conta está confirmada. Cria a personagem para entrares no jogo.';
    return;
   }
   fechar();
  });
 };
 const retorno = new URLSearchParams(location.hash.slice(1));
 if (retorno.has('access_token') || retorno.has('error')) {
  history.replaceState(null, '', location.pathname + location.search);
  if (retorno.has('error')) estado.textContent = 'O link de acesso falhou ou expirou. Pede um novo link.';
  else {
   const sessao = {
    access_token: retorno.get('access_token'),
    refresh_token: retorno.get('refresh_token'),
    expires_at: Number(retorno.get('expires_at')) || Date.now()/1000 + Number(retorno.get('expires_in'))
   };
   if (retorno.get('type') === 'recovery') {
    sessaoRetorno = sessao;
    definirModo('nova');
   } else executar(async api => {
    if (await api.retornar(sessao)) fechar();
    else definirModo('personagem');
   });
  }
 }
 return {
  get aberto() { return dialogo.open },
  pronto(api) {
   continuar.hidden = !api.sessaoGuardada;
   resolverJogo(api);
  },
  falhou(erro) {
   rejeitarJogo(erro);
   estado.textContent = 'O jogo não carregou. Atualiza a página para tentar novamente.';
  }
 };
})();
