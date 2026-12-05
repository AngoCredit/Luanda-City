
function idadeDaFerida(pvp){return Date.now()-(pvp?.feridoEm??-Infinity)}
const duracaoMorte=3.9;
function idadeDaMorte(pvp){
 if(pvp?.vida!==0)return -1;
 return Math.min(duracaoMorte,Math.max(0,(Date.now()-(pvp.morteEm??pvp.feridoEm??0))/1000))
}
function quedaJogador(pvp,t=idadeDaFerida(pvp)){
 if(t<0)return 0;
 const deitado=pvp?.vida===0;
 if(t>=1000)return deitado?-Math.PI/2:0;
 const peso=Math.max(0,Math.min(t/200,1,deitado?1:(1000-t)/340));
 return -Math.PI/2*peso*peso*(3-2*peso)
}
function bloqueiaPeao(origem,destino,peoes){
 const raio=.70,dx=destino.x-origem.x,dz=destino.z-origem.z,segmento=dx*dx+dz*dz;
 if(!segmento)return peoes.some(p=>(p.x-origem.x)**2+(p.z-origem.z)**2<raio*raio);
 return peoes.some(p=>{
  const x=p.x-origem.x,z=p.z-origem.z,antes=x*x+z*z;
  const depois=(x-dx)**2+(z-dz)**2;
  if(antes<raio*raio)return depois<=antes;
  const t=Math.max(0,Math.min(1,(x*dx+z*dz)/segmento));
  return (x-dx*t)**2+(z-dz*t)**2<raio*raio;
 })
}
function peaoLivre(origem,destino,obstaculos,livre){
 if(!livre(destino.x,destino.z))return false;
 const peoes=obstaculos.filter(p=>p.tipo==='peao');
 if(bloqueiaPeao(origem,destino,peoes))return false;
 const a={...origem,tipo:'peao',angle:0},b={...destino,tipo:'peao',angle:0};
 return !obstaculos.some(p=>p.tipo!=='peao'&&bloqueiaViatura(a,b,p));
}
function separarPeao(p,obstaculos,livre){
 if(peaoLivre(p,p,obstaculos,livre))return p;
 for(const raio of [.4,.75,1.15,1.7,2.4,3.2]){
  for(let i=0;i<8;i++){
   const a=(p.angle||0)+i*Math.PI/4;
   const q={...p,x:p.x+raio*Math.cos(a),z:p.z+raio*Math.sin(a)};
   if(peaoLivre(q,q,obstaculos,livre))return q;
  }
 }
 return null
}
const catalogoVisual={
 roupa:{original:'Original',rua:'Urbana',trabalho:'Trabalho',desporto:'Desportiva',noite:'Noite'},
 botas:{originais:'Calçado original',pretas:'Botas pretas',areia:'Botas cor de areia'},
 chapeu:{nenhum:'Sem chapéu',bone:'Boné',panama:'Chapéu Panamá'}
};
const tintasAvatar={
 original:null,rua:[[.19,.44,.67],[.13,.22,.33]],trabalho:[[.40,.51,.31],[.59,.48,.33]],
 desporto:[[.65,.18,.22],[.20,.20,.23]],noite:[[.46,.30,.67],[.26,.19,.32]]
};
function visualJogador(perfil){
 const base={roupa:'original',botas:'originais',chapeu:'nenhum'};
 if(perfil?.visual){
  return Object.fromEntries(Object.keys(base).map(k=>[k,Object.hasOwn(catalogoVisual[k],perfil.visual[k])?perfil.visual[k]:base[k]]));
 }
 if(!perfil?.id)return base;
 const cores={vermelho:'desporto',azul:'rua',verde:'trabalho',amarelo:'trabalho',roxo:'noite'};
 const id=Array.from(String(perfil.id)).reduce((acc,c)=>(acc*31+c.charCodeAt(0))>>>0,0);
 return {
  roupa:cores[perfil.outfit]??['rua','trabalho','desporto','noite'][id%4],
  botas:['originais','pretas','areia'][(id>>>3)%3],chapeu:['nenhum','bone','panama'][(id>>>5)%3]
 };
}
function criarGuardaRoupa({perfil,guardar}){
 return function abrir(secao,sinal){
  secao.innerHTML='<h3>Guarda-roupa</h3><form></form><output role="status"></output>';
  const form=secao.querySelector('form'),saida=secao.querySelector('output'),visual=visualJogador(perfil());
  for(const [chave,titulo] of [['roupa','Roupa'],['botas','Calçado'],['chapeu','Chapéu']]){
   const label=document.createElement('label'),select=document.createElement('select');
   label.textContent=titulo;select.name=chave;
   for(const [id,nome] of Object.entries(catalogoVisual[chave]))select.add(new Option(nome,id));
   select.value=visual[chave];label.append(select);form.append(label);
  }
  const botao=document.createElement('button');botao.type='submit';botao.textContent='Guardar visual';form.append(botao);
  form.onsubmit=async e=>{
   e.preventDefault();botao.disabled=true;
   try{await guardar(Object.fromEntries(new FormData(form)));if(!sinal.aborted)saida.textContent='Visual guardado.'}
   catch(e){if(!sinal.aborted)saida.textContent=e.message}
   finally{if(!sinal.aborted)botao.disabled=false}
  };
 }
}
function criarCombateJogadores({perfil,sessao,emPe,alvo,agir,aparecer,fecharMenus,aoCair}){
 const botao=document.createElement('button');
 botao.id='foice';botao.type='button';botao.hidden=true;botao.setAttribute('aria-keyshortcuts','N');
 botao.setAttribute('aria-pressed','false');botao.textContent='Empunhar foice';document.body.append(botao);
 const estado=document.createElement('p');estado.id='pvp-aviso';estado.hidden=true;estado.setAttribute('role','status');document.body.append(estado);
 const painel=document.createElement('dialog');
 painel.id='pvp-derrota';painel.setAttribute('aria-labelledby','pvp-derrota-titulo');
 painel.innerHTML='<h2 id="pvp-derrota-titulo">Foste derrotado</h2><p></p><button type="button" disabled>Reaparecer</button><output role="status"></output>';
 document.body.append(painel);painel.oncancel=e=>e.preventDefault();
 const contagem=painel.querySelector('p'),reaparecer=painel.querySelector('button'),erro=painel.querySelector('output');
 const vidaHud=document.querySelector('#vida-jogador'),numeroVida=document.querySelector('[data-vida-hud]');
 let emCurso=false,ateAviso=0,proximo=0,golpe=null,ultimoDano=0,inicioDano=-Infinity,emDerrota=false;
 let condicaoLocal=null;
 const info=()=>sessao()?perfil()?.pvp:condicaoLocal;
 const vida=()=>info()?.vida??100;
 const armado=()=>sessao()&&!!info()?.armado&&vida()>0;
 const derrotado=()=>vida()===0;
 const idadeDano=()=>performance.now()-inicioDano;
 function aviso(texto){estado.textContent=texto;estado.hidden=false;ateAviso=performance.now()+2800}
 async function alternar(){
  if(!sessao()||emCurso||derrotado()||!emPe())return;
  emCurso=true;
  try{
   const guardar=armado();
   await agir(guardar?'guardar':'empunhar');
   if(!guardar)aviso('Combate online activo entre jogadores com a foice empunhada.');
  }catch(e){aviso(e.message)}finally{emCurso=false}
 }
 botao.onclick=alternar;
 function atacar(p,animar){
  if(!armado())return false;
  const agora=performance.now();
  if(emCurso||agora<proximo||!p)return true;
  const rival=alvo(p);
  const angulo=rival?Math.atan2(rival.x-p.x,rival.z-p.z):p.angle;
  if(!animar(angulo))return true;
  proximo=agora+680;
  golpe=rival?{id:rival.id,progresso:agora+220,pedido:crypto.randomUUID(),dono:perfil()?.id}:null;
  return true
 }
 async function atingir(hit){
  emCurso=true;
  try{await agir('golpear',hit.id,hit.pedido)}
  catch(e){aviso(e.message)}
  finally{emCurso=false}
 }
 async function atropelar(dano){
  if(emCurso||derrotado()||idadeDaFerida(info())<1350)return;
  emCurso=true;
  try{
   if(sessao())await agir('atropelamento',null,crypto.randomUUID(),{dano});
   else{
    const agora=Date.now(),hp=Math.max(0,vida()-dano);
    condicaoLocal={vida:hp,feridoEm:agora,causa:'atropelamento',
     ...(hp===0?{morteEm:agora,reapareceEm:agora+8000}:{})};
   }
  }catch(e){aviso(e.message)}finally{emCurso=false}
 }
 reaparecer.onclick=async()=>{
  if(emCurso||!derrotado())return;
  emCurso=true;reaparecer.disabled=true;erro.textContent='';
  try{
   if(sessao())aparecer((await agir('reaparecer')).pos);
   else{condicaoLocal=null;aparecer(perfil()?.home??null)}
   painel.close();
  }catch(e){erro.textContent=e.message}
  finally{emCurso=false}
 };
 function passo(agora,mostrar){
  const pronto=mostrar&&sessao()&&emPe()&&!derrotado();
  botao.hidden=!pronto;botao.disabled=emCurso;
  const texto=armado()?'Guardar foice':'Empunhar foice';
  if(botao.textContent!==texto){botao.textContent=texto;botao.setAttribute('aria-pressed',String(armado()))}
  const hp=vida();
  if(vidaHud.value!==hp){vidaHud.value=hp;numeroVida.textContent=String(hp)}
  if(agora>=ateAviso||!mostrar)estado.hidden=true;
  const ferida=info()?.feridoEm??0;
  if(ferida!==ultimoDano){
   ultimoDano=ferida;
   if(ferida&&Date.now()-ferida<2500){
    inicioDano=performance.now();
    if(!derrotado())aviso((info()?.causa==='atropelamento'?'Foste atropelado.':'Sofreste um golpe.')+' Vida '+hp+'%.');
   }
  }
  if(golpe&&golpe.progresso<=agora){
   const hit=golpe;golpe=null;
   if(armado()&&emPe()&&perfil()?.id===hit.dono)void atingir(hit);
  }
  if(!derrotado()){
   emDerrota=false;
   if(painel.open)painel.close();
   return
  }
  if(!emDerrota){emDerrota=true;golpe=null;fecharMenus();aoCair()}
  if(idadeDaMorte(info())<duracaoMorte)return;
  if(!painel.open){
   painel.firstElementChild.textContent=info()?.causa==='atropelamento'?'Foste atropelado':'Foste derrotado';
   erro.textContent='';painel.showModal()
  }
  const segundos=Math.max(0,Math.ceil(((info().reapareceEm??0)-Date.now())/1000));
  const mensagem=segundos?'Voltas a jogar em '+segundos+' s.':'Já podes voltar ao teu bairro.';
  if(contagem.textContent!==mensagem)contagem.textContent=mensagem;
  reaparecer.disabled=!!segundos||emCurso;
 }
 return {alternar,atacar,armado,derrotado,passo,idadeDano,atropelar,
  idadeMorte:()=>idadeDaMorte(info()),caida:()=>quedaJogador(info(),idadeDano()),
  emQueda:()=>idadeDaFerida(info())<1000||idadeDano()<1000};
}
