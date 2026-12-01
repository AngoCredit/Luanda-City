function criarCosta(bytes){
 const v=new DataView(bytes),n=v.getUint32(0,true),xy=new Int16Array(bytes,4,n*2),grid=new Map();
 for(let k=4+n*4;k<v.byteLength;){
  const tipo=v.getUint8(k),count=v.getUint32(k+2,true);k+=6;
  if(!tipo)for(let i=1;i<count;i++){
   const a=v.getUint32(k+(i-1)*4,true)*2,b=v.getUint32(k+i*4,true)*2;
   const seg=[xy[a],xy[a+1],xy[b],xy[b+1]];
   for(let x=Math.floor(Math.min(seg[0],seg[2])/180);x<=Math.floor(Math.max(seg[0],seg[2])/180);x++)
    for(let z=Math.floor(Math.min(seg[1],seg[3])/180);z<=Math.floor(Math.max(seg[1],seg[3])/180);z++){
     const id=x+','+z;if(!grid.has(id))grid.set(id,[]);grid.get(id).push(seg)
    }
  }
  k+=count*4
 }
 return function margem(x,z){
  const i=Math.floor(x/180),j=Math.floor(z/180);let melhor=null,d=180;
  for(let u=i-1;u<=i+1;u++)for(let w=j-1;w<=j+1;w++)for(const [ax,az,bx,bz] of grid.get(u+','+w)||[]){
   const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);if(!len)continue;
   const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(len*len)));
   const px=ax+dx*t,pz=az+dz*t,dist=Math.hypot(x-px,z-pz);
   if(dist<d){d=dist;melhor={x:px,z:pz,nx:-dz/len,nz:dx/len,dist}}
  }
  return melhor
 }
}
function criarFauna(gl,pos,col,costa){
 const buffer=gl.createBuffer();
 return function desenhar(x,z,t){
  const m=costa(x,z);if(!m||m.dist>120)return;
  const dados=[];
  function tri(a,b,c,cor){for(const p of [a,b,c])dados.push(...p,...cor)}
  const base=costa(Math.round(x/40)*40,Math.round(z/40)*40)||m;
  for(let i=0;i<13;i++){
   const a=t*.22+i*1.7,u=Math.cos(a)*7+(i%4)*2;
   const px=base.x+base.nx*(12+Math.sin(a)*3)+base.nz*u,pz=base.z+base.nz*(12+Math.sin(a)*3)-base.nx*u;
   if(configuracaoCidade.mundo.peixes){
    const y=-1.05-.19*(i%3),cx=Math.cos(a),sz=Math.sin(a);
    const pt=(f,l,h)=>[px+cx*f-sz*l,y+h,pz+sz*f+cx*l];
    const cor=i%2?[.13,.37,.40]:[.30,.48,.41];
    tri(pt(.52,0,0),pt(-.23,-.15,0),pt(-.23,.15,.07),cor);
    tri(pt(-.18,0,0),pt(-.48,-.17,.08),pt(-.48,.13,.06*Math.sin(t*7+i)),cor)
   }
   if(i<5&&configuracaoCidade.mundo.aves){
    const h=7+i*.8+.6*Math.sin(a),b=px+8*Math.cos(a),c=pz+8*Math.sin(a),asa=.40*Math.sin(t*4+i);
    for(const lado of [-1,1])tri([b,h,c+.35],[b+lado*.95,h+asa,c-.25],[b,h,c-.28],[.83,.81,.72])
   }
  }
  if(!dados.length)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dados),gl.STREAM_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,dados.length/6)
 }
}
