function criarEditorMissoes(catalogoPedido){
 const lista=document.querySelector('#lista-missoes'),opcoes=document.querySelector('#locais-missao'),adicionar=document.querySelector('#adicionar-missao');
 const locais=new Map(),linhas=new Map();
 let catalogoPronto=false;
 catalogoPedido.then(catalogo=>{
  for(const p of catalogo.values())locais.set(p.name.replace(/\s+/g,' ').slice(0,125)+' · '+p.osm,p);
  for(const [rotulo] of locais)opcoes.append(new Option(rotulo));
  catalogoPronto=true;adicionar.disabled=false;
  for(const {inicio,fim} of linhas.values())for(const campo of [inicio,fim]){
   const ponto=campo.anterior;
   if(!ponto||campo.input.value!==ponto.name)continue;
   const item=[...locais].find(([,v])=>Math.hypot(v.x-ponto.x,v.z-ponto.z)<1);
   if(item)campo.input.value=item[0];
  }
 }).catch(()=>{adicionar.disabled=true;document.querySelector('#estado-catalogo-missao').textContent='O catálogo de locais está indisponível.'});
 function campo(pai,nome,tipo,valor){
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=nome;input.type=tipo;
  if(tipo==='checkbox')input.checked=valor;else{input.value=valor??'';input.required=true}
  label.append(input);pai.append(label);return input;
 }
 function linha(m){
  const item=document.createElement('fieldset'),titulo=document.createElement('legend'),campos=document.createElement('div');
  titulo.textContent=m.nome||'Nova missão';
  campos.className='campos-missao';item.append(titulo,campos);lista.append(item);
  const nome=campo(campos,'Nome','text',m.nome);
  nome.maxLength=90;nome.oninput=()=>{titulo.textContent=nome.value||'Nova missão'};
  function local(rotulo,anterior){
   const entrada=campo(campos,rotulo,'text',anterior?.name);
   entrada.setAttribute('list','locais-missao');
   if(catalogoPronto&&anterior){
    const encontrado=[...locais].find(([,p])=>Math.hypot(p.x-anterior.x,p.z-anterior.z)<1);
    if(encontrado)entrada.value=encontrado[0];
   }
   return {input:entrada,anterior};
  }
  const rotuloTipo=document.createElement('label'),tipo=document.createElement('select');
  rotuloTipo.textContent='Tipo de missão';
  tipo.add(new Option('Entrega','entrega'));tipo.add(new Option('Percurso de visita','visita'));
  tipo.value=m.tipo==='visita'?'visita':'entrega';rotuloTipo.append(tipo);campos.append(rotuloTipo);
  const inicio=local('Ponto de partida',m.inicio),fim=local('Destino',m.fim);
  const ganho=campo(campos,'Prémio (AOA)','number',m.ganho),tempo=campo(campos,'Tempo mínimo (segundos)','number',m.tempo);
  ganho.min=1;ganho.max=50000;tempo.min=5;tempo.max=900;
  const ativo=campo(campos,'Ativa no jogo','checkbox',m.ativo);
  const abre=campo(campos,'Início a partir das (Luanda)','time',m.horario?.inicio);
  const fecha=campo(campos,'Início até às (Luanda)','time',m.horario?.fim);
  abre.required=fecha.required=false;
  const retirar=document.createElement('button');retirar.type='button';retirar.className='sec';retirar.textContent='Remover missão';
  retirar.onclick=()=>{linhas.delete(m.id);item.remove()};item.append(retirar);
  linhas.set(m.id,{nome,tipo,inicio,fim,ganho,tempo,ativo,abre,fecha});
 }
 adicionar.disabled=true;
 adicionar.onclick=()=>{if(catalogoPronto&&linhas.size<36)linha({id:'missao-'+crypto.randomUUID(),ganho:200,tempo:30,ativo:true})};
 function mostrar(missoes){
  lista.replaceChildren();linhas.clear();
  for(const missao of Array.isArray(missoes)?missoes:[])linha(missao);
 }
 function ler(){
  function ponto(c){
   const valor=locais.get(c.input.value);
   if(valor)return {name:valor.name.replace(/\s+/g,' ').slice(0,140),x:valor.x,z:valor.z};
   if(c.anterior&&c.input.value===c.anterior.name)return c.anterior;
   throw Error('Escolhe o ponto de recolha e de entrega na lista de locais.');
  }
  return [...linhas].map(([id,f])=>{
   const inicio=f.abre.value,fim=f.fecha.value;
   if((inicio||fim)&&(!inicio||!fim||inicio===fim))throw Error('Indica duas horas distintas para limitar o início da missão.');
   return {id,nome:f.nome.value.trim(),tipo:f.tipo.value,inicio:ponto(f.inicio),fim:ponto(f.fim),
    ganho:f.ganho.valueAsNumber,tempo:f.tempo.valueAsNumber,ativo:f.ativo.checked,
    ...(inicio?{horario:{inicio,fim}}:{})}
  });
 }
 return {mostrar,ler};
}
