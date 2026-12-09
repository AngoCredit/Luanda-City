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
