function criarMostruarioUrbano(carregar, base='../assets/urban-v21/'){
 const manifest=carregar(base+'manifest.json','json');
 const malhas=new Map();
 function ler(asset){
  if(!malhas.has(asset.id)){
   const pedido=carregar(base+asset.file).then(bytes=>{
    const {pecas}=lerMalhasGlb(bytes),vertices=[];
    const srgb=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
    for(const {vertices:points,indices} of pecas){
     for(let i=0;i<(indices?.count??points.length);i++){
      const point=points[indices?indices.ler(i,0):i];
      vertices.push(...point.slice(0,3),...point.slice(3).map(v=>srgb(v/255)));
     }
    }
    if(vertices.length!==asset.triangles*18)throw Error('Contagem de triângulos inválida');
    return vertices;
   }).catch(erro=>{malhas.delete(asset.id);throw erro});
   malhas.set(asset.id,pedido);
  }
  return malhas.get(asset.id);
 }
 return {catalogo:async()=>(await manifest).assets,ler};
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
 const livre=(x,z)=>Math.abs(x)<limite&&Math.abs(z)<limite&&
  !obstaculos.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.24&&Math.abs(z-b)<d/2+.24);
 return {piso,livre,entrada:asset.gate_world_local_gltf??porta,
  pertoDaPorta:(x,z)=>sala&&porta&&Math.hypot(x-porta[0],z-porta[2])<1.6};
}
