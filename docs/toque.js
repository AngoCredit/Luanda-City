const modoToque = matchMedia('(pointer: coarse)');

function eixosAnalogicos(dx, dy, zona) {
 const distancia = Math.hypot(dx, dy);
 const intensidade = Math.max(0, Math.min(1, (distancia - zona) / (1 - zona)));
 return distancia ? [dx / distancia * intensidade, dy / distancia * intensidade] : [0, 0];
}

function criarJoystick(base, soHorizontal = () => false) {
 const haste = base.firstElementChild;
 let ponteiro = null, origemX = 0, origemY = 0, raio = 1, x = 0, y = 0;
 function parar() {
  if (ponteiro === null) return;
  const anterior = ponteiro;
  ponteiro = null;
  x = y = 0;
  haste.style.transform = '';
  base.classList.remove('ativo');
  if (anterior !== null && base.hasPointerCapture(anterior)) base.releasePointerCapture(anterior);
 }
 function mover(evento) {
  if (evento.pointerId !== ponteiro) return;
  const dx = (evento.clientX - origemX) / raio;
  const dy = soHorizontal() ? 0 : (evento.clientY - origemY) / raio;
  const limite = Math.max(1, Math.hypot(dx, dy));
  haste.style.transform = `translate(${dx / limite * raio}px,${dy / limite * raio}px)`;
  [x, y] = eixosAnalogicos(dx, dy, .10);
 }
 base.addEventListener('pointerdown', evento => {
  if (evento.button !== 0 || ponteiro !== null) return;
  ponteiro = evento.pointerId;
  origemX = evento.clientX;
  origemY = evento.clientY;
  raio = base.getBoundingClientRect().width * .34;
  base.classList.add('ativo');
  base.setPointerCapture(ponteiro);
  mover(evento);
 });
 base.addEventListener('pointermove', mover);
 for (const nome of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  base.addEventListener(nome, evento => { if (evento.pointerId === ponteiro) parar() });
 }
 window.addEventListener('blur', parar);
 return { parar, get x() { return x }, get y() { return y } };
}

function criarCorrida(botao) {
 function definir(correndo) {
  botao.setAttribute('aria-pressed', String(correndo));
 }
 function alternar() { definir(!ativa()) }
 botao.onclick = alternar;
 function ativa() { return botao.getAttribute('aria-pressed') === 'true' }
 return { ativa, alternar, parar() { definir(false) } };
}

function criarComando() {
 let indice = null, anteriores = 0, bloqueado = false;
 const vazio = { x: 0, y: 0, camX: 0, camY: 0, acelerar: 0, travar: 0, mao: false, novos: 0, estado: '' };
 const indisponivel = { ...vazio, estado: 'Indisponível neste navegador' };
 const semMapa = { ...vazio, estado: 'Detetado sem mapeamento compatível' };
 return function ler() {
  if (bloqueado || !navigator.getGamepads) return indisponivel;
  if (document.hidden) { indice = null; return vazio }
  let lista;
  try { lista = navigator.getGamepads() }
  catch { bloqueado = true; return indisponivel }
  const anterior = lista[indice];
  const pad = anterior?.connected && anterior.mapping === 'standard'
   ? anterior : Array.prototype.find.call(lista, atual => atual?.connected && atual.mapping === 'standard');
  if (!pad) {
   indice = null;
   return Array.prototype.some.call(lista, atual => atual?.connected) ? semMapa : vazio;
  }
  const valor = n => pad.buttons[n]?.value || 0;
  let botoes = 0;
  for (let i = 0; i < 16; i++) if (pad.buttons[i]?.pressed) botoes |= 1 << i;
  const novos = indice === pad.index ? botoes & ~anteriores : 0;
  indice = pad.index;
  anteriores = botoes;
  const [x,y] = eixosAnalogicos(pad.axes[0] || 0, pad.axes[1] || 0, .17);
  const [camX,camY] = eixosAnalogicos(pad.axes[2] || 0, pad.axes[3] || 0, .19);
  const [setaX,setaY] = eixosAnalogicos(Number(valor(15)>.5)-Number(valor(14)>.5), Number(valor(13)>.5)-Number(valor(12)>.5), 0);
  return {
   x: x || y ? x : setaX, y: x || y ? y : setaY, camX, camY, novos,
   acelerar: valor(7), travar: valor(6),
   mao: Boolean(botoes & (1 << 1)), estado: 'Ligado'
  };
 };
}

function ligarPedais(botoes) {
 const premidos = new Set();
 for (const botao of botoes) {
  let ponteiro = null;
  function soltar(evento) {
   if (evento.pointerId !== ponteiro) return;
   ponteiro = null;
   premidos.delete(botao.dataset.pedal);
  }
  botao.addEventListener('pointerdown', evento => {
   if (evento.button !== 0 || ponteiro !== null) return;
   ponteiro = evento.pointerId;
   botao.setPointerCapture(ponteiro);
   premidos.add(botao.dataset.pedal);
  });
  for (const nome of ['pointerup', 'pointercancel', 'lostpointercapture']) botao.addEventListener(nome, soltar);
  window.addEventListener('blur', () => { ponteiro = null; premidos.clear() });
 }
 return premidos;
}
