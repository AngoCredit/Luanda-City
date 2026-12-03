function criarProgressoApps(identidade,pedido){
 const chave=(perfil,grupo)=>'lc.apps.'+(perfil||'visitante')+'.'+grupo;
 function lerLocal(perfil,grupo){
  try{return new Map(JSON.parse(localStorage.getItem(chave(perfil?.id,grupo))||'[]'))}
  catch{return new Map()}
 }
 async function ler(grupo){
  const perfil=identidade();
  if(perfil?.online){
   const caminho='/rest/v1/luanda_progresso_apps?select=chave,pontos&modulo=eq.'+encodeURIComponent(grupo);
   const registos=await pedido(caminho,undefined,'GET');
   return new Map(registos.map(r=>[r.chave,r.pontos]));
  }
  return lerLocal(perfil,grupo);
 }
 async function gravar(grupo,item,pontos){
  const perfil=identidade();
  if(perfil?.online)return pedido('/rest/v1/rpc/luanda_registar_progresso',{grupo,item,valor:pontos},'POST');
  const valores=lerLocal(perfil,grupo),melhor=Math.max(valores.get(item)??0,pontos);
  valores.set(item,melhor);
  localStorage.setItem(chave(perfil?.id,grupo),JSON.stringify([...valores]));
  return melhor;
 }
 return {ler,gravar};
}

function catalogoApps(locais,estabelecimentos){
 const catalogo=new Map();
 for(const ponto of locais)catalogo.set(ponto.osm,ponto);
 for(const [id,,name,x,z] of estabelecimentos){
  const tipo={n:'node',w:'way',r:'relation'}[id[0]];
  if(!tipo)continue;
  const osm=tipo+'/'+id.slice(1);
  if(name&&!catalogo.has(osm))catalogo.set(osm,{osm,name,x,z});
 }
 return catalogo;
}

const distanciaCidade=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
