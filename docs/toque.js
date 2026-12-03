const modoToque = matchMedia('(pointer: coarse)');

function criarJoystick(base, soHorizontal = () => false) {
 const haste = base.firstElementChild;
 let ponteiro = null, x = 0, y = 0;
 function parar() {
  if (ponteiro === null) return;
  const anterior = ponteiro;
  ponteiro = null;
  x = y = 0;
  haste.style.transform = '';
  if (anterior !== null && base.hasPointerCapture(anterior)) base.releasePointerCapture(anterior);
 }
 function mover(evento) {
  if (evento.pointerId !== ponteiro) return;
  const area = base.getBoundingClientRect(), raio = area.width * .32;
  const dx = (evento.clientX - area.left - area.width / 2) / raio;
  const dy = soHorizontal() ? 0 : (evento.clientY - area.top - area.height / 2) / raio;
  const distancia = Math.hypot(dx, dy), limite = Math.max(1, distancia);
  haste.style.transform = `translate(${dx / limite * raio}px,${dy / limite * raio}px)`;
  const intensidade = Math.max(0, Math.min(1, (distancia - .16) / .84));
  x = distancia ? dx / distancia * intensidade : 0;
  y = distancia ? dy / distancia * intensidade : 0;
 }
 base.addEventListener('pointerdown', evento => {
  if (evento.button !== 0 || ponteiro !== null) return;
  ponteiro = evento.pointerId;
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
