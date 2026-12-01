function criarAtivos3D(gl,programa,pos,col,rota){
 gl.getExtension('OES_element_index_uint');
 const ponto=(indice,dx=0,dz=0)=>{const p=rota?.[indice]||rota?.[rota.length-1]||[0,0];return [p[0]+dx,p[1]+dz]};
 const ativos=[
  ['tree_low_poly_lowpoly.glb','arvore',6.2,...ponto(7,7,8),1.0,0],
  ['bridge_road_lowpoly_2.glb','ponte',12,...ponto(15,0,-8),.72,0],
  ['slum_area_village_lowpoly.glb','bairro',24,...ponto(19,14,10),.55,0],
  ['free_pack_-_boxes.glb','caixas',3,...ponto(2,3,3),.8,0],
  ['land_rover_defender_milicija.glb','policia',4.8,...ponto(24,-5,5),.9,0],
  ['2013_ford_shelby_gt500_-_patrol.glb','patrulha',4.6,...ponto(24,-10,8),.9,0],
  ['2005_toyota_hiace.glb','hiace',4.5,...ponto(31,7,-6),.9,0],
  ['2006_chevrolet_impala.glb','impala',4.7,...ponto(42,-6,6),.9,0],
  ['md_500.glb','helicoptero',5.5,...ponto(29),.8,12],
  ['dc-9-15_template.glb','aviao',18,...ponto(34),.6,20],
  ['Weyni.glb','jogador',1.9,0,0,1.0,0],
 ];
 const carregados=[];
 let personagem=null;
 const atributoCor=gl.getAttribLocation(programa,'col'),buffer=gl.createBuffer();
 const jsonChunk=(bytes)=>{const view=new DataView(bytes),n=view.getUint32(12,true),binHeader=20+n,binLength=view.getUint32(binHeader,true);return [JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n))),new Uint8Array(bytes,binHeader+8,binLength)]};
 const tipoTamanho={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 function matrizNode(n){
  if(n.matrix)return n.matrix;
  const s=n.scale||[1,1,1],t=n.translation||[0,0,0],q=n.rotation||[0,0,0,1],x=q[0],y=q[1],z=q[2],w=q[3];
  return [
   (1-2*(y*y+z*z))*s[0],2*(x*y+z*w)*s[0],2*(x*z-y*w)*s[0],0,
   2*(x*y-z*w)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*w)*s[1],0,
   2*(x*z+y*w)*s[2],2*(y*z-x*w)*s[2],(1-2*(x*x+y*y))*s[2],0,t[0],t[1],t[2],1
  ];
 }
 function mul(a,b){const r=new Array(16).fill(0);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[c*4+row]+=a[k*4+row]*b[c*4+k];return r}
 function point(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]}
 function accessor(g,b,i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],count=a.count,size=tipoTamanho[a.type],bytesPorComponente={5121:1,5123:2,5125:4,5126:4}[a.componentType];if(!bytesPorComponente)return [];
  const stride=v.byteStride||size*bytesPorComponente,off=(v.byteOffset||0)+(a.byteOffset||0),view=new DataView(b.buffer,b.byteOffset),out=[];
  const ler=(at)=>a.componentType===5121?view.getUint8(at):a.componentType===5123?view.getUint16(at,true):a.componentType===5125?view.getUint32(at,true):view.getFloat32(at,true);
  for(let n=0;n<count;n++){const q=[];for(let j=0;j<size;j++)q.push(ler(off+n*stride+j*bytesPorComponente));out.push(q)}return out
 }
 function importar(g,b){
  const v=[],indices=[],bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],scene=g.scenes?.[g.scene||0],nodes=g.nodes||[],meshes=g.meshes||[];
  const visit=(idx,parent)=>{const n=nodes[idx],m=mul(parent,matrizNode(n));if(n.mesh!==undefined){const mesh=meshes[n.mesh];for(const p of mesh.primitives||[]){const pa=p.attributes?.POSITION;if(pa===undefined)continue;const positions=accessor(g,b,pa),base=v.length/6,cor=g.materials?.[p.material]?.pbrMetallicRoughness?.baseColorFactor||[.55,.59,.62,1];for(const q of positions){const r=point(m,q);bounds[0]=Math.min(bounds[0],r[0]);bounds[1]=Math.min(bounds[1],r[1]);bounds[2]=Math.min(bounds[2],r[2]);bounds[3]=Math.max(bounds[3],r[0]);bounds[4]=Math.max(bounds[4],r[1]);bounds[5]=Math.max(bounds[5],r[2]);v.push(...r,cor[0],cor[1],cor[2])}const ids=p.indices===undefined?positions.map((_,i)=>i):accessor(g,b,p.indices).flat();for(const id of ids)indices.push(id+base)} }for(const c of n.children||[])visit(c,m)};for(const i of scene?.nodes||[])visit(i,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  const w=bounds[3]-bounds[0],h=bounds[4]-bounds[1],d=bounds[5]-bounds[2],max=Math.max(w,h,d)||1,center=[(bounds[0]+bounds[3])/2,bounds[1],(bounds[2]+bounds[5])/2];for(let i=0;i<v.length;i+=6){v[i]=(v[i]-center[0])/max;v[i+1]=(v[i+1]-center[1])/max;v[i+2]=(v[i+2]-center[2])/max}
  return {vertices:new Float32Array(v),indices:new Uint32Array(indices),extent:[w/max,h/max,d/max]}
 }
 async function carregar(a){try{const r=await fetch('modelos/ativos/'+a[0]);if(!r.ok)throw Error(r.status);const bytes=await r.arrayBuffer(),[g,b]=jsonChunk(bytes);a.push(importar(g,b));}catch(e){console.warn('Ativo 3D indisponível',a[0],e.message)}}
 const pronto=Promise.all(ativos.map(carregar));
 function desenharDados(data,x,z,yaw,y0,escala){const k=escala, c=Math.cos(yaw),s=Math.sin(yaw),vs=data.vertices,ids=data.indices,rot=[];for(let i=0;i<vs.length;i+=6){const lx=vs[i]*k,ly=vs[i+1]*k,lz=vs[i+2]*k;rot.push(x+lx*c+lz*s,ly+y0,z-lx*s+lz*c,vs[i+3],vs[i+4],vs[i+5])}const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rot),gl.STREAM_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STREAM_DRAW);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawElements(gl.TRIANGLES,ids.length,gl.UNSIGNED_INT,0);gl.deleteBuffer(vb);gl.deleteBuffer(ib)}
 function desenhar(x,z,yaw){if(!carregados.length)return;for(const a of carregados){const d=Math.hypot(a[3]-x,a[4]-z);if(d>145)continue;desenharDados(a[7],a[3],a[4],yaw,(a[6]||0)+.32,a[5]*a[2])}}
  pronto.then(()=>{for(const a of ativos)if(a[7]){if(a[1]==='jogador')personagem=a;else carregados.push(a)}});return {desenhar,desenharJogador:(p)=>{if(!personagem?.[7])return false;desenharDados(personagem[7],p.x,p.z,p.angle||0,p.y??.32,1.9);return true},pronto}
}
