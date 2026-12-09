/* Luanda City — residência V1. Geometria convertida do GLB Blender fornecido.
 * Coordenadas glTF em metros: x, y (altura), z. Cubos e cilindros de 16 lados.
 * Dados locais de apresentação; nunca são enviados como posição do jogador. */
(function(){
"use strict";
const cores=[[.16,.29,.21],[.88,.88,.85],[.27,.13,.06],[.56,.43,.29],[.09,.24,.42],[.45,.48,.5],[.83,.76,.62],[.025,.025,.03],[.35,.65,.79],[.67,.76,.74],[.58,.21,.08],[.25,.46,.66]];
// [x,y,z,largura,altura,profundidade,material,colisão,circular]
const pecas=[
[-4.9,.65,3,.7,.15,1.05,0],[-5.1,.8,-4.3,.67,.18,.42,1],[-4.3,.8,-4.3,.67,.18,.42,1],[-4.9,.65,1.8,.7,.15,1.05,0],
[4,.5,.55,3.4,1,.7,2,1],[0,-.15,0,12,.3,10,3,1],[5,.09,-4,1.5,.18,1.5,1],
[-5,.65,3.55,1,.55,.23,0,1],[-5,.65,1.25,1,.55,.23,0,1],[-4.7,.85,-4.7,1.9,1.3,.15,2],
[3.3,.45,3.55,.45,.1,.45,2,1],[3.3,.45,2.05,.45,.1,.45,2,1],[-3.5,1.65,-4.85,.05,1.15,.06,1],[3.5,1.65,-4.85,.05,1.15,.06,1],
[-4.7,.25,-3.55,1.8,.5,2.2,2,1],[-4.7,.78,-3.25,1.73,.08,1.5,4],[-4.7,.62,-3.55,1.72,.24,2.1,1],
[4.85,1.17,.7,.21,.025,.21,5,0,1],[4.85,1.17,.4,.21,.025,.21,5,0,1],[5.15,1.17,.7,.21,.025,.21,5,0,1],[5.15,1.17,.4,.21,.025,.21,5,0,1],
[3.5,1.4,0,5,2.8,.14,6,1],[-3.5,1.4,0,5,2.8,.14,6,1],
[-1,1.4,4.15,.14,2.8,1.7,6,1],[-1,1.4,.15,.14,2.8,3.9,6,1],[-1,1.4,-4,.14,2.8,2,6,1],
[1,1.4,4.15,.14,2.8,1.7,6,1],[1,1.4,.15,.14,2.8,3.9,6,1],[1,1.4,-4,.14,2.8,2,6,1],
[2,1.65,-4.88,.9,.8,.04,5],[6,1.4,0,.18,2.8,10,6,1],[5,1.11,.55,.65,.09,.55,7],
[5.4,.95,3.9,.8,1.9,.8,1,1],[-2,1.1,-4.5,1.4,2.2,.7,2,1],
[-3.5,1.65,-4.89,1.7,1.1,.04,8],[3.5,1.65,-4.89,1.7,1.1,.04,8],[3.4,1.1,.55,.65,.05,.45,5],[2,.85,-4.45,1,.25,.7,1,1],
[-3.3,.35,-4.3,.65,.7,.65,2,1],[-3.3,.45,2.4,.85,.12,1.3,2,1],[3.3,.8,2.8,1.2,.1,.85,2,1],[-1.5,.4,4,.6,.8,1.8,2,1],
[0,1.4,-5,12,2.8,.18,6,1],[-6,1.4,0,.18,2.8,10,6,1],
[3.3,.22,3.55,.25,.44,.25,2],[3.3,.22,2.05,.25,.44,.25,2],
[-3.6,.2,2.85,.08,.4,.08,2],[-3.6,.2,1.95,.08,.4,.08,2],[-3,.2,2.85,.08,.4,.08,2],[-3,.2,1.95,.08,.4,.08,2],
[3.5,.015,-2.5,4.8,.03,4.8,9],[3.5,.015,2.5,4.8,.03,4.8,9],
[-2.35,1.1,-4.11,.06,.22,.05,5],[5,1.35,3.45,.06,.35,.05,5],[-1.65,1.1,-4.11,.06,.22,.05,5],
[4.25,1.05,-4,.05,1.9,1.5,8,1],[5,.25,-1,.48,.5,.7,1,1],[5,.65,-.65,.48,.5,.25,1],
[-5,.3,2.4,1,.6,2.5,0,1],[-5.4,.8,2.4,.25,.8,2.5,0,1],
[3.3,1.4,5,5.4,2.8,.18,6,1],[-3.3,1.4,5,5.4,2.8,.18,6,1],[3.3,.4,2.8,.2,.8,.2,2],
[4,1.04,.55,3.5,.08,.76,1],[-3.3,.025,2.4,2.5,.04,3,10],[-1.5,1.2,4,.12,.82,1.4,7],[0,2.55,5,1.2,.5,.18,6,1]];
const pontos=[{id:"tv",x:-2.3,z:4,rotulo:"Sentar e assistir TPA"},{id:"sofa",x:-4.1,z:2.4,rotulo:"Sentar no sofá"},{id:"wardrobe",x:-2,z:-3.7,rotulo:"Abrir guarda-roupa"},{id:"bed",x:-3.5,z:-3.5,rotulo:"Deitar na cama"},{id:"exit",x:0,z:4.65,rotulo:"Sair da residência"}];
function livre(x,z,raio=.22){
 if(Math.abs(x)>5.75||Math.abs(z)>4.75)return false;
 return !pecas.some(([a,b,c,w,h,d,m,col])=>col&&b+h/2>.12&&b-h/2<1.65&&Math.abs(x-a)<w/2+raio&&Math.abs(z-c)<d/2+raio);
}
function vertices(lista){
 const out=[];
 const tri=(a,b,c,rgb)=>{for(const p of [a,b,c])out.push(...p,...rgb)};
 for(const [x,y,z,w,h,d,m,_,circular] of lista){
  const rgb=cores[m];
  if(circular){
   for(let i=0;i<16;i++){
    const a=2*Math.PI*i/16,b=2*Math.PI*(i+1)/16;
    const p=[x+w/2*Math.cos(a),y+h/2,z+d/2*Math.sin(a)],q=[x+w/2*Math.cos(b),y+h/2,z+d/2*Math.sin(b)],r=[p[0],y-h/2,p[2]],s=[q[0],y-h/2,q[2]];
    tri([x,y+h/2,z],q,p,rgb);tri([x,y-h/2,z],r,s,rgb);tri(p,q,s,rgb);tri(p,s,r,rgb);
   }continue;
  }
  const v=[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]].map(([a,b,c])=>[x+a*w/2,y+b*h/2,z+c*d/2]);
  for(const [a,b,c,e] of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]){tri(v[a],v[b],v[c],rgb);tri(v[a],v[c],v[e],rgb)}
 }
 return new Float32Array(out);
}
function criarInteriorResidencia({gl,prog,pos,col,loc,canvas,telefone,abrirMobile,abrirRoupa,dormir,guardar,sair,qualidade}){
 const dados=vertices(pecas),gpu=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,gpu);gl.bufferData(gl.ARRAY_BUFFER,dados,gl.STATIC_DRAW);
 const estilo=document.createElement("style");estilo.textContent="body.lc-interior> :not(canvas):not(dialog):not(#lc-interior-hud):not(#hud-jogador){visibility:hidden!important} #lc-interior-hud{position:fixed;inset:0;z-index:10000;pointer-events:none;color:#fff;font:14px system-ui} #lc-interior-hud[hidden]{display:none} #lc-interior-hud button,#lc-interior-hud [data-joystick]{pointer-events:auto;touch-action:none} #lc-interior-hud button{background:#142a2aee;color:#fff;border:1px solid #ffffff50;border-radius:10px;padding:12px;font:inherit;cursor:pointer} #lc-interior-hud header{position:absolute;top:15px;left:50%;transform:translateX(-50%);background:#142a2aee;border-radius:10px;padding:10px;text-align:center;max-width:60vw} #lc-interior-hud nav{position:absolute;bottom:max(20px,env(safe-area-inset-bottom));right:16px;display:grid;gap:8px} #lc-interior-hud output{display:block;max-width:280px} #lc-interior-hud [data-joystick]{display:none;position:absolute;bottom:26px;left:24px;width:112px;height:112px;background:#142a2a99;border:2px solid #ffffff70;border-radius:50%;place-items:center} #lc-interior-hud [data-joystick] span{width:42px;height:42px;background:#ffffffa0;border-radius:50%} @media(pointer:coarse){#lc-interior-hud [data-joystick]{display:grid} #lc-interior-hud header small{display:none}}";
 estilo.textContent+=' #lc-tv[open]{position:fixed;inset:0;margin:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;border:0;background:transparent;color:white;overflow:hidden;box-sizing:border-box} #lc-tv::backdrop{background:transparent} #lc-tv .lc-tv-player{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(86vw,100vh);aspect-ratio:16/9;background:#080808} #lc-tv iframe{display:block;width:100%;height:100%;border:0} #lc-tv .lc-tv-controls{position:absolute;top:calc(50% + min(24.1875vw,28.125vh) + 10px);left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;width:min(95vw,680px);font:13px system-ui} #lc-tv button,#lc-tv a{border:1px solid #ffffff65;border-radius:8px;padding:8px 12px;color:#fff;background:#142a2a;text-decoration:none;font:inherit;cursor:pointer} #lc-tv .lc-tv-heading{position:absolute;bottom:calc(50% + min(24.1875vw,28.125vh) + 9px);left:50%;transform:translateX(-50%);text-align:center;white-space:nowrap;background:#142a2a;padding:6px 12px;border-radius:8px;font:14px system-ui} body.lc-tv-ativa #lc-interior-hud,body.lc-tv-ativa #hud-jogador{visibility:hidden!important}';
 estilo.textContent+=' #lc-tv .lc-tv-player{left:0;top:0;width:640px;height:360px;aspect-ratio:auto;transform-origin:0 0;transform:none} #lc-tv .lc-tv-heading{top:max(12px,env(safe-area-inset-top));bottom:auto} #lc-tv .lc-tv-controls{top:auto;bottom:max(15px,env(safe-area-inset-bottom))} #lc-interior-hud nav{max-width:min(65vw,300px)} #lc-interior-hud nav button[hidden]{display:none} #lc-interior-hud [data-postura]{font-weight:600;color:#b9e8d1} #lc-interior-hud .lc-sono{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .3s;pointer-events:none} #lc-interior-hud .lc-sono.ativa{opacity:1} #lc-interior-hud header,#lc-interior-hud nav{z-index:1} @media(prefers-reduced-motion:reduce){#lc-interior-hud .lc-sono{transition:none}}';
 document.head.append(estilo);
 const tv=document.createElement("dialog");tv.id="lc-tv";tv.setAttribute("aria-label","Televisão da residência — TPA Online");
 tv.innerHTML='<div class="lc-tv-heading">TPA Online · Volume no leitor</div><div class="lc-tv-player"></div><div class="lc-tv-controls"><button type="button" data-tv-off>Desligar TV</button><button type="button" data-tv-stand>Levantar do sofá</button></div>';
 document.body.append(tv);const ecran=tv.querySelector(".lc-tv-player");let leitor=null;
 function desligarTV(){
  if(leitor){leitor.remove();leitor=null}
  if(tv.open)tv.close();
  document.body.classList.remove("lc-tv-ativa");limpar();
  if(casa)canvas.focus();
 }
 function ligarTV(){
  if(!casa||tv.open||ocupado)return;
  if(postura?.tipo!=="sentado"&&!sentar())return;
  limpar();leitor=document.createElement("iframe");leitor.title="TPA Online — leitor oficial Kick";leitor.allow="autoplay; fullscreen; picture-in-picture";leitor.allowFullscreen=true;leitor.referrerPolicy="strict-origin-when-cross-origin";
  leitor.src="https://player.kick.com/tpaonline?autoplay=true&muted=false";
  ecran.append(leitor);
  try{tv.showModal();document.body.classList.add("lc-tv-ativa")}catch(e){desligarTV();saida.textContent="Não foi possível abrir a televisão."}
 }
 tv.querySelector("[data-tv-off]").onclick=desligarTV;
 tv.querySelector("[data-tv-stand]").onclick=()=>{desligarTV();levantar()};
 tv.addEventListener("cancel",e=>{e.preventDefault();desligarTV()});
 tv.addEventListener("close",()=>{if(!tv.open)desligarTV()});
 const hud=document.createElement("section");hud.id="lc-interior-hud";hud.hidden=true;hud.innerHTML='<header><strong></strong><br><small>WASD / setas · arrasta a câmara · E interagir · T telemóvel</small><div data-postura></div><output role="status"></output></header><div class="lc-sono" aria-hidden="true"></div><nav><button data-acao hidden>Interagir</button><button data-secundaria hidden></button><button data-terciaria hidden></button><button data-mobile>Telemóvel</button><button data-sair>Sair</button></nav><div data-joystick role="group" aria-label="Joystick"><span></span></div>';document.body.append(hud);
 const acao=hud.querySelector("[data-acao]"),secundaria=hud.querySelector("[data-secundaria]"),terciaria=hud.querySelector("[data-terciaria]"),indicador=hud.querySelector("[data-postura]"),escuro=hud.querySelector(".lc-sono"),saida=hud.querySelector("output"),joystick=hud.querySelector("[data-joystick]"),knob=joystick.firstElementChild,pressed=new Set();
 const teclas={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]};
 let casa=null,x=0,z=4,yaw=0,angulo=0,joy=[0,0],pid=null,drag=null,ocupado=false,ultimo=0,postura=null,geracao=0;
 const pausado=()=>!!document.querySelector("dialog[open]");
 function limpar(){pressed.clear();joy=[0,0];pid=null;drag=null;knob.style.transform=""}
 function perto(){return pontos.filter(p=>Math.hypot(p.x-x,p.z-z)<=.85).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]}
 function sentar(){
  if(!casa||ocupado||postura)return false;
  const retorno={x:-4.1,z:3.12,yaw,angulo};
  if(!livre(retorno.x,retorno.z))return false;
  postura={tipo:"sentado",retorno};x=-4.88;z=3.12;yaw=-Math.PI/2;angulo=0;limpar();saida.textContent="Sentaste no sofá.";return true;
 }
 function deitar(){
  if(!casa||ocupado||postura)return false;
  postura={tipo:"deitado",retorno:{x,z,yaw,angulo}};x=-4.7;z=-4.05;yaw=0;angulo=-1.12;limpar();saida.textContent="Deitaste na cama.";return true;
 }
 function levantar(){
  if(!postura||ocupado)return;
  const p=postura.retorno;if(!livre(p.x,p.z))return;
  x=p.x;z=p.z;yaw=p.yaw;angulo=p.angulo;postura=null;limpar();saida.textContent="Levantaste.";canvas.focus();
 }
 function guardarAqui(){guardar();saida.textContent="Posição exterior guardada neste dispositivo."}
 async function recuperar(sono=false){
  if(!casa||ocupado||!postura)return;
  if(sono&&postura.tipo!=="deitado")return;
  const g=geracao,c=casa;ocupado=true;limpar();
  if(sono){escuro.classList.add("ativa");saida.textContent="A dormir…"}
  else saida.textContent="A descansar…";
  try{
   const [r]=await Promise.all([dormir(c),sono?new Promise(resolve=>setTimeout(resolve,1500)):Promise.resolve()]);
   if(g!==geracao)return;
   saida.textContent=r?.recuperada>0?(sono?"Acordaste. ":"Descansaste. ")+"+"+r.recuperada+" de saúde.":r?.vida>=100?"Saúde completa.":(sono?"Acordaste.":"Descansaste.");
  }catch(e){if(g===geracao)saida.textContent=e.message}
  finally{if(g===geracao){ocupado=false;escuro.classList.remove("ativa")}}
 }
 function opcoes(){
  if(casa.visita&&postura)return [["Levantar",levantar]];
  if(postura?.tipo==="sentado")return [["Descansar (+25 de saúde)",()=>recuperar()],["Assistir TPA Online",ligarTV],["Levantar",levantar]];
  if(postura?.tipo==="deitado")return [["Dormir (+25 de saúde)",()=>recuperar(true)],["Levantar",levantar],["Guardar posição",guardarAqui]];
  const p=perto();if(!p)return [];
  if(p.id==="sofa")return [[p.rotulo,sentar],["Sentar e assistir TPA",ligarTV]];
  if(p.id==="tv")return [[p.rotulo,ligarTV]];
  if(casa.visita&&p.id==="bed")return [[p.rotulo,deitar]];
  if(casa.visita&&p.id==="wardrobe")return [];
  if(p.id==="bed")return [[p.rotulo,deitar],["Dormir (+25 de saúde)",()=>{if(deitar())void recuperar(true)}],["Guardar posição",guardarAqui]];
  if(p.id==="wardrobe")return [[p.rotulo,()=>{limpar();abrirRoupa()}]];
  return [[p.rotulo,sair]];
 }
 function executarOpcao(i){if(!casa||ocupado||pausado())return;const o=opcoes()[i];if(o)void o[1]()}
 function interagir(){executarOpcao(0)}
 function atualizarOpcoes(){
  const o=opcoes();[acao,secundaria,terciaria].forEach((b,i)=>{b.hidden=!o[i];b.disabled=ocupado;if(o[i]&&b.textContent!==o[i][0])b.textContent=o[i][0]});
  indicador.textContent=ocupado?(postura?.tipo==="deitado"?"A dormir":"A descansar"):postura?.tipo==="sentado"?"Sentado no sofá":postura?.tipo==="deitado"?"Deitado na cama":"";
 }
 hud.querySelector("[data-mobile]").onclick=()=>{if(!ocupado){limpar();abrirMobile()}};
 hud.querySelector("[data-sair]").onclick=()=>{if(!ocupado)sair()};acao.onclick=()=>void interagir();secundaria.onclick=()=>executarOpcao(1);terciaria.onclick=()=>executarOpcao(2);
 window.addEventListener("keydown",e=>{
  if(!casa||pausado()||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.("input,textarea,select,[contenteditable=true]"))return;
  if(teclas[e.code]||["KeyE","KeyT","Escape"].includes(e.code)){
   e.preventDefault();e.stopImmediatePropagation();
   if(teclas[e.code]){if(!postura&&!ocupado)pressed.add(e.code)}else if(!e.repeat){if(e.code==="KeyE")void interagir();else if(e.code==="KeyT"){if(!ocupado){limpar();abrirMobile()}}else if(!ocupado){if(postura)levantar();else sair()}}
  }else if(!["Tab","Enter","Space"].includes(e.code))e.stopImmediatePropagation();
 },true);
 window.addEventListener("keyup",e=>{if(casa&&teclas[e.code]){pressed.delete(e.code);e.stopImmediatePropagation()}},true);
 window.addEventListener("blur",limpar);document.addEventListener("visibilitychange",()=>{if(document.hidden){limpar();if(tv.open)desligarTV()}});
 function arrastar(e){if(pid!==e.pointerId)return;const r=joystick.getBoundingClientRect(),a=e.clientX-r.left-r.width/2,b=e.clientY-r.top-r.height/2,d=Math.max(1,Math.hypot(a,b)/36);joy=[a/d/36,b/d/36];knob.style.transform="translate("+a/d+"px,"+b/d+"px)"}
 joystick.onpointerdown=e=>{if(pid!==null||postura||ocupado)return;pid=e.pointerId;joystick.setPointerCapture(pid);arrastar(e)};
 joystick.onpointermove=arrastar;joystick.onlostpointercapture=()=>{pid=null;joy=[0,0];knob.style.transform=""};
 canvas.addEventListener("pointerdown",e=>{if(!casa||pausado()||e.button!==0)return;e.stopImmediatePropagation();drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)},true);
 canvas.addEventListener("pointermove",e=>{if(!casa||drag?.id!==e.pointerId)return;e.stopImmediatePropagation();yaw-=.006*(e.clientX-drag.x);angulo=Math.max(-1.15,Math.min(1.15,angulo+.004*(e.clientY-drag.y)));drag.x=e.clientX;drag.y=e.clientY},true);
 canvas.addEventListener("lostpointercapture",()=>{drag=null},true);
 function entrar(c){geracao++;postura=null;ocupado=false;escuro.classList.remove("ativa");casa=c;x=0;z=4;yaw=0;angulo=0;ultimo=0;limpar();saida.textContent="";hud.querySelector("strong").textContent=c.nome;hud.hidden=false;document.body.classList.add("lc-interior");canvas.focus()}
 function fechar(){geracao++;casa=null;postura=null;ocupado=false;escuro.classList.remove("ativa");desligarTV();limpar();hud.hidden=true;document.body.classList.remove("lc-interior");canvas.focus()}
 function render(t){
  if(!casa)return;
  const dt=ultimo?Math.min(.05,Math.max(0,(t-ultimo)/1000)):0;ultimo=t;
  if(pausado())limpar();
  let dx=joy[0],dz=joy[1];for(const k of pressed){dx+=teclas[k][0];dz+=teclas[k][1]}
  const norma=Math.max(1,Math.hypot(dx,dz));dx/=norma;dz/=norma;
  const mx=dx*Math.cos(yaw)+dz*Math.sin(yaw),mz=-dx*Math.sin(yaw)+dz*Math.cos(yaw),passo=dt*2.7;
  if(!postura&&!ocupado){if(livre(x+mx*passo,z))x+=mx*passo;if(livre(x,z+mz*passo))z+=mz*passo}
  atualizarOpcoes();
  const r=Math.min(devicePixelRatio,matchMedia("(pointer:coarse)").matches?1.5:2)*qualidade()/100,w=Math.max(1,Math.round(canvas.clientWidth*r)),h=Math.max(1,Math.round(canvas.clientHeight*r));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  // Primeira pessoa permanente: câmara na posição dos olhos, sem desenhar o avatar.
  const assistir=tv.open,inc=assistir?0:angulo,rumoCamera=assistir?Math.atan2(x+1.56,z-4):yaw;
  const alturaOlhos=postura?.tipo==="sentado"?1.2:postura?.tipo==="deitado"?.98:1.66;
  const zoomTV=assistir?Math.min(3.5,2.8*w/h):1.25;
  if(assistir){
   // Projetar os quatro cantos da TV a partir dos olhos no sofá.
   // Homografia exata do iframe 640x360 para o quadrilátero da tela.
   const cw=canvas.clientWidth,ch=canvas.clientHeight,sy=Math.sin(rumoCamera),cy=Math.cos(rumoCamera);
   const proj=(yy,zz)=>{const u=-1.561-x,v=zz-z,d=-(u*sy+v*cy);return [cw/2+ch*zoomTV*(u*cy-v*sy)/(2*d),ch/2-ch*zoomTV*(yy-alturaOlhos)/(2*d)]};
   const [a,b,c,d]=[proj(1.56,3.36),proj(1.56,4.64),proj(.84,4.64),proj(.84,3.36)];
   const dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0],dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1],den=dx1*dy2-dx2*dy1;
   if(Math.abs(den)>1e-8){
    const g=(dx3*dy2-dx2*dy3)/den,k=(dx1*dy3-dx3*dy1)/den,A=b[0]-a[0]+g*b[0],B=d[0]-a[0]+k*d[0],D=b[1]-a[1]+g*b[1],E=d[1]-a[1]+k*d[1];
    ecran.style.transform="matrix3d("+[A/640,D/640,0,g/640,B/360,E/360,0,k/360,0,0,1,0,a[0],a[1],0,1].join(",")+")";
   }
  }
  gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.viewport(0,0,w,h);gl.clearColor(.15,.16,.17,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
  for(const k of ["sombra","articulado","v1Ativo","agua","submerso","vapor","letreiro","emissivo"])gl.uniform1f(loc(k),0);
  gl.uniform2f(loc("jetpackVoo"),0,0);gl.uniform3f(loc("luzMissao"),0,0,0);gl.uniform2f(loc("abertura"),0,0);
  gl.uniform1f(loc("opacidadeEntidade"),1);gl.uniform1f(loc("luzAmbiente"),1);
  gl.uniform2f(loc("center"),x,z);gl.uniform1f(loc("altura"),alturaOlhos);gl.uniform1f(loc("distanceToGround"),0);gl.uniform1f(loc("aspect"),w/h);gl.uniform1f(loc("planoProximo"),.045);gl.uniform1f(loc("projecao"),zoomTV);gl.uniform4f(loc("orbit"),Math.sin(rumoCamera),Math.cos(rumoCamera),Math.sin(inc),Math.cos(inc));
  gl.bindBuffer(gl.ARRAY_BUFFER,gpu);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,dados.length/6);
 }
 return {entrar,fechar,render,get ativa(){return !!casa},get casa(){return casa}};
}
window.criarInteriorResidencia=criarInteriorResidencia;
})();
