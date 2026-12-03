function criarAppRoteiros({catalogo,progresso,posicao,marcar}){
 const roteiros=[
  ['Miradouro e museus',[['fortaleza','node/7246710027'],['antropologia','node/5891924764'],['moeda','node/10286512369']]],
  ['Luanda cultural',[['palacio','way/408043157'],['oscar-ribas','node/4189768201'],['igreja','node/1641882906']]],
  ['Futebol nos bairros',[['coqueiros','way/36963342'],['mario-santiago','way/50543860'],['felicio','way/61792184']]]
 ];
 return async function abrir(secao,sinal){
  secao.innerHTML='<h3>Roteiros</h3><p>Marca um local no GPS. Quando estiveres perto, regista a visita.</p><output role="status">A carregar…</output>';
  const estado=secao.querySelector('output');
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
