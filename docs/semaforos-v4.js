/* Replace only existing signals with verified pole/body/lamp matches. */
function extrairSemaforosV4(view,parts){
 const map=new Map(parts.map(p=>[p.corOriginal,p]));
 const specs=[[0x485759,39],[0x2e393a,30],[0x53886b,48],[0xb9984b,48],[0xe45f49,48]],groups=[];
 for(const [color,n] of specs){
  const p=map.get(color);if(!p||p.count%n)return [];
  const arr=[];
  for(let i=0;i<p.count;i+=n){
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
   for(let j=0;j<n;j++)for(let k=0;k<3;k++){
    const v=view.getFloat32(p.offset+(i+j)*12+k*4,true);
    if(!Number.isFinite(v))return [];
    min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);
   }
   arr.push({center:min.map((v,k)=>(v+max[k])/2),min,max,p,start:i,n});
  }
  groups.push(arr);
 }
 const used=groups.map(()=>new Set()),out=[];
 const nearest=(g,x,z,limit)=>{
  let best=null,dist=limit;
  for(const a of g){const d=Math.hypot(a.center[0]-x,a.center[2]-z);if(d<dist){best=a;dist=d;}}
  return best;
 };
 for(const g of groups[2]){
  const [x,y,z]=g.center;
  const refs=[nearest(groups[0],x,z,.75),nearest(groups[1],x,z,.75),g,nearest(groups[3],x,z,.03),nearest(groups[4],x,z,.03)];
  if(refs.some((v,i)=>!v||used[i].has(v)))continue;
  const [pole,body,green,amber,red]=refs;
  const dx=x-body.center[0],dz=z-body.center[2],d=Math.hypot(dx,dz);
  if(d<.15||d>.6||Math.abs(amber.center[1]-y-.42)>.08||Math.abs(red.center[1]-y-.84)>.08||body.max[1]<4.8||body.max[1]>5.6)continue;
  refs.forEach((v,i)=>used[i].add(v));
  out.push({x:pole.center[0],z:pole.center[2],c:dz/d,s:dx/d,height:body.max[1],ranges:refs.map(v=>[v.p,v.start,v.n])});
 }
 return out;
}
function criarSemaforosV4(gl,prog,pos,col){
 const buffer=gl.createBuffer(),skip=new Map(),emissivo=gl.getUniformLocation(prog,'emissivo');
 let model=null,selected=[],counts=[0,0,0,0];
 const ready=(async()=>{try{
  const r=await fetch('assets/ambiente-v2/semaforo.bin?revisao=4',{signal:AbortSignal.timeout(10000)});
  if(!r.ok)return;const b=await r.arrayBuffer();if(b.byteLength!==840*24)return;
  const a=new Float32Array(b),groups=[[],[],[],[]];
  for(let i=0;i<a.length;i+=18){
   const red=a[i+3],green=a[i+4],blue=a[i+5];
   const k=red>.75&&green<.2?3:red>.75&&green>.5?2:green>.4&&red<.5&&blue<.2?1:0;
   for(let j=i;j<i+18;j+=6){
    if(!a.subarray(j,j+6).every(Number.isFinite)||Math.abs(a[j])>.3||a[j+1]<0||a[j+1]>4||Math.abs(a[j+2])>.3||a.subarray(j+3,j+6).some(v=>v<0||v>1))return;
    groups[k].push(...a.subarray(j,j+6));
   }
  }
  if(groups.map(g=>g.length/6).join(',')!=='120,240,240,240')return;
  model=groups.map(g=>new Float32Array(g));
 }catch{}})();
 function atualizar(loaded,x,z,h,mobile){
  const close=[];
  if(model&&h<120)for(const [key,tile] of loaded){
   const [a,b]=key.split('_').map(Number);
   if(x<a*2000-100||x>(a+1)*2000+100||z<b*2000-100||z>(b+1)*2000+100)continue;
   for(const p of tile.semaforosV4??[]){const d=Math.hypot(p.x-x,p.z-z);if(d<85)close.push({p,d});}
  }
  close.sort((a,b)=>a.d-b.d);const next=close.slice(0,mobile?6:12).map(v=>v.p);
  if(next.length===selected.length&&next.every((v,i)=>v===selected[i]))return;
  selected=next;skip.clear();
  const out=[];
  counts=model?.map(g=>g.length/6*selected.length)??[0,0,0,0];
  if(model)for(const g of model)for(const p of selected){
   for(let i=0;i<g.length;i+=6){
    const u=g[i]*1.8,v=g[i+2]*1.8;
    out.push(p.x+u*p.c+v*p.s,g[i+1]*p.height/3.93,p.z-u*p.s+v*p.c,g[i+3],g[i+4],g[i+5]);
   }
  }
  for(const p of selected)for(const [part,start,n] of p.ranges){if(!skip.has(part))skip.set(part,[]);skip.get(part).push([start,n]);}
  for(const ranges of skip.values())ranges.sort((a,b)=>a[0]-b[0]);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);
 }
 function parte(p){
  let cursor=0;
  for(const [start,count] of skip.get(p)??[]){if(start>cursor)gl.drawArrays(gl.TRIANGLES,cursor,start-cursor);cursor=start+count;}
  if(cursor<p.count)gl.drawArrays(gl.TRIANGLES,cursor,p.count-cursor);
 }
 function desenhar(lit){
  if(!selected.length)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,counts[0]);
  let offset=counts[0];const colors=[[.32,.48,.15],[.96,.72,.10],[.82,.045,.035]];
  gl.disableVertexAttribArray(col);
  for(let j=0;j<3;j++){
   const k=j===lit?1:.16;
   gl.vertexAttrib3fv(col,colors[j].map(v=>v*k));gl.uniform1f(emissivo,j===lit?1:0);
   gl.drawArrays(gl.TRIANGLES,offset,counts[j+1]);offset+=counts[j+1];
  }
  gl.uniform1f(emissivo,0);gl.enableVertexAttribArray(col);
 }
 return {atualizar,parte,desenhar,ready};
}
