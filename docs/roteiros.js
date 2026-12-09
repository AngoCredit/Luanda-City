function criarAppRoteiros({catalogo,progresso,posicao,marcar,percursoBaixa,fechar}){
 const roteiros=[
  ['Miradouro e museus',[['fortaleza','node/7246710027'],['antropologia','node/5891924764'],['moeda','node/10286512369']]],
  ['Luanda cultural',[['palacio','way/408043157'],['oscar-ribas','node/4189768201'],['igreja','node/1641882906']]],
  ['Futebol nos bairros',[['coqueiros','way/37053633'],['mario-santiago','way/50543860'],['felicio','way/61792184']]]
 ];
 return async function abrir(secao,sinal){
  secao.innerHTML='<h3>Roteiros</h3><p>Marca um local no GPS. Quando estiveres perto, regista a visita.</p><output role="status">A carregar…</output>';
  const estado=secao.querySelector('output');
  if(percursoBaixa?.disponivel){
   const bloco=document.createElement('article');
   const titulo=document.createElement('h4'),botao=document.createElement('button'),lista=document.createElement('ol');
   titulo.textContent='Marginal e Baixa';
   for(const local of percursoBaixa.locais){
    const item=document.createElement('li');item.textContent=local.name;lista.append(item);
   }
   botao.type='button';botao.textContent='Iniciar percurso';
   botao.onclick=()=>{if(percursoBaixa.iniciar())fechar()};
   bloco.append(titulo,lista,botao);estado.before(bloco);
  }
  let visitas;
  try{visitas=await progresso.ler('roteiros')}
  catch{if(!sinal.aborted)estado.textContent='Progresso indisponível. Volta a abrir Roteiros para tentar de novo.';return}
  if(sinal.aborted)return;
  estado.textContent='';
  const rota=posicao();
  for(const [nome,pontos] of roteiros){
   const bloco=document.createElement('article');
   const titulo=document.createElement('h4');
   const total=pontos.filter(([id])=>visitas.has(id)).length;
   titulo.textContent=nome+' · '+total+'/'+pontos.length;
   bloco.append(titulo);secao.append(bloco);
   for(const [id,osm] of pontos){
    const ponto=catalogo.get(osm);
    if(!ponto)continue;
    const linha=document.createElement('div'),descr=document.createElement('span'),botao=document.createElement('button');
    linha.className='app-cidade-linha';descr.textContent=ponto.name;
    botao.type='button';
    const visitado=visitas.has(id),perto=distanciaCidade(rota,ponto)<=100;
    botao.textContent=visitado?'Visitado':perto?'Registar visita':'Marcar';
    botao.disabled=visitado;
    botao.onclick=async()=>{
     if(distanciaCidade(posicao(),ponto)>100){marcar(ponto);return}
     botao.disabled=true;
     try{
      await progresso.gravar('roteiros',id,1);visitas.set(id,1);
      if(sinal.aborted)return;
      botao.textContent='Visitado';
      titulo.textContent=nome+' · '+pontos.filter(([chave])=>visitas.has(chave)).length+'/'+pontos.length;
      estado.textContent='Visita registada.';
     }catch{if(!sinal.aborted){botao.disabled=false;estado.textContent='Não foi possível guardar a visita. Tenta novamente.'}}
    };
    linha.append(descr,botao);bloco.append(linha);
   }
  }
 }
}

function criarPercursoBaixa(catalogo,gps){
 // O ponto do museu está junto à via de acesso à Fortaleza, ao contrário do centro do monumento.
 const paragens=[['node/1700958810','Fortaleza de São Miguel'],['way/37053633'],
  ['node/9959968996'],['node/10286512369'],['way/408043157']];
 const etapas=paragens.map(([osm,nome])=>{
  const ponto=catalogo.get(osm);
  if(!ponto)return null;
  const local={...ponto,name:nome??ponto.name};
  const rua=gps.pontoRodoviario(local.x,local.z);
  if(!rua||distanciaCidade(rua,local)>100)return null;
  return {local,alvo:{...rua,name:local.name,osm:'percurso-baixa:'+osm}};
 });
 const hud=document.createElement('section');hud.id='percurso-baixa';hud.hidden=true;
 hud.setAttribute('aria-label','Percurso pela Marginal e Baixa');
 hud.innerHTML='<div role="status" aria-atomic="true"><strong></strong><span></span></div><button type="button" aria-label="Terminar percurso">×</button>';
 document.body.append(hud);
 const titulo=hud.querySelector('strong'),destino=hud.querySelector('span'),fechar=hud.querySelector('button');
 let indice=-1,concluido=false;
 function marcar(){
  const {alvo,local}=etapas[indice];
  titulo.textContent='Marginal e Baixa · '+(indice+1)+'/'+etapas.length;
  destino.textContent=local.name;
  gps.marcar(alvo);
 }
 function terminar(){
  if(indice>=0)gps.limparMarcacao(etapas[indice].alvo);
  indice=-1;concluido=false;hud.hidden=true;
 }
 fechar.onclick=terminar;
 return {
  locais:etapas.filter(Boolean).map(e=>e.local),
  disponivel:etapas.every(Boolean),
  iniciar(){
   if(!etapas.every(Boolean))return false;
   terminar();fechar.setAttribute('aria-label','Terminar percurso');indice=0;marcar();return true;
  },
  passo(pos,visivel,emVoo){
   hud.hidden=!visivel||(indice<0&&!concluido);
   if(hud.hidden||concluido||emVoo||distanciaCidade(pos,etapas[indice].alvo)>35)return;
   if(indice===etapas.length-1){
    gps.limparMarcacao(etapas[indice].alvo);
    indice=-1;concluido=true;
    titulo.textContent='Percurso concluído';destino.textContent='Marginal e Baixa · '+etapas.length+' locais';
    fechar.setAttribute('aria-label','Fechar resumo do percurso');
    return;
   }
   indice++;marcar();
  }
 };
}
