/* Use the exported four Blender shape keys on a local patch of the ocean.
   The rest of the geographic ocean and its coastline shader remain unchanged. */
function prepararMarV4(bytes){
 const d=new DataView(bytes);
 if(d.byteLength<28||d.byteLength>1500000||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==d.byteLength)throw Error('GLB mar invalido');
 const n=d.getUint32(12,true),inicio=28+n;
 if(inicio>d.byteLength||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(24+n,true)!==0x004e4942||inicio+d.getUint32(20+n,true)!==d.byteLength)throw Error('Chunks mar');
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
 if(g.meshes.length!==1||g.nodes.length!==1||g.animations.length!==1||g.meshes[0].primitives.length!==1)throw Error('Estrutura mar');
 const p=g.meshes[0].primitives[0];
 function ler(i,type,count,componentType){
  const a=g.accessors[i],b=g.bufferViews[a.bufferView],k=type==='VEC3'?3:1,sz=componentType===5126?4:2;
  const off=inicio+(b.byteOffset??0)+(a.byteOffset??0),stride=b.byteStride??k*sz;
  if(a.type!==type||a.count!==count||a.componentType!==componentType||a.sparse||a.normalized||b.buffer!==0||stride<k*sz||off+(count-1)*stride+k*sz>d.byteLength)throw Error('Accessor mar');
  const data=new Float32Array(count*k);
  for(let j=0;j<count;j++)for(let v=0;v<k;v++)data[j*k+v]=sz===4?d.getFloat32(off+j*stride+v*sz,true):d.getUint16(off+j*stride+v*sz,true);
  if(!data.every(Number.isFinite))throw Error('Dados mar');
  return data;
 }
 if(p.targets.length!==4||(p.mode??4)!==4)throw Error('Forma mar');
 const coords=ler(p.attributes.POSITION,'VEC3',2401,5126),idx=ler(p.indices,'SCALAR',13824,5123);
 if(idx.some(i=>i>=2401))throw Error('Indices mar');
 const delta=p.targets.map(t=>ler(t.POSITION,'VEC3',2401,5126));
 const anim=g.animations[0],ch=anim.channels[0],s=anim.samplers[ch.sampler];
 if(anim.channels.length!==1||ch.target.path!=='weights'||ch.target.node!==0||s.interpolation!=='LINEAR')throw Error('Animacao mar');
 const times=ler(s.input,'SCALAR',65,5126),weights=ler(s.output,'SCALAR',260,5126);
 if(!times.every((t,i)=>!i||t>times[i-1])||weights.some(w=>w<-.001||w>1.001))throw Error('Tempo mar');
 const base=new Float32Array(idx.length*3),shapes=delta.map(()=>new Float32Array(idx.length));
 for(let k=0;k<idx.length;k++){
  const i=idx[k]*3,x=coords[i],y=coords[i+1],z=coords[i+2];
  if(Math.abs(x)>12.01||Math.abs(z)>12.01||Math.abs(y)>.001)throw Error('Limites mar');
  base.set([x*3,0,z*3],k*3);
  const edge=Math.max(0,Math.min(1,(12-Math.max(Math.abs(x),Math.abs(z)))/2));
  for(let j=0;j<4;j++){
   const a=delta[j];if(Math.abs(a[i])>.001||Math.abs(a[i+2])>.001||Math.abs(a[i+1])>.13)throw Error('Delta mar');
   shapes[j][k]=a[i+1]*edge;
  }
 }
 return {base,shapes,times,weights};
}
function criarMarV4(gl,pos){
 const buffer=gl.createBuffer();let model=null,last=null,used=0;
 const ready=(async()=>{try{
  const r=await fetch('assets/ambiente-v2/mar_ondas.glb?revisao=4',{signal:AbortSignal.timeout(10000)});
  if(r.ok)model=prepararMarV4(await r.arrayBuffer());
 }catch{}})();
 function desenhar(x,z,t,ondas,near,mobile){
  if(!model||!near||!ondas||mobile||x< -29950||z< -29950||x>49950||z>49950)return false;
  const cx=Math.round(x/12)*12,cz=Math.round(z/12)*12,frame=Math.floor(t/80);
  const sig=cx+','+cz+','+frame;
  if(sig!==last){
   const {base,shapes,times,weights}=model,first=times[0],duration=times[times.length-1]-first;
   const now=first+((frame*.08)%duration+duration)%duration;
   let a=0;while(a<times.length-2&&times[a+1]<now)a++;
   const f=(now-times[a])/(times[a+1]-times[a]),w=Array.from({length:4},(_,j)=>weights[4*a+j]*(1-f)+weights[4*(a+1)+j]*f);
   const out=new Float32Array(72+base.length);let k=0;
   function rect(x0,z0,x1,z1){for(const [u,v] of [[x0,z0],[x1,z0],[x1,z1],[x0,z0],[x1,z1],[x0,z1]]){out[k++]=u;out[k++]=-.4;out[k++]=v;}}
   const left=cx-36,right=cx+36,top=cz-36,bottom=cz+36;
   rect(-30000,-30000,left,50000);rect(right,-30000,50000,50000);rect(left,-30000,right,top);rect(left,bottom,right,50000);
   for(let i=0;i<base.length;i+=3){const j=i/3;out[k++]=cx+base[i];out[k++]=-.4+shapes[0][j]*w[0]+shapes[1][j]*w[1]+shapes[2][j]*w[2]+shapes[3][j]*w[3];out[k++]=cz+base[i+2];}
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,out,gl.DYNAMIC_DRAW);used=k/3;last=sig;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,used);
  return true;
 }
 return {desenhar,ready};
}
