const campos=[
 {key:'aviso',label:'Aviso aos jogadores',type:'text',maxLength:160},
 {key:'veiculos',label:'Veículos no trânsito da Marginal',type:'number',min:0,max:12},
 {key:'peoes',label:'Peões a circular na Marginal',type:'number',min:0,max:5},
 {key:'radio',label:'Rádio disponível nos veículos',type:'checkbox'}
];
const el=id=>document.getElementById(id);
let token='',renovacao='',validade=0,revisao=0,ocupado=false;
function sessao(v){token=v?.access_token||'';renovacao=v?.refresh_token||'';validade=Date.now()+1000*(v?.expires_in||0)}
for(const {key,label,...props} of campos){
 const l=document.createElement('label'),i=document.createElement('input');l.textContent=label;
 Object.assign(i,props,{name:key,required:props.type==='number'});l.append(i);el('campos').append(l)
}
async function post(path,body){
 const headers={apikey:luandaCloud.key,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const r=await fetch(luandaCloud.url+path,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const v=await r.json();if(!r.ok)throw Error(v.message||v.msg||v.error_description||'Pedido recusado');return v
}
function criarEditorBannerFrota(prefixo,{largura,altura,bucket,pasta}){
 const campo=sufixo=>el(prefixo+'-'+sufixo);
 const entrada=campo('foto'),amostra=campo('amostra'),estado=campo('imagem-estado'),ativo=campo('ativo');
 const padrao='Usa a dimensão recomendada para manter a imagem nítida.';
 let imagem='',urlLocal='',ficheiro=null,preparacao=null,versaoImagem=0;
 campo('medida').textContent=largura+' × '+altura+' px';
 function mostrarImagem(url){
  if(urlLocal){URL.revokeObjectURL(urlLocal);urlLocal=''}
  amostra.hidden=!url;
  if(url)amostra.src=url;
  else amostra.removeAttribute('src');
 }
 async function normalizar(original){
  if(!['image/jpeg','image/png'].includes(original.type)||original.size>12*1024*1024)
   throw Error('Escolhe um JPG ou PNG até 12 MB.');
  const cabecalho=new Uint8Array(await original.slice(0,8).arrayBuffer());
  const valido=original.type==='image/png'?[137,80,78,71,13,10,26,10].every((v,i)=>cabecalho[i]===v):cabecalho[0]===255&&cabecalho[1]===216&&cabecalho[2]===255;
  if(!valido)throw Error('O conteúdo do ficheiro não é um JPG ou PNG válido.');
  const bitmap=await createImageBitmap(original);
  try{
   const medida=bitmap.width+' × '+bitmap.height+' px';
   if(bitmap.width===largura&&bitmap.height===altura&&original.size<=2097152)return {blob:original,medida};
   const c=document.createElement('canvas');
   c.width=largura;c.height=altura;
   const g=c.getContext('2d');
   g.imageSmoothingQuality='high';
   if(original.type==='image/jpeg'){g.fillStyle='#19282d';g.fillRect(0,0,largura,altura)}
   const escala=Math.min(largura/bitmap.width,altura/bitmap.height);
   const w=bitmap.width*escala,h=bitmap.height*escala;
   g.drawImage(bitmap,(largura-w)/2,(altura-h)/2,w,h);
   const blob=await new Promise(resolve=>c.toBlob(resolve,original.type,.94));
   if(!blob||blob.size>2097152)throw Error('Não foi possível preparar a imagem.');
   return {blob,medida};
  }finally{bitmap.close()}
 }
 entrada.onchange=()=>{
  const original=entrada.files[0],atual=++versaoImagem;
  ficheiro=null;entrada.setCustomValidity('');
  if(!original){preparacao=null;estado.textContent=padrao;mostrarImagem(imagem);return}
  estado.textContent='A preparar a imagem…';
  preparacao=normalizar(original).then(({blob,medida})=>{
   if(atual!==versaoImagem)return;
   ficheiro=blob;ativo.checked=true;
   estado.textContent='Original '+medida+' · Publicação '+largura+' × '+altura+' px';
   const url=URL.createObjectURL(blob);
   mostrarImagem(url);urlLocal=url;
  }).catch(erro=>{
   if(atual!==versaoImagem)return;
   entrada.setCustomValidity(erro.message);estado.textContent=erro.message;
   mostrarImagem(imagem);
  });
 };
 function definir(ad){
  versaoImagem++;preparacao=ficheiro=null;entrada.value='';entrada.setCustomValidity('');
  imagem=ad?.imagem||'';ativo.checked=!!imagem&&ad?.ativo!==false;
  mostrarImagem(imagem);estado.textContent=imagem?(ativo.checked?'Campanha publicada.':'Imagem guardada · campanha desativada.'):padrao;
 }
 campo('retirar').onclick=()=>definir(null);
 return {mostrar:definir,async ler(){
  await preparacao;
  if(!entrada.validity.valid)throw Error(entrada.validationMessage);
  if(ficheiro){
   const aEnviar=ficheiro,versao=versaoImagem;
   await confirmarSessao();
   const impres=await crypto.subtle.digest('SHA-256',await aEnviar.arrayBuffer());
   const hash=Array.from(new Uint8Array(impres),x=>x.toString(16).padStart(2,'0')).join('');
   const caminho=bucket+'/'+pasta+'/'+hash+(aEnviar.type==='image/png'?'.png':'.jpg');
   const r=await fetch(luandaCloud.url+'/storage/v1/object/'+caminho,{
    method:'POST',headers:{apikey:luandaCloud.key,Authorization:'Bearer '+token,'Content-Type':aEnviar.type,'Cache-Control':'max-age=31536000','x-upsert':'false'},
    body:aEnviar,signal:AbortSignal.timeout(20000)
   });
   const url=luandaCloud.url+'/storage/v1/object/public/'+caminho;
   if(!r.ok){
    const falha=await r.json().catch(()=>({}));
    if(r.status!==409&&Number(falha.statusCode)!==409)throw Error(falha.message||'Não foi possível carregar a imagem da campanha.');
   }
   if(versao!==versaoImagem)throw Error('A imagem mudou durante o envio. Guarda novamente.');
   imagem=url;ficheiro=null;
  }
  return imagem?{ativo:ativo.checked,texto:'',cor:'#19282d',imagem}:null
 }}
}
const editoresFrota=[
 [publicidadeTaxi.chave,criarEditorBannerFrota('taxi',publicidadeTaxi),'dos táxis'],
 [publicidadeAutocarro.chave,criarEditorBannerFrota('autocarro',publicidadeAutocarro),'dos autocarros']
];
const cadastro=fetch('estabelecimentos.json').then(r=>r.json());
const locaisDoMapa=fetch('locais.json').then(r=>r.json()).then(locais=>locais.map(p=>({
 ...p,x:(p.lon-13.2305)*110007.2,z:(-8.8085-p.lat)*111320
})));
const editorMissoes=criarEditorMissoes(Promise.all([locaisDoMapa,cadastro]).then(([locais,pontos])=>catalogoApps(locais,pontos)));
const sons=new Map();
for(const [id,nome] of Object.entries({ativo:'Som ativo',geral:'Volume geral (%)',ambiente:'Cidade e mar (%)',
 motor:'Motor e rodagem (%)',efeitos:'Passos, derrapagens e impactos (%)',radio:'Rádio (%)'})){
 const l=document.createElement('label'),i=document.createElement('input');
 i.type=id==='ativo'?'checkbox':'number';i.min=0;i.max=100;i.required=i.type==='number';
 l.textContent=nome;l.append(i);el('gestao-som').append(l);sons.set(id,i);
}
const editorMundo=(()=>{
 const box=el('mundo'),inputs=new Map(),select=el('categoria'),local=el('estabelecimento');
 let banners={},estabelecimentos=[],disponivel=false;
 for(const [key,nome,padrao,min,max] of opcoesMundo){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type=typeof padrao==='boolean'?'checkbox':'number';if(min){input.min=min;input.max=max;input.required=true}
  label.textContent=nome;label.append(input);box.append(label);inputs.set(key,input)
 }
 for(const [k,v] of Object.entries(tiposLocal))select.add(new Option(v,k));
 const campo=id=>el('banner-'+id);
 function chave(){return local.value||select.value}
 function ver(){
  const v=banners[chave()]||{};campo('ativo').checked=v.ativo!==false;campo('texto').value=v.texto||'';
  campo('cor').value=v.cor||'#124852';campo('imagem').value=v.imagem||'';
  el('amostra').textContent=v.texto||local.selectedOptions[0]?.textContent||'';el('amostra').style.backgroundColor=campo('cor').value
 }
 function lista(){
  const anterior=local.value,q=el('procurar').value.toLocaleLowerCase('pt');
  local.replaceChildren(new Option('Toda a categoria',''));
  for(const [id,tipo,nome,x,z] of estabelecimentos)if(tipo===select.value&&(nome+' '+id).toLocaleLowerCase('pt').includes(q))
   local.add(new Option((nome||tiposLocal[tipo])+' · '+id+' ('+x+', '+z+')',id));
  if(Array.from(local.options).some(o=>o.value===anterior))local.value=anterior;ver()
 }
 select.onchange=lista;el('procurar').oninput=lista;local.onchange=ver;
 function gerir(){
  banners[chave()]={ativo:campo('ativo').checked,texto:campo('texto').value.trim(),cor:campo('cor').value,imagem:campo('imagem').value.trim()};el('amostra').textContent=campo('texto').value||tiposLocal[select.value];el('amostra').style.backgroundColor=campo('cor').value
 }
 for(const k of ['ativo','texto','cor','imagem'])campo(k).oninput=gerir;
 el('repor-banner').onclick=()=>{delete banners[chave()];ver()};
 cadastro.then(v=>{estabelecimentos=v;lista()}).catch(()=>{el('amostra').textContent='Catálogo indisponível. Recarrega o painel.'});
 return {mostrar(cfg){
  disponivel=Object.hasOwn(cfg,'mundo');el('config-mundo').disabled=!disponivel;
  el('aviso-mundo').hidden=disponivel;banners=structuredClone(cfg.mundo?.banners||{});
  for(const [chave,editor] of editoresFrota)editor.mostrar(banners[chave]);
  editorMissoes.mostrar(cfg.mundo?.missoes);
  for(const [id,input] of sons)input[id==='ativo'?'checked':'value']=cfg.mundo?.som?.[id]??somMundoPadrao[id];
  for(const [k,,v] of opcoesMundo){const i=inputs.get(k);i[typeof v==='boolean'?'checked':'value']=cfg.mundo?.[k]??v}ver()
 },async ler(){
  if(!disponivel)return {};
  const mundo={banners,missoes:editorMissoes.ler(),som:Object.fromEntries([...sons].map(([id,i])=>[id,id==='ativo'?i.checked:i.valueAsNumber]))};
  for(const [chave,editor] of editoresFrota){
   const campanha=await editor.ler();
   if(campanha)banners[chave]=campanha;
   else delete banners[chave];
  }
  for(const [k,,v] of opcoesMundo){const i=inputs.get(k);mundo[k]=typeof v==='boolean'?i.checked:i.valueAsNumber}
  return {mundo}
 }}
})();

function mostrar(v){
 editorMundo.mostrar(v.config);
 revisao=v.config.revisao;
 for(const k of ['personagens','recentes','mensagens'])el(k).textContent=v[k];
 for(const c of campos){
  const i=el('definicoes').elements[c.key];if(c.type==='checkbox')i.checked=v.config[c.key];else i.value=v.config[c.key]
 }
 const lista=el('lista');lista.replaceChildren();
 for(const h of v.historico){
  const li=document.createElement('li');
  const diff=campos.filter(c=>h.antes[c.key]!==h.depois[c.key]).map(c=>c.label+' → '+String(h.depois[c.key]));
  if(JSON.stringify(h.antes.mundo)!==JSON.stringify(h.depois.mundo))diff.push('Ambiente, jogabilidade ou publicidade');
  li.textContent=new Date(h.instante).toLocaleString('pt')+' · '+(diff.join(' · ')||'Definições confirmadas')+' · '+h.autor;lista.append(li)
 }
 if(!v.historico.length)lista.textContent='Ainda não há alterações.';
 el('login').hidden=true;el('painel').hidden=false;el('sair').hidden=false
}
async function executar(fn){
 if(ocupado)return;ocupado=true;el('estado').textContent='A processar…';
 document.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{el('estado').textContent=await fn()||''}catch(e){el('estado').textContent=e.message}
 finally{ocupado=false;document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
async function confirmarSessao(){
 if(renovacao&&Date.now()+30000>=validade){
  try{sessao(await post('/auth/v1/token?grant_type=refresh_token',{refresh_token:renovacao}))}
  catch(e){sessao(null);el('painel').hidden=true;el('sair').hidden=true;el('login').hidden=false;throw Error('Sess?o expirada. Entra novamente.')}
 }
}
async function painel(body={}){
 await confirmarSessao();
 return post('/rest/v1/rpc/luanda_painel',body)
}
el('login').onsubmit=e=>{
 e.preventDefault();const registo=e.submitter?.value==='registo';
 executar(async()=>{token='';const f=e.target;const dados={email:f.email.value.trim(),password:f.senha.value};
  const v=await post(registo?'/auth/v1/signup':'/auth/v1/token?grant_type=password',dados);
  f.senha.value='';if(!v.access_token)return 'Verifica o teu email para confirmares o registo e depois entra aqui.';
  sessao(v);try{mostrar(await painel())}catch(e){sessao(null);throw e}
 })
};
el('atualizar').onclick=()=>executar(async()=>{mostrar(await painel())});
el('definicoes').onsubmit=e=>{e.preventDefault();executar(async()=>{
 const valores={};for(const c of campos){const i=e.target.elements[c.key];valores[c.key]=c.type==='checkbox'?i.checked:c.type==='number'?i.valueAsNumber:i.value}
 const mundo=await editorMundo.ler(),resposta=await painel({versao:revisao,mudancas:{...valores,...mundo}});
 if(Object.hasOwn(mundo,'mundo'))for(const [chave,,frota] of editoresFrota){
  const esperada=mundo.mundo.banners[chave],gravada=resposta.config?.mundo?.banners?.[chave];
  if(esperada?.imagem!==gravada?.imagem||esperada?.ativo!==gravada?.ativo){
   if(Number.isInteger(resposta.config?.revisao))revisao=resposta.config.revisao;
   throw Error('A campanha '+frota+' ainda não foi publicada. Verifica a configuração e volta a guardar.');
  }
 }
 mostrar(resposta);return 'Alterações guardadas.'
})};
el('sair').onclick=()=>executar(async()=>{try{await post('/auth/v1/logout?scope=local',{})}finally{sessao(null);el('painel').hidden=true;el('sair').hidden=true;el('login').hidden=false}});

criarAdminCarros({
 executar,
 async pedido(dados=null){await confirmarSessao();return post('/rest/v1/rpc/luanda_admin_carros',{dados})},
 async enviar(ficheiro,formato){
  const maximo=formato==='glb'?10485760:52428800;
  if(!ficheiro.name.toLowerCase().endsWith('.'+formato)||ficheiro.size<12||ficheiro.size>maximo)
   throw Error('Escolhe um '+formato+' até '+maximo/1048576+' MB.');
  const bytes=await ficheiro.arrayBuffer();
  if(formato==='glb')empacotarCarroGlb(bytes);
  await confirmarSessao();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
   x=>x.toString(16).padStart(2,'0')).join('');
  const caminho='carros/'+hash+'.'+formato;
  const r=await fetch(luandaCloud.url+'/storage/v1/object/luanda-carros-'+formato+'/'+caminho,{
   method:'POST',headers:{apikey:luandaCloud.key,Authorization:'Bearer '+token,'x-upsert':'false',
    'Content-Type':formato==='glb'?'model/gltf-binary':'application/octet-stream'},body:ficheiro,signal:AbortSignal.timeout(60000)
  });
  if(!r.ok){
   const erro=await r.json().catch(()=>({}));
   if(r.status!==409&&Number(erro.statusCode)!==409)throw Error(erro.message||'Não foi possível enviar o carro.');
  }
  return caminho;
 }
});
criarAdminResidencias({
 executar,
 async pedido(dados){await confirmarSessao();return post('/rest/v1/rpc/luanda_admin_residencias',{dados})}
});
criarAdminEstabelecimentos({
 executar,
 async pedido(dados){await confirmarSessao();return post('/rest/v1/rpc/luanda_admin_estabelecimentos',{dados})}
});
