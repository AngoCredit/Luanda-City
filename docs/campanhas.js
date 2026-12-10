function criarPainelCampanhas({consultar,marcar,iniciarBusca}){
 const titulos=['Recém-chegado','Cidadão conhecido','Profissional','Empresário','Magnata de Luanda','Lenda de Luanda'];
 const dinheiro=new Intl.NumberFormat('pt-AO');
 return async function montar(secao,sinal){
  if(sinal.aborted)return;
  let atual=null;
  const painel=document.createElement('article');
  const titulo=document.createElement('h4');
  titulo.textContent='Campanhas';
  const perfil=document.createElement('p'),conteudo=document.createElement('div'),estado=document.createElement('output');
  estado.setAttribute('role','status');
  painel.append(titulo,perfil,conteudo,estado);
  let ocupado=false;

  function adicionar(tag,texto){
   const el=document.createElement(tag);
   el.textContent=texto;conteudo.append(el);
   return el
  }
  function botao(texto,executar){
   const el=adicionar('button',texto);
   el.type='button';el.onclick=executar;
   return el
  }
  function mostrar(){
   conteudo.replaceChildren();
   perfil.textContent=`Nível ${atual.nivel} · ${titulos[atual.nivel-1]} · ${atual.xp} XP · ${atual.reputacao} de reputação`;
   if(atual.activa){
    const partida=atual.activa,missao=atual.catalogo.find(m=>m.id===partida.id);
    adicionar('h5',missao?.nome??partida.id);
    adicionar('p',`Etapa ${partida.etapa} · ${partida.estado}`);
    if(partida.expiraEm)adicionar('p','Termina às '+new Date(partida.expiraEm).toLocaleTimeString('pt-AO',{hour:'2-digit',minute:'2-digit'}));
    for(const objetivo of partida.objectivos??[])adicionar('p',objetivo);
    for(const objetivo of partida.secundarios??[]){
     adicionar('p',(objetivo.feito?'Concluído · ':'Opcional · ')+objetivo.descricao);
    }
    const dica=missao?.dica;
    if(Number.isFinite(dica?.x)&&Number.isFinite(dica?.z))botao('Marcar área no GPS',()=>marcar({...dica,name:dica.name||missao.bairro}));
    if(partida.id==='LC-001'&&iniciarBusca)botao(
     partida.estado==='aceite'?'Iniciar busca no Kilamba':'Retomar busca no Kilamba',()=>void iniciarBusca());
    botao('Abandonar campanha',()=>acao('abandonar',partida.id));
   }else{
    for(const missao of atual.catalogo){
     adicionar('h5',missao.nome);
     adicionar('p',missao.descricao);
     adicionar('p',`${missao.bairro} · ${dinheiro.format(missao.premio_kz)} Kz · ${missao.xp} XP`);
     const aceitar=botao('Aceitar',()=>acao('aceitar',missao.id));
     aceitar.disabled=missao.nivel_minimo>atual.nivel;
     if(aceitar.disabled)aceitar.textContent='Requer nível '+missao.nivel_minimo;
    }
   }
   if(atual.historico.length){
    adicionar('h5','Histórico');
    for(const partida of atual.historico.slice(0,5)){
     const premio=partida.kwanza===null?'':` · ${dinheiro.format(partida.kwanza)} Kz · ${partida.xp} XP`;
     adicionar('p',`${partida.id} · ${partida.estado}${premio}`);
    }
   }
   botao('Actualizar progresso',()=>acao('consultar'));
  }
  async function acao(tipo,id){
   if(ocupado||sinal.aborted)return;
   ocupado=true;
   try{
    const dados=await consultar(tipo,id);
    if(sinal.aborted)return;
    atual=dados;mostrar();estado.textContent='';
   }catch(e){if(!sinal.aborted)estado.textContent=e.message}
   finally{ocupado=false}
  }
  try{
   const dados=await consultar('consultar');
   if(sinal.aborted||!secao.isConnected||!(dados.activa||dados.catalogo.length||dados.historico.length))return;
   atual=dados;mostrar();secao.append(painel);
  }catch(e){if(!sinal.aborted&&e.code!=='PGRST202')console.warn('Campanhas indisponíveis',e)}
 }
}
