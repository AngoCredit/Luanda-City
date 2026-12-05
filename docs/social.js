function criarMovimentoOnline(){
 const atores=new Map();
 function receber(lista){
  const vistos=new Set(),agora=performance.now();
  for(const p of lista){
   const [x,z]=p.pos??[];
   if(!Number.isFinite(x)||!Number.isFinite(z))continue;
   vistos.add(p.id);
   let ator=atores.get(p.id);
   const viaturaMudou=p.viatura?.modelo!==ator?.viatura?.modelo||p.viatura?.origem!==ator?.viatura?.origem;
   if(!ator||viaturaMudou||Math.hypot(x-ator.x,z-ator.z)>45){
    ator={id:p.id,x,z,alvoX:x,alvoZ:z,angle:Number(p.rumo)||0,fase:0,tempo:agora,vel:0};
    atores.set(p.id,ator);
   }
   const altura=Number(p.altitude??ator.alvoY);
   ator.alvoY=Number.isFinite(altura)&&!p.viatura?Math.max(0,Math.min(tetoVoo,altura)):0;
   ator.y??=ator.alvoY;
   const d=Math.hypot(x-ator.alvoX,z-ator.alvoZ);
   ator.vel=Math.min(13,d*1000/Math.max(200,agora-ator.tempo));
   const ataque=p.pvp?.ataqueEm??0;
   if(ataque!==ator.ataqueEm&&ataque&&Date.now()-ataque<2400)ator.inicioGolpe=agora;
   const ferida=p.pvp?.feridoEm??0;
   if(ferida!==ator.feridoEm&&ferida&&Date.now()-ferida<2500)ator.inicioFerida=agora;
   ator.feridoEm=ferida;
   ator.ataqueEm=ataque;ator.pvp=p.pvp;ator.viatura=p.viatura;
   ator.nome=p.name;ator.roupa=p.outfit;ator.aceno=p.gestureUntil;
   ator.visual=visualJogador({id:p.id,outfit:p.outfit,visual:p.visual});
   ator.rumo=Number.isFinite(p.rumo)?p.rumo:d>.03?Math.atan2(x-ator.alvoX,z-ator.alvoZ):ator.angle;
   ator.alvoX=x;ator.alvoZ=z;ator.tempo=agora;
  }
  for(const id of atores.keys())if(!vistos.has(id))atores.delete(id);
 }
 function passo(dt,aoMoverViatura){
  const fator=1-Math.exp(-dt*5.7);
  for(const a of atores.values()){
   const dx=(a.alvoX-a.x)*fator,dz=(a.alvoZ-a.z)*fator;
   const anterior=a.viatura?{x:a.x,z:a.z,angle:a.angle,tipo:a.viatura.modelo}:null;
   a.x+=dx;a.z+=dz;a.y+=(a.alvoY-a.y)*fator;
   if(a.y<.02&&!a.alvoY)a.y=0;
   if(!a.y)a.fase+=Math.hypot(dx,dz)*2*Math.PI/comprimentoDaPassada(a.vel);
   a.angle+=anguloCircular(a.rumo-a.angle)*fator;
   if(anterior&&dt>0){
    pneusDoTrajeto(a,anterior,a,dt);
    if(a.vel>=3.2)aoMoverViatura?.(anterior,{...anterior,x:a.x,z:a.z,angle:a.angle},a.vel);
   }
  }
 }
 return {receber,passo,limpar:()=>atores.clear(),jogadores:()=>[...atores.values()]};
}

function criarAppSocial({sessao,pedido,marcar,entrar,voz},area){
 return function abrir(secao,sinal){
  secao.innerHTML='<h3></h3><output role="status"></output><div class="social-lista"></div>';
  const titulo=secao.querySelector('h3'),estado=secao.querySelector('output'),lista=secao.querySelector('.social-lista');
  const inicial=area==='online'?'Jogadores online':'Amigos';
  titulo.textContent=inicial;
  function botao(pai,nome,fn){
   const b=document.createElement('button');b.type='button';b.textContent=nome;b.onclick=fn;pai.append(b);
  }
  if(!sessao()){
   estado.textContent='Entra em Vida em Luanda com a tua conta.';
   botao(lista,'Entrar em Vida em Luanda',entrar);
   return;
  }
  let conversa=null,ocupado=false,assinatura='',ultimoId=null,dadosOnline=[];
  function linha(nome,nota){
   const linha=document.createElement('article'),h=document.createElement('h4'),p=document.createElement('p'),acoes=document.createElement('div');
   h.textContent=nome;p.textContent=nota;
   acoes.className='tarefas-acoes';linha.append(h,p,acoes);lista.append(linha);
   return acoes;
  }
  async function agir(acao,id){
   if(ocupado)return;
   ocupado=true;
   try{await pedido(acao,id);assinatura='';estado.textContent='';}
   catch(e){if(!sinal.aborted)estado.textContent=e.message}
   finally{ocupado=false;void atualizar()}
  }
  function desenhar(dados){
   dadosOnline=dados.online;
   const novo=JSON.stringify(area==='online'?[dados.total,dados.online.map(({id,nome})=>[id,nome]),dados.relacoes]:dados.relacoes);
   if(novo===assinatura)return;
   assinatura=novo;lista.replaceChildren();
   const relacoes=new Map(dados.relacoes.map(r=>[r.id,r]));
   if(area==='online'){
    titulo.textContent=inicial+' · '+dados.total;
    if(!dados.online.length){linha('Só tu nesta sessão','');return}
    for(const pessoa of dados.online){
     const r=relacoes.get(pessoa.id),p=Array.isArray(pessoa.pos)?{x:pessoa.pos[0],z:pessoa.pos[1],name:pessoa.nome}:null;
     const acoes=linha(pessoa.nome,r?.estado?'Amigo':r?.convite?'Pedido de amizade':'Ligado');
     if(p)botao(acoes,'Mostrar no mapa',()=>{
      const atual=dadosOnline.find(o=>o.id===pessoa.id)?.pos;
      marcar(atual?{...p,x:atual[0],z:atual[1]}:p);
     });
     if(!r)botao(acoes,'Pedir amizade',()=>agir('convidar',pessoa.id));
     else if(r.estado)botao(acoes,'Mensagem',()=>abrirConversa(r));
     else if(!r.enviado&&r.convite==='amizade')botao(acoes,'Aceitar amizade',()=>agir('aceitar',r.id));
    }
   }else{
    if(!dados.relacoes.length){linha('Ainda não tens amigos','Podes enviar pedidos em Online.');return}
    for(const r of dados.relacoes){
     const acoes=linha(r.nome,r.estado?(r.online?'Online':'Offline'):r.enviado?'Pedido enviado':'Pedido recebido');
     if(r.estado){
      botao(acoes,'Mensagem',()=>abrirConversa(r));
      if(r.online&&voz?.suportado())botao(acoes,'Convidar para voz',async()=>{
       try{await voz.convidar(r.id)}
       catch(e){if(!sinal.aborted)estado.textContent=e.message}
      });
     }
     else if(!r.enviado&&r.convite==='amizade'){
      botao(acoes,'Aceitar',()=>agir('aceitar',r.id));botao(acoes,'Recusar',()=>agir('recusar',r.id));
     }
    }
   }
  }
  function mostrarMensagens(mensagens){
   if(!conversa||sinal.aborted)return;
   const box=lista.querySelector('.social-mensagens');
   const ultimo=mensagens.at(-1)?.id??0;
   if(ultimo===ultimoId)return;
   const seguir=ultimoId===null||box.scrollHeight-box.scrollTop-box.clientHeight<45;
   ultimoId=ultimo;box.replaceChildren();
   if(!mensagens.length){box.textContent='Ainda não há mensagens.';return}
   for(const msg of mensagens){
    const p=document.createElement('p');p.className=msg.minha?'minha':'';
    p.textContent=msg.texto;box.append(p);
   }
   if(seguir)box.scrollTop=box.scrollHeight;
  }
  function abrirConversa(pessoa){
   conversa=pessoa;ultimoId=null;titulo.textContent=pessoa.nome;estado.textContent='';lista.replaceChildren();
   botao(lista,'Voltar à lista',()=>{conversa=null;assinatura='';titulo.textContent=inicial;lista.replaceChildren();void atualizar()});
   const box=document.createElement('div');box.className='social-mensagens';box.setAttribute('role','log');
   const form=document.createElement('form');form.className='social-enviar';
   form.innerHTML='<input name="texto" maxlength="400" required aria-label="Mensagem" placeholder="Escreve uma mensagem"><button>Enviar</button>';
   lista.append(box,form);
   form.onsubmit=async e=>{
    e.preventDefault();
    if(ocupado)return;
    const campo=form.elements.texto,valor=campo.value.trim();
    if(!valor)return;
    ocupado=true;
    try{
     const mensagens=await pedido('enviar',pessoa.id,valor);
     if(conversa===pessoa&&!sinal.aborted){campo.value='';estado.textContent='';mostrarMensagens(mensagens)}
    }catch(e){if(!sinal.aborted)estado.textContent=e.message}
    finally{ocupado=false}
   };
   void atualizar();
  }
  async function atualizar(){
   if(ocupado||sinal.aborted)return;
   ocupado=true;
   const atual=conversa;
   try{
    const dados=atual?await pedido('mensagens',atual.id):await pedido('estado');
    if(sinal.aborted||atual!==conversa)return;
    if(atual)mostrarMensagens(dados);else desenhar(dados);
   }catch(e){if(!sinal.aborted)estado.textContent=e.message}
   finally{ocupado=false}
  }
  void atualizar();
  const temporizador=setInterval(atualizar,1400);
  sinal.addEventListener('abort',()=>clearInterval(temporizador),{once:true});
 }
}
