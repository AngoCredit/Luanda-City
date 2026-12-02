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
 const buffer=gl.createBuffer(),grupos=new Map(),ladoCelula=120;
 return function desenhar(x,z,t,opacidade=()=>{}){
  if(!configuracaoCidade.mundo.peixes&&!configuracaoCidade.mundo.aves)return;
  const ix=Math.floor(x/ladoCelula),iz=Math.floor(z/ladoCelula);
  for(let u=ix-2;u<=ix+2;u++)for(let v=iz-2;v<=iz+2;v++){
   const chave=u+'_'+v;
   if(!grupos.has(chave)){
    const m=costa((u+.5)*ladoCelula,(v+.5)*ladoCelula);
    grupos.set(chave,m?.dist<75&&Math.floor(m.x/ladoCelula)===u&&Math.floor(m.z/ladoCelula)===v?m:null);
   }
   const base=grupos.get(chave);
   if(!base)continue;
   const alpha=Math.min(1,(200-Math.hypot(base.x-x,base.z-z))/65);
   if(alpha<=.02)continue;
   const dados=[];
   function tri(a,b,c,cor){for(const p of [a,b,c])dados.push(...p,...cor)}
   for(let i=0;i<9;i++){
    const a=t*.22+i*1.7+(u*7+v*13)*.11,l=Math.cos(a)*9+(i%4)*2;
    const px=base.x+base.nx*(12+Math.sin(a)*3)+base.nz*l,pz=base.z+base.nz*(12+Math.sin(a)*3)-base.nx*l;
    if(configuracaoCidade.mundo.peixes){
     const y=-1.05-.19*(i%3),cx=Math.cos(a),sz=Math.sin(a);
     const pt=(f,l,h)=>[px+cx*f-sz*l,y+h,pz+sz*f+cx*l];
     const cor=i%2?[.13,.37,.40]:[.30,.48,.41];
     tri(pt(.52,0,0),pt(-.23,-.15,0),pt(-.23,.15,.07),cor);
     tri(pt(-.18,0,0),pt(-.48,-.17,.08),pt(-.48,.13,.06*Math.sin(t*7+i)),cor)
    }
    if(i<3&&configuracaoCidade.mundo.aves){
     const h=7+i*.8+.6*Math.sin(a),b=px+8*Math.cos(a),c=pz+8*Math.sin(a),asa=.40*Math.sin(t*4+i);
     for(const lado of [-1,1])tri([b,h,c+.35],[b+lado*.95,h+asa,c-.25],[b,h,c-.28],[.83,.81,.72])
    }
   }
   opacidade(alpha);
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dados),gl.STREAM_DRAW);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,dados.length/6);
  }
  opacidade(1);
 }
}
