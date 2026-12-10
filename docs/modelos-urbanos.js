function criarMostruarioUrbano(carregar, base='assets/urban-v21/', converterCor=v=>v){
 let manifest;
 const malhas=new Map();
 function ler(asset){
  if(!malhas.has(asset.id)){
   const pedido=carregar(base+asset.file).then(bytes=>{
    const {pecas}=lerMalhasGlb(bytes),vertices=[];
    for(const {vertices:points,indices} of pecas){
     for(let i=0;i<(indices?.count??points.length);i++){
      const point=points[indices?indices.ler(i,0):i];
      vertices.push(...point.slice(0,3),...point.slice(3).map(v=>converterCor(v/255)));
     }
    }
    if(vertices.length!==asset.triangles*18)throw Error('Contagem de triângulos inválida');
    return vertices;
   }).catch(erro=>{malhas.delete(asset.id);throw erro});
   malhas.set(asset.id,pedido);
  }
  return malhas.get(asset.id);
 }
 return {catalogo:async()=>(await (manifest??=carregar(base+'manifest.json','json').catch(e=>{manifest=null;throw e}))).assets,ler};
}

function recintoMostruario(asset){
 const metros=asset.bounds_blender_xyz;
 const vila=asset.site_size_m?.[0]===22;
 const sala=asset.category==='residencias';
 const porta=asset.door_world_local_gltf;
 const obstaculos=[];
 if(vila){
  // Medidas da villa_talatona no Blender, em X/Z com +Z para a rua.
  const maior=asset.id==='residencia_luxo_talatona_02';
  obstaculos.push([0,-2,maior?10:8.8,maior?7.5:6.8],
   [-10.9,0,.26,22.06],[10.9,0,.26,22.06],[0,-10.9,21.66,.26],
   [-6.4,10.9,8.86,.26],[.1,10.9,1.06,.26],[7.8,10.9,6.06,.26]);
  for(const x of [-2,-.4,.6,4.8])obstaculos.push([x,10.9,.28,.32]);
  for(const x of [-8.4,-5.7])for(const z of [-5.6,-8.5])obstaculos.push([x,z,.15,.15]);
 }else if(asset.category!=='servicos'){
  obstaculos.push([(metros[0][0]+metros[0][1])/2,-(metros[1][0]+metros[1][1])/2,
   metros[0][1]-metros[0][0],metros[1][1]-metros[1][0]]);
 }
 const piso=[],limite=28;
 const cor=[.43,.5,.38];
 const retangulo=(x0,x1,z0,z1)=>{
  for(const [x,z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z0],[x1,z1],[x0,z1]])
   piso.push(x,-.025,z,...cor);
 };
 if(asset.pool){
  const [x,,z]=asset.pool.center_gltf,[w,d]=asset.pool.size_m;
  obstaculos.push([x,z,w,d]);
  retangulo(-limite,x-w/2,-limite,limite);
  retangulo(x+w/2,limite,-limite,limite);
  retangulo(x-w/2,x+w/2,-limite,z-d/2);
  retangulo(x-w/2,x+w/2,z+d/2,limite);
 }else retangulo(-limite,limite,-limite,limite);
 const bloqueia=(x,z,margem=.24)=>obstaculos.some(([a,b,w,d])=>Math.abs(x-a)<w/2+margem&&Math.abs(z-b)<d/2+margem);
 const livre=(x,z)=>Math.abs(x)<limite&&Math.abs(z)<limite&&!bloqueia(x,z);
 return {piso,livre,bloqueia,entrada:asset.gate_world_local_gltf??porta,
  pertoDaPorta:(x,z)=>sala&&porta&&Math.hypot(x-porta[0],z-porta[2])<1.6};
}

// Lotes livres verificados contra o terreno, vias e edifícios do setor -3_6.
const implantacoesTalatona=[
 {id:'residencia_luxo_talatona_01',nome:'Moradia Talatona 1',x:-4364,z:12554,angulo:165*Math.PI/180},
 {id:'residencia_luxo_talatona_02',nome:'Moradia Talatona 2',x:-4331,z:12566,angulo:165*Math.PI/180}
];
function pontoTalatona(lote,u,v){
 const c=Math.cos(lote.angulo),s=Math.sin(lote.angulo);
 return [lote.x+u*c+v*s,lote.z-u*s+v*c];
}
function criarMoradiasTalatona(gl,pos,col,carregar){
 const fonte=criarMostruarioUrbano(carregar),ativas=[];
 async function carregarMoradia(lote){
  const asset=(await fonte.catalogo()).find(a=>a.id===lote.id);
  if(!asset||asset.site_size_m?.join(',')!=='22,22'||!asset.door_world_local_gltf)
   throw Error('Implantação de Talatona indisponível.');
  const dados=new Float32Array(await fonte.ler(asset));
  if(gl.isContextLost())return;
  for(let i=0;i<dados.length;i+=6){
   [dados[i],dados[i+2]]=pontoTalatona(lote,dados[i],dados[i+2]);
   // As restantes fachadas do motor usam o mesmo desnível sobre o terreno.
   dados[i+1]+=.32;
  }
  const buffer=gl.createBuffer();
  if(!buffer)throw Error('Falha ao criar a malha da moradia.');
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,dados,gl.STATIC_DRAW);
  const [u,,v]=asset.door_world_local_gltf;
  ativas.push({...lote,visita:true,porta:pontoTalatona(lote,u,v),
   bloqueia:recintoMostruario(asset).bloqueia,buffer,n:dados.length/6});
 }
 const pendentes=new Map();
 function aproximar(x,z){
  for(const lote of implantacoesTalatona){
   const d=Math.hypot(x-lote.x,z-lote.z);
   if(d>500){if(pendentes.get(lote.id)==='falhou')pendentes.delete(lote.id);continue}
   if(pendentes.has(lote.id))continue;
   pendentes.set(lote.id,'pedido');
   void carregarMoradia(lote).catch(e=>{pendentes.set(lote.id,'falhou');console.warn(e)});
  }
 }
 function colisao(x,z,margem){
  return ativas.some(lote=>{
   const dx=x-lote.x,dz=z-lote.z;
   if(Math.hypot(dx,dz)>16+margem)return false;
   const c=Math.cos(lote.angulo),s=Math.sin(lote.angulo);
   return lote.bloqueia(dx*c-dz*s,dx*s+dz*c,Math.max(.22,margem));
  });
 }
 function desenhar(x,z){
  for(const lote of ativas){
   if(Math.hypot(x-lote.x,z-lote.z)>380)continue;
   gl.bindBuffer(gl.ARRAY_BUFFER,lote.buffer);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
   gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
   gl.drawArrays(gl.TRIANGLES,0,lote.n);
  }
 }
 return {ativas,aproximar,colisao,desenhar};
}

function estruturasDoMapa(estabelecimentos,bases){
 const modelos=new Map();
 function adicionar(id,nome,x,z,asset){
  if(asset&&nome&&!/fechado|closed/i.test(nome)&&Number.isFinite(x)&&Number.isFinite(z))
   modelos.set(id,{id,nome,x,z,asset});
 }
 for(const [id,tipo,nome,x,z] of estabelecimentos){
  let asset;
  if(/\b(estacionamento|parking)\b/i.test(nome))asset='parque_estacionamento_01';
  else if(tipo==='mercado'&&/supermerc|kero|kibabo|angomart|fresmart|shoprite|\bspar\b|intermarket/i.test(nome))
   asset='supermercado_01';
  else if(tipo==='restaurante'&&/burger|búrguer|hamburg/i.test(nome))asset='burger_01';
  else if((tipo==='restaurante'||tipo==='bar')&&/caf[eé]|pastelaria|coffee/i.test(nome))asset='cafe_01';
  adicionar(id,nome,x,z,asset);
 }
 for(const {osm,tipo,nome,x,z} of bases){
  if(tipo==='policia')adicionar(osm,nome,x,z,'posto_policia_01');
  else if(/\b(estacionamento|parking)\b/i.test(nome))adicionar(osm,nome,x,z,'parque_estacionamento_01');
 }
 return [...modelos.values()];
}

function pontoNaRua(rua,x,z){
 const [a,b,c,d]=rua,u=c-a,v=d-b;
 const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/Math.max(.0001,u*u+v*v)));
 return [a+t*u,b+t*v];
}

function implantarEstrutura(local,asset,ruas,livre,ocupados){
 if(!ruas.length)return null;
 const [[ux,vx],[uz,vz]]=asset.bounds_blender_xyz;
 for(const raio of [0,7,14,22,32])for(let i=0;i<(raio?12:1);i++){
  const rumo=i*Math.PI/6,x=local.x+raio*Math.cos(rumo),z=local.z+raio*Math.sin(rumo);
  let frente=null,dist=Infinity;
  for(const rua of ruas){
   const ponto=pontoNaRua(rua,x,z),d=Math.hypot(ponto[0]-x,ponto[1]-z);
   if(d<dist){dist=d;frente=ponto}
  }
  if(dist<2||dist>55)continue;
  const angulo=Math.atan2(frente[0]-x,frente[1]-z),c=Math.cos(angulo),s=Math.sin(angulo);
  for(const escala of [1,.8]){
   const w=Math.max(-ux,vx)*escala+.45,d=Math.max(-uz,vz)*escala+.45;
   const alcance=Math.hypot(w,d);
   if(dist>23+alcance||ocupados.some(p=>Math.hypot(x-p.x,z-p.z)<alcance+p.alcance))continue;
   const raioRua=alcance+5;
   const nasImediacoes=ruas.filter(([a,b,c,d])=>
    Math.min(a,c)<=x+raioRua&&Math.max(a,c)>=x-raioRua&&Math.min(b,d)<=z+raioRua&&Math.max(b,d)>=z-raioRua);
   const ponto=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
   const bloqueia=(px,pz,margem=0)=>Math.abs((px-x)*c-(pz-z)*s)<w+margem&&Math.abs((px-x)*s+(pz-z)*c)<d+margem;
   let seguro=true;
   const nx=Math.ceil(w),nz=Math.ceil(d);
   for(let a=-nx;seguro&&a<=nx;a++)for(let b=-nz;seguro&&b<=nz;b++){
    const [px,pz]=ponto(a*w/nx,b*d/nz);
    seguro=livre(px,pz)&&!nasImediacoes.some(rua=>{
     const [u,v]=pontoNaRua(rua,px,pz);
     return Math.hypot(u-px,v-pz)<(rua[4]===2?4.7:3.2);
    });
   }
   if(seguro)return {...local,x,z,alcance,escala,ponto,bloqueia};
  }
 }
 return null;
}

function criarEstruturasDoMapa(gl,pos,col,carregar,locais,gps,livre,podeImplantar){
 const fonte=criarMostruarioUrbano(carregar),catalogo=new Map(),malhas=new Map();
 const ativos=new Map(),grade=new Map(),semLote=new Set();
 let proximaConsulta=0;
 for(const local of locais){
  const k=Math.floor(local.x/160)+':'+Math.floor(local.z/160);
  if(!grade.has(k))grade.set(k,[]);
  grade.get(k).push(local);
 }
 void fonte.catalogo().then(assets=>{
  for(const a of assets)catalogo.set(a.id,a);
 }).catch(erro=>console.warn('Catálogo de estruturas indisponível.',erro));
 function aproximar(x,z){
  const agora=performance.now();
  if(agora<proximaConsulta||!catalogo.size||gl.isContextLost())return;
  proximaConsulta=agora+400;
  for(const [id,p] of ativos)if(Math.hypot(x-p.x,z-p.z)>320){
   gl.deleteBuffer(p.buffer);ativos.delete(id);
  }
  const ix=Math.floor(x/160),iz=Math.floor(z/160);
  const perto=[];
  for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++)
   for(const p of grade.get(i+':'+j)??[])
    if(Math.hypot(p.x-x,p.z-z)<230&&!ativos.has(p.id)&&!semLote.has(p.id)&&podeImplantar(p.x,p.z))perto.push(p);
  const ocupados=[...ativos.values()];
  let tentativas=0;
  for(const local of perto){
   const asset=catalogo.get(local.asset);
   if(!asset)continue;
   if(!malhas.has(asset.id)){
    malhas.set(asset.id,null);
    void fonte.ler(asset).then(vertices=>malhas.set(asset.id,vertices)).catch(erro=>{
     malhas.set(asset.id,[]);console.warn('Estrutura indisponível.',erro);
    });
   }
   const malha=malhas.get(asset.id);
   if(!malha?.length)continue;
   if(tentativas++===3)break;
   const lote=implantarEstrutura(local,asset,gps.ruasProximas(local.x,local.z,72),livre,ocupados);
   if(!lote){semLote.add(local.id);continue}
   if(lote.bloqueia(x,z,2))continue;
   const dados=new Float32Array(malha);
   for(let i=0;i<dados.length;i+=6){
    [dados[i],dados[i+2]]=lote.ponto(dados[i]*lote.escala,dados[i+2]*lote.escala);
    dados[i+1]=dados[i+1]*lote.escala+.32;
   }
   const buffer=gl.createBuffer();
   if(!buffer)continue;
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,dados,gl.STATIC_DRAW);
   lote.buffer=buffer;lote.n=dados.length/6;
   ocupados.push(lote);ativos.set(local.id,lote);
  }
 }
 function colisao(x,z,margem){
  for(const lote of ativos.values())if(lote.bloqueia(x,z,margem))return true;
  return false;
 }
 function desenhar(x,z){
  for(const lote of ativos.values()){
   if(Math.hypot(x-lote.x,z-lote.z)>270)continue;
   gl.bindBuffer(gl.ARRAY_BUFFER,lote.buffer);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
   gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
   gl.drawArrays(gl.TRIANGLES,0,lote.n);
  }
 }
 return {aproximar,colisao,desenhar};
}
