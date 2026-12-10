function lerMalhasGlb(bytes){
 const dados=new DataView(bytes);
 if(dados.byteLength<28||dados.getUint32(0,true)!==0x46546c67||dados.getUint32(4,true)!==2||
    dados.getUint32(8,true)!==dados.byteLength)throw Error('GLB inválido.');
 const limite=dados.getUint32(12,true),inicio=28+limite;
 if(inicio>dados.byteLength||dados.getUint32(16,true)!==0x4e4f534a||dados.getUint32(24+limite,true)!==0x004e4942)throw Error('GLB sem malhas incorporadas.');
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,limite)));
 const identidade=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],pecas=[];
 const componentes={5121:['getUint8',1,255],5123:['getUint16',2,65535],5125:['getUint32',4,4294967295],5126:['getFloat32',4,1]};
 function acesso(i,n){
  const a=g.accessors[i],b=g.bufferViews[a.bufferView],tipo=componentes[a.componentType];
  if(!b||b.buffer||!tipo||a.sparse)throw Error('Exporta o GLB com dados incorporados e sem compressão.');
  const [leitura,tamanho,maximo]=tipo,p=inicio+(b.byteOffset??0)+(a.byteOffset??0),stride=b.byteStride??n*tamanho;
  return {count:a.count,ler:(i,k)=>dados[leitura](p+i*stride+k*tamanho,true)/(a.normalized?maximo:1)};
 }
 function transformacao(n){
  if(n.matrix)return n.matrix;
  const [x,y,z,w]=n.rotation??[0,0,0,1],[sx,sy,sz]=n.scale??[1,1,1],[tx,ty,tz]=n.translation??[0,0,0];
  return [(1-2*(y*y+z*z))*sx,2*(x*y+z*w)*sx,2*(x*z-y*w)*sx,0,
   2*(x*y-z*w)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+x*w)*sy,0,
   2*(x*z+y*w)*sz,2*(y*z-x*w)*sz,(1-2*(x*x+y*y))*sz,0,tx,ty,tz,1];
 }
 function produto(a,b){
  return b.map((_,i)=>{const j=i&3,k=i-j;return a[j]*b[k]+a[j+4]*b[k+1]+a[j+8]*b[k+2]+a[j+12]*b[k+3]});
 }
 const minimo=[Infinity,Infinity,Infinity],maximo=[-Infinity,-Infinity,-Infinity];
 let total=0,totalIndices=0;
 function lerNo(i,pai,profundidade){
  if(profundidade>32)throw Error('Hierarquia do GLB demasiado profunda.');
  const no=g.nodes[i],m=produto(pai,transformacao(no));
  if(no.mesh!==undefined){
   const malha=g.meshes[no.mesh];
   const rotulo=(no.name??'')+' '+(malha.name??'');
   for(const p of malha.primitives){
    if((p.mode??4)!==4)continue;
    const pos=acesso(p.attributes.POSITION,3),indices=p.indices===undefined?null:acesso(p.indices,1);
    total+=pos.count;totalIndices+=indices?.count??pos.count;
    if(total>65535||totalIndices>220000)throw Error('O carro tem demasiada geometria para a versão web.');
    const material=g.materials?.[p.material],pbr=material?.pbrMetallicRoughness;
    const cor=pbr?.baseColorFactor??[.68,.7,.7,1],vertices=[];
    const rugosidade=Math.max(0,Math.min(1,pbr?.roughnessFactor??1));
    const brilho=Math.round((1-rugosidade)*220);
    const colores=p.attributes.COLOR_0===undefined?null:acesso(p.attributes.COLOR_0,g.accessors[p.attributes.COLOR_0].type==='VEC4'?4:3);
    for(let i=0;i<pos.count;i++){
     const x=pos.ler(i,0),y=pos.ler(i,1),z=pos.ler(i,2);
     const v=[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
     if(!v.every(Number.isFinite))throw Error('Coordenadas inválidas no GLB.');
     for(let j=0;j<3;j++){minimo[j]=Math.min(v[j],minimo[j]);maximo[j]=Math.max(v[j],maximo[j])}
     vertices.push([...v,...cor.slice(0,3).map((c,k)=>Math.round(255*Math.max(0,Math.min(1,c*(colores?colores.ler(i,k):1)))))]);
    }
    pecas.push({vertices,indices,brilho,pareceRoda:/wheel|pneu|tyre|tire|roda/i.test(rotulo+' '+(material?.name??''))});
   }
  }
  for(const filho of no.children??[])lerNo(filho,m,profundidade+1);
 }
 for(const i of g.scenes[g.scene??0].nodes)lerNo(i,identidade,0);
 if(total<3||totalIndices<3)throw Error('O GLB não contém triângulos.');
 return {pecas,minimo,maximo,total,totalIndices,identidade};
}

function empacotarCarroGlb(bytes){
 const {pecas,minimo,maximo,total,totalIndices,identidade}=lerMalhasGlb(bytes);
 const escala=Math.min(2.16/(maximo[0]-minimo[0]),2.8/(maximo[1]-minimo[1]),4.48/(maximo[2]-minimo[2]));
 if(!Number.isFinite(escala)||escala<=0)throw Error('Dimensões inválidas.');
 const x0=(maximo[0]+minimo[0])/2,z0=(maximo[2]+minimo[2])/2;
 const juntas=new Map();
 for(const p of pecas){
  if(!p.pareceRoda||!p.vertices.length)continue;
  const soma=p.vertices.reduce((a,v)=>[a[0]+v[0]-x0,a[1]+v[2]-z0],[0,0]);
  const lado=(soma[0]>0?1:0)+(soma[1]>0?2:0);
  if(!juntas.has(lado))juntas.set(lado,juntas.size+1);
  p.junta=juntas.get(lado);
 }
 const ossos=juntas.size+1,mats=16+total*20,triangulos=mats+ossos*128;
 const saida=new ArrayBuffer(triangulos+totalIndices*2),o=new DataView(saida);
 for(const [i,n] of [total,totalIndices,ossos,2].entries())o.setUint32(i*4,n,true);
 let k=0,t=0;
 for(const p of pecas){
  const base=k;
  for(const [x,y,z,r,g,b] of p.vertices){
   const d=16+k++*20;
   o.setFloat32(d,(x-x0)*escala,true);o.setFloat32(d+4,(y-minimo[1])*escala,true);o.setFloat32(d+8,(z-z0)*escala,true);
   const bone=p.junta??0;
   [r,g,b,255,bone,bone,255,p.pareceRoda?0:p.brilho].forEach((v,i)=>o.setUint8(d+12+i,v));
  }
  const n=p.indices?.count??p.vertices.length;
  for(let i=0;i<n;i++){
   const j=p.indices?p.indices.ler(i,0):i;
   if(j>=p.vertices.length)throw Error('Índices fora da malha.');
   o.setUint16(triangulos+t++*2,base+j,true);
  }
 }
 for(let i=0;i<ossos*2;i++)for(let j=0;j<16;j++)o.setFloat32(mats+i*64+j*4,identidade[j],true);
 return saida;
}
