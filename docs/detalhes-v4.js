/* Decorative V4 assets: deterministic samples inside mapped grass and sand.
   Never add a new road, building, or coastline. Small non-solid details only. */
function extrairDetalhesV4(view,parts,key){
 const [tx,tz]=key.split('_').map(Number),cell=12,grid=new Map(),candidates=[];
 const greens=new Set([0x75a17b,0x99ac78,0x78996b]),sand=0xe4c997;
 const blocked=new Set([0x545b60,0xa99b83,0xe1dac6,0xede8d5,0xc79c84,0xc8b89c,0xb8afa3,0xbcab94,0x998b79,0x805d45,0x437857,0x70965d,0x588665,0x60915c,0x647071,0xeddbab,0x485759,0x2e393a,0x4d989e,0xafcfbd]);
 function hash(a,b){return (Math.imul(a,1597334677)^Math.imul(b,3812015801))>>>0;}
 function point(p,i){return [view.getFloat32(p.offset+i*12,true),view.getFloat32(p.offset+i*12+4,true),view.getFloat32(p.offset+i*12+8,true)];}
 function dist(x,z,a,b){
  const u=b[0]-a[0],v=b[2]-a[2],q=u*u+v*v,t=q?Math.max(0,Math.min(1,((x-a[0])*u+(z-a[2])*v)/q)):0;
  return Math.hypot(x-a[0]-t*u,z-a[2]-t*v);
 }
 function inside(x,z,a,b,c){
  const s=(a,b)=>(b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);
  const u=s(a,b),v=s(b,c),w=s(c,a);
  return (u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0);
 }
 function keyCell(x,z){return Math.floor(x/cell)+','+Math.floor(z/cell);}
 for(const p of parts){
  if(!greens.has(p.corOriginal)&&p.corOriginal!==sand)continue;
  for(let i=0;i<p.count;i+=3){
   const a=point(p,i),b=point(p,i+1),c=point(p,i+2);
   if(![...a,...b,...c].every(Number.isFinite)||Math.max(a[1],b[1],c[1])-Math.min(a[1],b[1],c[1])>.05)continue;
   const area=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5;
   if(area<12)continue;
   const n=Math.min(10,Math.max(1,Math.floor(area/100)));
   for(let j=0;j<n;j++){
    const seed=hash(Math.round(a[0]*10)+i+j,Math.round(a[2]*10)+p.corOriginal);
    let u=.18+(seed%1000)/1000*.62,v=.18+((seed>>>10)%1000)/1000*.62;
    if(u+v>.94){u=1-u;v=1-v;}
    if(u+v>.94){u=.333;v=.333;}
    const x=a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]),z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
    if(x<tx*2000+6||x>(tx+1)*2000-6||z<tz*2000+6||z>(tz+1)*2000-6)continue;
    if(!inside(x,z,a,b,c)||Math.min(dist(x,z,a,b),dist(x,z,b,c),dist(x,z,c,a))<2.1)continue;
    const type=p.corOriginal===sand?(seed%5===0?'rochas_grandes':'rochas_pequenas'):(seed%4===0?'arbusto':'relvado');
    candidates.push({x,z,y:a[1]+.005,type,seed,blocked:false});
   }
  }
 }
 // Cap each tile and keep deterministic separation before checking obstacles.
 candidates.sort((a,b)=>a.seed-b.seed);
 const selected=[];
 for(const a of candidates){
  const k=keyCell(a.x,a.z);if(grid.has(k))continue;
  grid.set(k,a);selected.push(a);if(selected.length>=240)break;
 }
 if(!selected.length)return [];
 for(const p of parts){
  if(!blocked.has(p.corOriginal))continue;
  for(let i=0;i<p.count;i+=3){
   const a=point(p,i),b=point(p,i+1),c=point(p,i+2);
   const minX=Math.floor((Math.min(a[0],b[0],c[0])-3)/cell),maxX=Math.floor((Math.max(a[0],b[0],c[0])+3)/cell);
   const minZ=Math.floor((Math.min(a[2],b[2],c[2])-3)/cell),maxZ=Math.floor((Math.max(a[2],b[2],c[2])+3)/cell);
   const check=q=>{if(!q.blocked&&(inside(q.x,q.z,a,b,c)||Math.min(dist(q.x,q.z,a,b),dist(q.x,q.z,b,c),dist(q.x,q.z,c,a))<3))q.blocked=true;};
   if((maxX-minX+1)*(maxZ-minZ+1)>selected.length){for(const q of selected){const ix=Math.floor(q.x/cell),iz=Math.floor(q.z/cell);if(ix>=minX&&ix<=maxX&&iz>=minZ&&iz<=maxZ)check(q);}}
   else for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){const q=grid.get(x+','+z);if(q)check(q);}
  }
 }
 return selected.filter(a=>!a.blocked);
}
function criarDetalhesV4(gl,pos,col){
 const buffer=gl.createBuffer(),models=new Map();let count=0,last=[];
 const specs={arbusto:[2940,.55],relvado:[756,.85],rochas_pequenas:[720,.55],rochas_grandes:[720,.35]};
 const ready=Promise.all(Object.entries(specs).map(async([id,[n,scale]])=>{
  try{
   const r=await fetch('assets/ambiente-v2/'+id+'.bin?revisao=4',{signal:AbortSignal.timeout(10000)});
   if(!r.ok)return;const b=await r.arrayBuffer();if(b.byteLength!==n*24)return;
   const data=new Float32Array(b);let min=Infinity;
   for(let i=0;i<data.length;i+=6){if(!data.subarray(i,i+6).every(Number.isFinite)||Math.abs(data[i])>4||Math.abs(data[i+2])>4||Math.abs(data[i+1])>2||data.subarray(i+3,i+6).some(v=>v<0||v>1))return;min=Math.min(min,data[i+1]);}
   models.set(id,{data,scale,min});
  }catch{}
 }));
 function atualizar(loaded,x,z,h,mobile,livre=()=>true,residencias=[]){
  const near=[];
  if(h<100&&models.size)for(const [key,tile] of loaded){
   const [a,b]=key.split('_').map(Number);if(x<a*2000-70||x>(a+1)*2000+70||z<b*2000-70||z>(b+1)*2000+70)continue;
   for(const p of tile.detalhesV4??[]){
    const d=Math.hypot(p.x-x,p.z-z),m=models.get(p.type);
    if(!m||d>65||!livre(p.x,p.z)||residencias.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<16))continue;
    near.push({p,m,d});
   }
  }
  near.sort((a,b)=>a.d-b.d||a.p.seed-b.p.seed);const chosen=near.slice(0,mobile?8:20);
  if(chosen.length===last.length&&chosen.every((v,i)=>v.p===last[i].p&&v.m===last[i].m))return;
  last=chosen;const out=[];
  for(const {p,m} of chosen){
   const a=(p.seed%6283)/1000,c=Math.cos(a),s=Math.sin(a);
   for(let i=0;i<m.data.length;i+=6){
    const u=m.data[i]*m.scale,v=m.data[i+2]*m.scale;
    out.push(p.x+u*c+v*s,p.y+(m.data[i+1]-Math.max(m.min,-.05))*m.scale,p.z-u*s+v*c,m.data[i+3],m.data[i+4],m.data[i+5]);
   }
  }
  count=out.length/6;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);
 }
 function desenhar(){
  if(!count)return;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,count);
 }
 return {atualizar,desenhar,ready};
}
