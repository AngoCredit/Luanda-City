/* Blender V4: replace only identifiable existing tree meshes, with distance LOD. */
function extrairArvoresV4(view,parts){
 const by=new Map(parts.map(p=>[p.corOriginal,p]));
 const trunk=by.get(0x805d45),crown=by.get(0x437857);
 if(!trunk||!crown||trunk.count!==crown.count||trunk.count%39)return [];
 const tops=new Map();let total=0;
 function pt(p,i){return [0,1,2].map(j=>view.getFloat32(p.offset+i*12+j*4,true));}
 const key=(x,z)=>Math.floor(x)+','+Math.floor(z);
 for(const color of [0x70965d,0x588665,0x60915c]){
  const p=by.get(color);if(!p)continue;if(p.count%15)return [];
  for(let i=0;i<p.count;i+=15){
   let apex=pt(p,i);
   for(let j=1;j<15;j++){const v=pt(p,i+j);if(v[1]>apex[1])apex=v;}
   if(!apex.every(Number.isFinite)||apex[1]<2||apex[1]>15)return [];
   const k=key(apex[0],apex[2]);if(!tops.has(k))tops.set(k,[]);
   tops.get(k).push({apex,p,start:i});total++;
  }
 }
 if(total!==trunk.count/39)return [];
 const result=[],used=new Set();
 for(let i=0;i<trunk.count;i+=39){
  let xmin=Infinity,xmax=-Infinity,zmin=Infinity,zmax=-Infinity;
  for(let j=0;j<39;j++){
   const [x,y,z]=pt(trunk,i+j);if(![x,y,z].every(Number.isFinite))return [];
   xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);zmin=Math.min(zmin,z);zmax=Math.max(zmax,z);
  }
  const x=(xmin+xmax)/2,z=(zmin+zmax)/2;
  if(xmax-xmin>1.3||zmax-zmin>1.3)return [];
  let top=null,best=.15;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const p of tops.get(key(x+a,z+b))??[]){
   const d=Math.hypot(x-p.apex[0],z-p.apex[2]);
   if(!used.has(p)&&d<best){best=d;top=p;}
  }
  if(!top)return [];
  used.add(top);let radius=0;
  for(let j=0;j<39;j++){
   const [u,y,v]=pt(crown,i+j);if(![u,y,v].every(Number.isFinite))return [];
   radius=Math.max(radius,Math.hypot(u-x,v-z));
  }
  if(radius<.5||radius>6)return [];
  const [u,height,v]=top.apex;
  result.push({x:u,z:v,height,radius,ranges:[[trunk,i,39],[crown,i,39],[top.p,top.start,15]]});
 }
 return result;
}
function criarVegetacaoV4(gl,pos,col){
 const buffer=gl.createBuffer(),models=new Map(),skip=new Map();
 let lastChosen=[],vertices=0;
 const ids=['arvore_acacia','arvore_mangueira','arvore_palmeira','arvore_baobab'];
 const ready=Promise.all(ids.map(async(id,i)=>{
  try{
   const r=await fetch('assets/ambiente-v2/'+id+'.bin?revisao=4',{signal:AbortSignal.timeout(10000)});
   if(!r.ok)return;const b=await r.arrayBuffer();
   if(b.byteLength!==[7170,7170,6468,7170][i]*24)return;
   const data=new Float32Array(b);let min=Infinity,max=-Infinity,radius=0;
   for(let k=0;k<data.length;k+=6){
    if(!data.subarray(k,k+6).every(Number.isFinite)||data.subarray(k+3,k+6).some(v=>v<0||v>1))return;
    min=Math.min(min,data[k+1]);max=Math.max(max,data[k+1]);radius=Math.max(radius,Math.hypot(data[k],data[k+2]));
   }
   if(min<-.5||max-min<2||max-min>20||radius<.5||radius>15)return;
   models.set(i,{data,min,height:max-min,radius});
  }catch{}
 }));
 function atualizar(loaded,x,z,h,mobile){
  const nearest=[];
  if(h<130&&models.size)for(const [key,tile] of loaded){
   const [a,b]=key.split('_').map(Number);
   if(x<a*2000-100||x>(a+1)*2000+100||z<b*2000-100||z>(b+1)*2000+100)continue;
   for(const [i,t] of (tile.arvoresV4??[]).entries()){
    const dist=Math.hypot(t.x-x,t.z-z);if(dist>90)continue;
    const hash=Math.abs(Math.imul(Math.round(t.x*10),31)^Math.imul(Math.round(t.z*10),131));
    const m=models.get(hash%4);if(m)nearest.push({t,m,hash,dist,key:key+':'+i});
   }
  }
  nearest.sort((a,b)=>a.dist-b.dist||a.key.localeCompare(b.key));
  const chosen=nearest.slice(0,mobile?6:12);
  if(chosen.length===lastChosen.length&&chosen.every((a,i)=>a.t===lastChosen[i].t&&a.m===lastChosen[i].m))return;
  lastChosen=chosen;skip.clear();const out=[];
  for(const {t,m,hash} of chosen){
   const angle=(hash%6283)/1000,c=Math.cos(angle),s=Math.sin(angle),width=t.radius/m.radius,height=t.height/m.height;
   for(let i=0;i<m.data.length;i+=6){
    const u=m.data[i]*width,v=m.data[i+2]*width;
    out.push(t.x+u*c+v*s,(m.data[i+1]-m.min)*height,t.z-u*s+v*c,m.data[i+3],m.data[i+4],m.data[i+5]);
   }
   for(const [part,start,n] of t.ranges){if(!skip.has(part))skip.set(part,[]);skip.get(part).push([start,n]);}
  }
  for(const ranges of skip.values())ranges.sort((a,b)=>a[0]-b[0]);
  vertices=out.length/6;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);
 }
 function parte(p){
  let cursor=0;
  for(const [start,count] of skip.get(p)??[]){if(start>cursor)gl.drawArrays(gl.TRIANGLES,cursor,start-cursor);cursor=start+count;}
  if(cursor<p.count)gl.drawArrays(gl.TRIANGLES,cursor,p.count-cursor);
 }
 function desenhar(){
  if(!vertices)return;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,vertices);
 }
 return {atualizar,parte,desenhar,ready};
}
