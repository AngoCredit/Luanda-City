function criarGPS(bytes,locais,{places:regioes={},bounds,tiles,size:tamanhoSetor},{territorios=[],referencias=[],estabelecimentos=[]}={}){
 const view=new DataView(bytes),n=view.getUint32(0,true),xy=new Int16Array(bytes,4,n*2);
 const adj=new Array(n),passeios=new Array(n),cells=new Map(),vias=[],quadras=new Map(),redeLocal=new Map(),vertices=new Map(),size=500;
 const key=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size);
 const coord=i=>[xy[i*2],xy[i*2+1]];
 const link=(a,b)=>(adj[a]??=[]).push(b);
 for(let off=4+n*4;off<bytes.byteLength;){
  const kind=view.getUint8(off),dir=view.getUint8(off+1),len=view.getUint32(off+2,true);off+=6;
  let a=view.getUint32(off,true);off+=4;
  for(let i=1;i<len;i++,off+=4){
   const b=view.getUint32(off,true),[x,z]=coord(a),[u,v]=coord(b);
   if(dir)vias.push([a,b,kind]);
   if(dir&1)link(a,b);if(dir&2)link(b,a);
   if(dir){(passeios[a]??=[]).push(b);(passeios[b]??=[]).push(a)}
   if(dir){for(const id of [a,b])if(!vertices.has(id))vertices.set(id,true)}
   // Clip drawing by tile bounds, including segments which cross tile boundaries.
   for(let ix=Math.floor(Math.min(x,u)/size);ix<=Math.floor(Math.max(x,u)/size);ix++)
    for(let iz=Math.floor(Math.min(z,v)/size);iz<=Math.floor(Math.max(z,v)/size);iz++){
     const k=ix+','+iz;if(!cells.has(k))cells.set(k,[new Path2D(),new Path2D(),new Path2D()]);
     const path=cells.get(k)[kind];path.moveTo(x,z);path.lineTo(u,v)
    }
   a=b
  }
 }
 for(const [a,b,tipo] of vias){
  const [x,z]=coord(a),[u,v]=coord(b),r=[x,z,u,v,(passeios[a]?.length??0)>=3];
  const segmento=[x,z,u,v,tipo];
  for(let i=Math.floor(Math.min(x,u)/120);i<=Math.floor(Math.max(x,u)/120);i++){
   for(let j=Math.floor(Math.min(z,v)/120);j<=Math.floor(Math.max(z,v)/120);j++){
    const chave=i+':'+j;
    if(!redeLocal.has(chave))redeLocal.set(chave,[]);
    redeLocal.get(chave).push(segmento);
    if(tipo===2){
     if(!quadras.has(chave))quadras.set(chave,[]);
     quadras.get(chave).push(r);
    }
   }
  }
 }
 const grid=new Map();
 for(const id of vertices.keys()){const [x,z]=coord(id),k=key(x,z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(id)}
 function nearest(x,z){
  let best=-1,dist=Infinity;
  for(let r=0;r<=88;r++){
   const cx=Math.floor(x/size),cz=Math.floor(z/size);
   for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
    if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
    for(const id of grid.get((cx+i)+','+(cz+j))||[]){const d=Math.hypot(x-xy[2*id],z-xy[2*id+1]);if(d<dist){best=id;dist=d}}
   }
   if(dist<r*size)break;
  }return best
 }
 function pontoRodoviario(x,z){
  const id=nearest(x,z);
  if(id<0)return null;
  const [px,pz]=coord(id);
  const seguinte=adj[id]?.[0],angle=seguinte===undefined?undefined:Math.atan2(xy[2*seguinte]-px,xy[2*seguinte+1]-pz);
  return {x:px,z:pz,angle};
 }
 function route(a,b){
  if(a<0||b<0)return [];
  const heap=[],prev=new Map(),cost=new Map([[a,0]]),end=coord(b);
  function push(id,g){const [x,z]=coord(id),item=[g+Math.hypot(x-end[0],z-end[1]),id,g];let i=heap.length;heap.push(item);
   while(i){const j=(i-1)>>1;if(heap[j][0]<=item[0])break;heap[i]=heap[j];i=j}heap[i]=item}
  function pop(){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[j][0]>=last[0])break;heap[i]=heap[j];i=j}heap[i]=last}return first}
  push(a,0);while(heap.length){const [,id,g]=pop();if(id===b){const path=[];for(let i=id;i!==undefined;i=prev.get(i))path.push(coord(i));return path.reverse()}
   if(cost.get(id)!==g)continue;
   for(const v of adj[id]||[]){const d=g+Math.hypot(xy[id*2]-xy[v*2],xy[id*2+1]-xy[v*2+1]);if(d<(cost.get(v)??Infinity)){cost.set(v,d);prev.set(v,id);push(v,d)}}
  }return []
 }
 const dlg=document.createElement('dialog');dlg.id='gps';
 dlg.innerHTML='<header><div><strong>Mapa de Luanda</strong><small class="gps-legenda"><b></b> Via principal <b></b> Rua <b></b> Costa <i></i> Jogador online <em>◆</em> Missão <span data-legenda-sic hidden>★ SIC</span> <em class="gps-legenda-casa">⌂</em> Residência</small></div><button data-close>Voltar ao jogo</button></header><div class="gps-area"><canvas aria-label="Mapa de ruas de Luanda"></canvas><div class="gps-residencias" role="group" aria-label="Residências no mapa"></div></div><footer><select aria-label="Marcar local"><option value="">Escolher um local</option></select><button data-minus aria-label="Afastar">−</button><button data-plus aria-label="Aproximar">+</button><button data-overview>Vista geral</button><button data-clear>Limpar destino</button><output></output><small>© colaboradores do OpenStreetMap · ODbL</small></footer>';
 const earth=document.createElement('a');
 earth.href='https://earth.google.com/web/search/Luanda/';
 earth.target='_blank';earth.rel='noopener noreferrer';
 earth.textContent='Ver Luanda no Google Earth';
 dlg.querySelector('footer small').before(earth);
 document.body.append(dlg);
 const camadaCasas=dlg.querySelector('.gps-residencias'),marcadoresCasas=new Map();
 const legendaProprias=document.createElement('span'),iconeProprias=document.createElement('em');
 legendaProprias.hidden=true;legendaProprias.className='gps-legenda-proprias';
 iconeProprias.textContent='⌂';iconeProprias.setAttribute('aria-hidden','true');
 legendaProprias.append(iconeProprias,' As minhas propriedades');
 dlg.querySelector('.gps-legenda').append(' ',legendaProprias);
 let abrirCasa=null,aoAbrirMapa=null;
 const canvas=dlg.querySelector('canvas'),select=dlg.querySelector('select'),status=dlg.querySelector('output');
 locais.forEach((v,i)=>select.add(new Option(v.name,i)));
 const painel=document.createElement('button');
 painel.id='minimapa';painel.type='button';painel.hidden=true;
 painel.setAttribute('aria-label','Ampliar mapa');painel.setAttribute('aria-controls','gps');
 painel.setAttribute('aria-haspopup','dialog');painel.setAttribute('aria-keyshortcuts','M');
 painel.innerHTML='<canvas aria-hidden="true"></canvas><span class="minimapa-barra" aria-hidden="true"><b>Mapa</b><small></small></span><span class="sic-estrela" hidden>★</span>';
 document.body.append(painel);
 const mini=painel.querySelector('canvas'),miniCtx=mini.getContext('2d'),distanciaHud=painel.querySelector('small');
 let ultimaPintura=-Infinity,ultimaVista=null;
 let player={x:0,z:0},mission,car,rot=0,target=null,path=[],last=null,center=[0,0],scale=.6,drag=null;
 const [oeste,norte,leste,sul]=bounds;
 const categorias={aeroporto:'Aeroporto',porto:'Porto',hospital:'Saúde',faculdade:'Ensino superior',
  escola:'Escola',mercado:'Mercado',shopping:'Centro comercial',hotel:'Hotel',restaurante:'Restaurante',
  empresa:'Empresa',futebol:'Desporto',cemiterio:'Cemitério',bar:'Bar',barbeiro:'Barbearia',discoteca:'Discoteca',barcos:'Cais'};
 const essenciais=new Set(['aeroporto','porto','hospital','faculdade','mercado','shopping']);
 const pontosMapa=[
  ...locais.map(p=>({...p,zoom:.075})),
  ...referencias.map(([x,z,name])=>({x,z,name,zoom:.13})),
  ...estabelecimentos.filter(([, ,nome])=>nome.trim()).map(([osm,tipo,name,x,z])=>
   ({osm,tipo,name,x,z,zoom:essenciais.has(tipo)?.18:.36}))
 ];
 const rotulosTerritoriais=[
  ...territorios.filter(t=>t.tipo==='Município'),
  ...territorios.filter(t=>t.tipo==='Bairro')
 ];
 let pontosVisiveis=[];
 const setoresDisponiveis=new Set(tiles),fundoMapa=new Map();
 function imagemMapa(chave){
  if(fundoMapa.has(chave)){
   const imagem=fundoMapa.get(chave);
   fundoMapa.delete(chave);fundoMapa.set(chave,imagem);
   return imagem;
  }
  const imagem=new Image();
  imagem.onload=()=>paint();
  imagem.src='regiao/mapa/'+chave+'.png';
  fundoMapa.set(chave,imagem);
  if(fundoMapa.size>64)fundoMapa.delete(fundoMapa.keys().next().value);
  return imagem;
 }
 function choose(pt){path=[];pt={...pt};pt.x=Math.min(leste,Math.max(oeste,pt.x));pt.z=Math.min(sul,Math.max(norte,pt.z));target=pt;last=null;updatePath();paint()}
 let arrivedAt=null;
 function updatePath(){const dest=target||mission;
  if(!dest){if(path.length)path=[];arrivedAt=null;last=null;if(status.textContent)status.textContent='';return}
  if(dest===arrivedAt)return;
  arrivedAt=null;
  if(Math.hypot(player.x-dest.x,player.z-dest.z)<=15){
   arrivedAt=dest;path=[];last=null;status.textContent='Destino alcançado';paint();return
  }
  if(last&&Math.hypot(player.x-last.x,player.z-last.z)<22)return;
  const wasTracking=last!==null;last={...player};
  const start=nearest(player.x,player.z),[sx,sz]=start<0?[NaN,NaN]:coord(start);
  const ahead=wasTracking?path.findIndex(([x,z])=>x===sx&&z===sz):-1;
  path=ahead>=0?path.slice(ahead):route(start,nearest(dest.x,dest.z));
  status.textContent=(dest.name||'Objetivo da missão')+(path.length?'':' · Sem ligação rodoviária')
 }
 const estrela=painel.querySelector('.sic-estrela'),legendaSic=dlg.querySelector('[data-legenda-sic]');
 let viatura=null,encontro=null,linhaServico=null,jogadoresMapa=[],missoesMapa=[],policiaMapa=[],busca=false,ultimaBusca=-Infinity;
 function draw(c,w,h,cx,cz,s,angle,full,dpi){
  c.setTransform(dpi,0,0,dpi,0,0);c.fillStyle='#1c303d';c.fillRect(0,0,w,h);
  const centroY=h/2;
  c.save();c.translate(w/2,centroY);c.rotate(angle);c.scale(s,s);c.translate(-cx,-cz);
  const reach=full?Math.hypot(w,h)/2/s:Math.hypot(w,h)/s;
  const geral=imagemMapa('luanda');
  if(geral.complete&&geral.naturalWidth)c.drawImage(geral,oeste,norte,leste-oeste,sul-norte);
  if(s>=Math.max(.12,Math.max(w,h)/(6*tamanhoSetor))){
   const cos=Math.abs(Math.cos(angle)),sen=Math.abs(Math.sin(angle));
   const raioX=(w*cos+h*sen)/(2*s),raioZ=(w*sen+h*cos)/(2*s);
   for(let ix=Math.floor((cx-raioX)/tamanhoSetor);ix<=Math.floor((cx+raioX)/tamanhoSetor);ix++){
    for(let iz=Math.floor((cz-raioZ)/tamanhoSetor);iz<=Math.floor((cz+raioZ)/tamanhoSetor);iz++){
     const chave=ix+'_'+iz;
     if(!setoresDisponiveis.has(chave))continue;
     const imagem=imagemMapa(chave);
     if(imagem.complete&&imagem.naturalWidth)c.drawImage(imagem,ix*tamanhoSetor,iz*tamanhoSetor,tamanhoSetor,tamanhoSetor);
    }
   }
  }
  for(let k=0;k<3;k++){
   if(full&&s<.04&&k===1)continue;
   c.strokeStyle=['#567789','#858984','#ded2b1'][k];c.lineWidth=(k===2?2.6:k===0?1.4:1.05)/s;
   c.lineCap=c.lineJoin='round';
   for(let ix=Math.floor(Math.max(oeste,cx-reach)/size);ix<=Math.floor(Math.min(leste,cx+reach)/size);ix++)
    for(let iz=Math.floor(Math.max(norte,cz-reach)/size);iz<=Math.floor(Math.min(sul,cz+reach)/size);iz++){const tile=cells.get(ix+','+iz);if(tile)c.stroke(tile[k])}
  }
  function line(points){if(!points.length)return;c.beginPath();points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.strokeStyle='#241e2a';c.lineWidth=8/s;c.stroke();c.strokeStyle='#df9ff2';c.lineWidth=4/s;c.stroke()}
  line(path);
  if(linhaServico&&viatura){
   c.beginPath();c.moveTo(viatura.x,viatura.z);
   for(let i=linhaServico.indice;i<linhaServico.rota.length;i++)c.lineTo(...linhaServico.rota[i]);
   c.strokeStyle='#27d3ac';c.lineWidth=3.5/s;c.stroke();
  }
  function dot(p,color,r){if(!p)return;c.fillStyle=color;c.beginPath();c.arc(p.x,p.z,r/s,0,Math.PI*2);c.fill()}
  for(const p of missoesMapa){
   if(Math.hypot(p.x-cx,p.z-cz)>reach)continue;
   const r=(full?5:3.7)/s;
   c.beginPath();c.moveTo(p.x,p.z-r);c.lineTo(p.x+r,p.z);c.lineTo(p.x,p.z+r);c.lineTo(p.x-r,p.z);
   c.closePath();c.fillStyle='#ffd267';c.fill();c.strokeStyle='#282021';c.lineWidth=1.5/s;c.stroke();
  }
  dot(encontro,'#9bffe5',4);dot(viatura,'#27d3ac',6);
  dot(mission,'#ffd267',4);dot(car,'#ff8154',3);dot(target,target?.osm?.startsWith('missao:')?'#ffd267':'#df9ff2',5);
  for(const p of jogadoresMapa){
   const mx=full?p.x-cx:p.x-player.x,mz=full?p.z-cz:p.z-player.z;
   if(Math.hypot(mx,mz)>reach)continue;
   const r=(full?6.6:5)/s;
   c.save();c.translate(p.x,p.z);c.rotate(-angle);
   c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle='#192e43';c.fill();
   c.strokeStyle='#b9e8ff';c.lineWidth=1.5/s;c.stroke();
   c.fillStyle='#eef9ff';c.beginPath();c.arc(0,-r*.30,r*.22,0,Math.PI*2);c.fill();
   c.beginPath();c.ellipse(0,r*.31,r*.40,r*.23,0,0,Math.PI*2);c.fill();c.restore();
   if(full&&s>=.14){
    c.font=650+' '+11/s+'px system-ui';c.fillStyle='#e3f6ff';c.strokeStyle='#152331';
    c.lineWidth=3/s;c.textAlign='left';c.strokeText(p.nome,p.x+10/s,p.z+3/s);
    c.fillText(p.nome,p.x+10/s,p.z+3/s);
   }
  }
  if(busca){
   c.beginPath();c.arc(player.x,player.z,14/s,0,Math.PI*2);
   c.fillStyle='#ff394e38';c.fill();c.strokeStyle='#ff6579';c.lineWidth=1.5/s;c.stroke();
   for(const p of policiaMapa){
    dot(p,'#111a2b',7);
    c.save();c.translate(p.x,p.z);c.rotate(-angle);
    c.fillStyle='#ff5369';c.fillRect(-5/s,-2.5/s,5/s,5/s);
    c.fillStyle='#569bff';c.fillRect(0,-2.5/s,5/s,5/s);c.restore();
   }
  }
  c.translate(player.x,player.z);c.rotate(-rot);c.fillStyle='white';c.strokeStyle='#172327';c.lineWidth=1.5/s;c.beginPath();c.moveTo(0,-8/s);c.lineTo(5/s,5/s);c.lineTo(0,3/s);c.lineTo(-5/s,5/s);c.closePath();c.fill();c.stroke();c.restore();
  if(full){
   c.font='600 12px system-ui';c.fillStyle='#ddf2eb';c.strokeStyle='#192327';c.lineWidth=3;c.textAlign='center';
   const usados=[];
   function legenda(nome,a,b,centrar){
    const largura=c.measureText(nome).width,esq=centrar?a-largura/2:a;
    const dir=esq+largura;
    if(esq<8||dir>w-8||b<24||b>h-15||(b<39&&dir>w-49)||
      usados.some(([x,y,d])=>esq<d+9&&dir>x-9&&Math.abs(b-y)<18))return false;
    c.strokeText(nome,a,b);c.fillText(nome,a,b);usados.push([esq,b,dir]);
    return true;
   }
   const nomes=new Set();
   for(const {nome,tipo,limites:[x,z,u,v]} of rotulosTerritoriais){
    if(tipo==='Bairro'&&s<.045)continue;
    if(legenda(nome,w/2+((x+u)/2-cx)*s,h/2+((z+v)/2-cz)*s,true))nomes.add(nome);
   }
   for(const [nome,[x,z]] of Object.entries(regioes)){
    if(!nomes.has(nome))legenda(nome,w/2+(x-cx)*s,h/2+(z-cz)*s,true);
   }
   c.font='600 11px system-ui';c.fillStyle='#e2d7bd';c.textAlign='left';
   pontosVisiveis=[];
   for(const ponto of pontosMapa){
    if(s<ponto.zoom)continue;
    const a=w/2+(ponto.x-cx)*s,b=h/2+(ponto.z-cz)*s;
    c.fillStyle=ponto.tipo?'#f0c47e':'#bde6e3';
    if(a<7||a>w-7||b<7||b>h-7||!legenda(ponto.name,a+7,b+4,false))continue;
    c.beginPath();c.arc(a,b,3,0,Math.PI*2);c.fill();
    pontosVisiveis.push({ponto,a,b,largura:c.measureText(ponto.name).width});
   }
   c.textAlign='center';c.fillText('▲ N',w-28,20);
  }else{
   const raio=Math.max(9,Math.min(w/2-14,h/2-13)),nx=w/2+Math.sin(angle)*raio,ny=centroY-Math.cos(angle)*raio;
   c.font='700 10px system-ui';c.textAlign='center';c.textBaseline='middle';
   c.fillStyle='#182a30';c.beginPath();c.arc(nx,ny,8,0,Math.PI*2);c.fill();
   c.fillStyle='#f6dba3';c.fillText('N',nx,ny);
  }
 }
 function medidas(el){
  const w=Math.max(1,el.clientWidth),h=Math.max(1,el.clientHeight),dpi=Math.min(2,window.devicePixelRatio||1);
  const largura=Math.round(w*dpi),altura=Math.round(h*dpi);
  if(el.width!==largura||el.height!==altura){el.width=largura;el.height=altura}
  return {w,h,dpi};
 }
 function desenharMarcadoresCasas(w,h){
  for(const {casa,botao} of marcadoresCasas.values()){
   const x=w/2+(casa.x-center[0])*scale,z=h/2+(casa.z-center[1])*scale;
   botao.hidden=x<14||z<14||x>w-14||z>h-14;
   if(botao.hidden)continue;
   botao.style.left=x+'px';botao.style.top=z+'px';
   botao.classList.toggle('gps-casa-direita',x>w/2);
  }
 }
 function residencias(casas,proprias={}){
  const vistos=new Set();
  let temProprias=false;
  for(const casa of casas){
   vistos.add(casa.id);
   let item=marcadoresCasas.get(casa.id);
   if(!item){
    const botao=document.createElement('button'),icone=document.createElement('span'),resumo=document.createElement('span');
    botao.type='button';botao.className='gps-casa';icone.textContent='⌂';icone.setAttribute('aria-hidden','true');
    resumo.className='gps-casa-resumo';botao.append(icone,resumo);
    item={botao,resumo,casa};marcadoresCasas.set(casa.id,item);camadaCasas.append(botao);
    botao.onclick=()=>{dlg.close();abrirCasa?.(item.casa.id)};
   }
   item.casa=casa;
   const propria=!!proprias&&Object.hasOwn(proprias,casa.id);
   if(propria)temProprias=true;
   item.botao.classList.toggle('gps-casa-propria',propria);
   item.resumo.textContent=casa.nome+' · '+(propria?'Minha propriedade':situacaoResidencia(casa));
  }
  for(const [id,item] of marcadoresCasas)if(!vistos.has(id)){item.botao.remove();marcadoresCasas.delete(id)}
  legendaProprias.hidden=!temProprias;
  paint();
 }
 function paint(){
  if(!dlg.open)return;
  const {w,h,dpi}=medidas(canvas);
  draw(canvas.getContext('2d'),w,h,...center,scale,0,true,dpi);
  desenharMarcadoresCasas(w,h);
  ultimaVista={...player,rot,path,mission,car}
 }
 function toggle(){if(dlg.open){dlg.close();return}center=[player.x,player.z];dlg.showModal();paint();aoAbrirMapa?.()}
 painel.onclick=toggle;dlg.querySelector('[data-close]').onclick=toggle;
 dlg.onkeydown=e=>{if(e.code==='KeyM'){e.preventDefault();e.stopPropagation();if(!e.repeat)toggle()}};
 select.onchange=()=>{if(select.value!==''){const l=locais[+select.value];center=[l.x,l.z];choose(l)}};
 function limparMarcacao(ponto){
  if(ponto&&target?.osm!==ponto.osm)return;
  target=null;last=null;select.value='';updatePath();paint();
 }
 dlg.querySelector('[data-clear]').onclick=()=>limparMarcacao();
 function escalaGeral(){return Math.min(Math.max(1,canvas.clientWidth-48)/(leste-oeste),Math.max(1,canvas.clientHeight-48)/(sul-norte))}
 function zoom(f){scale=Math.max(escalaGeral(),Math.min(2,scale*f));paint()}
 dlg.querySelector('[data-overview]').onclick=()=>{
  center=[(oeste+leste)/2,(norte+sul)/2];scale=escalaGeral();
  paint()
 };
 dlg.querySelector('[data-plus]').onclick=()=>zoom(2);dlg.querySelector('[data-minus]').onclick=()=>zoom(.5);
 canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.4:1/1.4)};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,...center]};
 canvas.onpointermove=e=>{if(!drag)return;center=[drag[2]-(e.clientX-drag[0])/scale,drag[3]-(e.clientY-drag[1])/scale];paint()};
 canvas.onpointerup=e=>{
  if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){
   const r=canvas.getBoundingClientRect();
   const x=center[0]+(e.clientX-r.left-r.width/2)/scale,z=center[1]+(e.clientY-r.top-r.height/2)/scale;
   let destino=null,dist=12/scale;
   for(const p of missoesMapa){
    const d=Math.hypot(p.x-x,p.z-z);
    if(d<dist){dist=d;destino=p}
   }
   const horizontal=e.clientX-r.left,vertical=e.clientY-r.top;
   for(const {ponto,a,b,largura} of pontosVisiveis){
    const d=Math.hypot(ponto.x-x,ponto.z-z);
    const naLegenda=horizontal>=a+7&&horizontal<=a+7+largura&&vertical>=b-8&&vertical<=b+6;
    if(naLegenda||d<dist){
     dist=d;
     destino={...ponto,name:ponto.tipo?ponto.name+' · '+categorias[ponto.tipo]:ponto.name};
     if(naLegenda)break;
    }
   }
   select.value='';choose(destino||{x,z,name:'Ponto marcado'});
  }
  drag=null
 };
 canvas.onpointercancel=()=>drag=null;
 dlg.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))document.querySelector('body>canvas').focus()});
 new ResizeObserver(paint).observe(canvas);
 function ruasProximas(x,z,raio){
  const ruas=new Set();
  for(let a=Math.floor((x-raio)/120);a<=Math.floor((x+raio)/120);a++)
   for(let b=Math.floor((z-raio)/120);b<=Math.floor((z+raio)/120);b++)
    for(const trecho of redeLocal.get(a+':'+b)??[])ruas.add(trecho);
  return [...ruas];
 }
 return {toggle,residencias,ligarResidencias(abrir,atualizar){abrirCasa=abrir;aoAbrirMapa=atualizar},pontoRodoviario,ruasProximas,viasPrincipais:(a,b)=>quadras.get(a+':'+b)||[],marcar:choose,limparMarcacao,missoes(pontos){missoesMapa=pontos;paint()},jogadores(pontos){jogadoresMapa=pontos;paint()},rede:{size,coord,nos:(i,j)=>grid.get(i+','+j)||[],vizinhos:(id,peao)=>(peao?passeios:adj)[id]||[]},
 policia(pontos,ativa){
  policiaMapa=pontos;
  if(busca===ativa)return;
  busca=ativa;estrela.hidden=legendaSic.hidden=!ativa;
  painel.setAttribute('aria-label',ativa?'Ampliar mapa · Procurado pelo SIC':'Ampliar mapa');
  document.body.toggleAttribute('data-sic-procurado',ativa);
  paint()
 },marcarServico(v,e=null,linha=null){
  viatura=v;encontro=e;linhaServico=linha;
  paint()
 },percurso(a,b){return route(nearest(a.x,a.z),nearest(b.x,b.z))},
 get aberto(){return dlg.open},
 radar(p,heading,goal,vehicle,mostrar,tempo,alcance){
  player=p;rot=heading;
  const objetivoMudou=goal!==mission;
  if(objetivoMudou&&!target)last=null;
  mission=goal;car=vehicle;
  const oculto=!mostrar;
  if(painel.hidden!==oculto){painel.hidden=oculto;ultimaPintura=-Infinity}
  if(!objetivoMudou&&tempo-ultimaPintura<58)return;
  ultimaPintura=tempo;
  updatePath();
  const buscaMudou=busca&&tempo-ultimaBusca>=400;
  if(dlg.open&&(buscaMudou||!ultimaVista||Math.hypot(p.x-ultimaVista.x,p.z-ultimaVista.z)>.5||
   Math.abs(Math.sin(rot-ultimaVista.rot))>.02||path!==ultimaVista.path||mission!==ultimaVista.mission||car!==ultimaVista.car)){
   if(buscaMudou)ultimaBusca=tempo;
   paint();
  }
  if(!mostrar)return;
  const {w,h,dpi}=medidas(mini);
  draw(miniCtx,w,h,p.x,p.z,w/alcance,rot,false,dpi);
  const destino=target||mission||encontro;
  const metros=destino?Math.round(Math.hypot(p.x-destino.x,p.z-destino.z)):0;
  const texto=destino&&metros>15?(metros>=1000?(metros/1000).toFixed(1).replace('.',',')+' km':metros+' m'):'';
  if(distanciaHud.textContent!==texto)distanciaHud.textContent=texto;
 }}
}
