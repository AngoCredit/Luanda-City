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
const editorMundo=(()=>{
 const box=el('mundo'),inputs=new Map(),select=el('categoria'),local=el('estabelecimento');
 let banners={},cadastro=[],disponivel=false;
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
  for(const [id,tipo,nome,x,z] of cadastro)if(tipo===select.value&&(nome+' '+id).toLocaleLowerCase('pt').includes(q))
   local.add(new Option((nome||tiposLocal[tipo])+' · '+id+' ('+x+', '+z+')',id));
  if(Array.from(local.options).some(o=>o.value===anterior))local.value=anterior;ver()
 }
 select.onchange=lista;el('procurar').oninput=lista;local.onchange=ver;
 function gerir(){
  banners[chave()]={ativo:campo('ativo').checked,texto:campo('texto').value.trim(),cor:campo('cor').value,imagem:campo('imagem').value.trim()};el('amostra').textContent=campo('texto').value||tiposLocal[select.value];el('amostra').style.backgroundColor=campo('cor').value
 }
 for(const k of ['ativo','texto','cor','imagem'])campo(k).oninput=gerir;
 el('repor-banner').onclick=()=>{delete banners[chave()];ver()};
 fetch('estabelecimentos.json').then(r=>r.json()).then(v=>{cadastro=v;lista()}).catch(()=>{el('amostra').textContent='Catálogo indisponível. Recarrega o painel.'});
 return {mostrar(cfg){
  disponivel=Object.hasOwn(cfg,'mundo');el('config-mundo').disabled=!disponivel;
  el('aviso-mundo').hidden=disponivel;banners=structuredClone(cfg.mundo?.banners||{});
  for(const [k,,v] of opcoesMundo){const i=inputs.get(k);i[typeof v==='boolean'?'checked':'value']=cfg.mundo?.[k]??v}ver()
 },ler(){
  if(!disponivel)return {};
  const mundo={banners};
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
async function painel(body={}){
 if(renovacao&&Date.now()+30000>=validade){
  try{sessao(await post('/auth/v1/token?grant_type=refresh_token',{refresh_token:renovacao}))}
  catch(e){sessao(null);el('painel').hidden=true;el('sair').hidden=true;el('login').hidden=false;throw Error('Sess?o expirada. Entra novamente.')}
 }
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
 mostrar(await painel({versao:revisao,mudancas:{...valores,...editorMundo.ler()}}));return 'Alterações guardadas.'
})};
el('sair').onclick=()=>executar(async()=>{try{await post('/auth/v1/logout?scope=local',{})}finally{sessao(null);el('painel').hidden=true;el('sair').hidden=true;el('login').hidden=false}});
