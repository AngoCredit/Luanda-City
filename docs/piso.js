function criarPiso(){
 const cell=64;
 // Index only horizontal building roofs and ground triangles for the driving surface.
 function indexar(tris){
  const grid=new Map();
  for(const t of tris){
   const xs=[t[0],t[2],t[4]],zs=[t[1],t[3],t[5]];
   for(let i=Math.floor(Math.min(...xs)/cell);i<=Math.floor(Math.max(...xs)/cell);i++)
    for(let j=Math.floor(Math.min(...zs)/cell);j<=Math.floor(Math.max(...zs)/cell);j++){
     const k=i+'_'+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t)
    }
  }return grid
 }
 function dentro(t,x,z){
  const side=(a,b,c,d)=>(c-a)*(z-b)-(d-b)*(x-a);
  const a=side(t[0],t[1],t[2],t[3]),b=side(t[2],t[3],t[4],t[5]),c=side(t[4],t[5],t[0],t[1]);
  return (a>=0&&b>=0&&c>=0)||(a<=0&&b<=0&&c<=0)
 }
 function ler(view,off,count,stride,roof,tris){
  for(let i=0;i<count;i+=3){
   const b=off+i*stride,y=view.getFloat32(b+4,true);
   if(roof&&(y<1||view.getFloat32(b+stride+4,true)!==y||view.getFloat32(b+2*stride+4,true)!==y))continue;
   const t=[];for(let j=0;j<3;j++){t.push(view.getFloat32(b+j*stride,true),view.getFloat32(b+j*stride+8,true))}
   t.push(y);
   if(Math.abs((t[2]-t[0])*(t[5]-t[1])-(t[4]-t[0])*(t[3]-t[1]))>.001)tris.push(t)
  }
 }
 const porSetor=new Map();let central=new Map();
 const perto=(grid,x,z)=>(grid?.get(Math.floor(x/cell)+'_'+Math.floor(z/cell))||[]).some(t=>dentro(t,x,z));
 function edificio(x,z){
  if(perto(central,x,z))return true;
  const ix=Math.floor(x/2000),iz=Math.floor(z/2000);
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++)if(perto(porSetor.get(i+'_'+j)?.casas,x,z))return true;
  return false
 }
 function telhado(x,z){
  const ix=Math.floor(x/2000),iz=Math.floor(z/2000),chave=Math.floor(x/cell)+'_'+Math.floor(z/cell);
  let altura=0;
  function medir(grid){
   for(const t of grid?.get(chave)??[])if(t[6]>altura&&dentro(t,x,z))altura=t[6];
  }
  medir(central);
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++)medir(porSetor.get(i+'_'+j)?.casas);
  return altura
 }
 return {
  edificio,telhado,
  centro(file,start,model){
   const tris=[],view=new DataView(file);
   const node=model.nodes.find(n=>n.name==='Edificios');if(!node)return;
   for(const p of model.meshes[node.mesh].primitives){const a=model.accessors[p.attributes.POSITION],v=model.bufferViews[a.bufferView];ler(view,start+(v.byteOffset||0)+(a.byteOffset||0),a.count,v.byteStride||12,true,tris)}
   central=indexar(tris)
  },
  setor(key,view,parts){
   const terra=[],casas=[];
   for(const p of parts){
    const c=view.getUint32(p.offset-8,false)>>>8;
    if(c===0xc5b790)ler(view,p.offset,p.count,12,false,terra);
    else if([0xc79c84,0xc8b89c,0xb8afa3].includes(c))ler(view,p.offset,p.count,12,true,casas);
   }
   porSetor.set(key,{terra:indexar(terra),casas:indexar(casas)})
  },
  apagar:key=>porSetor.delete(key),
  mar(x,z){
   const tile=porSetor.get(Math.floor(x/2000)+'_'+Math.floor(z/2000));
   return !!tile&&!perto(tile.terra,x,z)&&!perto(tile.casas,x,z)&&!perto(central,x,z)
  },
  livre(x,z){
   const ix=Math.floor(x/2000),iz=Math.floor(z/2000),local=porSetor.get(ix+'_'+iz);
   return !!local&&perto(local.terra,x,z)&&!edificio(x,z)
  }
 }
}
