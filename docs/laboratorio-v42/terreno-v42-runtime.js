/* Runtime ground sampler: same diagonal and interpolation as the generated GLB.
 * Coordinates are the original Luanda City X/Z, heights in metres.
 */
(function(root){
 'use strict';
 function criarTerrenoV42(meta,bytes){
  const [west,north,east,south]=meta.bounds??[],{width,height,step}=meta;
  if(![west,north,east,south,step,width,height].every(Number.isFinite)||step!==50||
     !Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||
     width*height>1000000||east-west!==(width-1)*step||south-north!==(height-1)*step||
     bytes.byteLength!==width*height*2)throw Error('Grelha V4.2 invalida');
  const view=new DataView(bytes),grid=new Float32Array(width*height);
  for(let i=0;i<grid.length;i++){const y=view.getInt16(i*2,true)/10;if(y<0||y>200)throw Error('Cota invalida');grid[i]=y;}
  function altura(x,z){
   if(!Number.isFinite(x)||!Number.isFinite(z)||x<west||x>east||z<north||z>south)return null;
   const u=(x-west)/step,v=(z-north)/step,i=Math.min(Math.floor(u),width-2),j=Math.min(Math.floor(v),height-2);
   const a=u-i,b=v-j,k=j*width+i,h=grid[k],e=grid[k+1],s=grid[k+width],se=grid[k+width+1];
   return a>=b?h+(e-h)*a+(se-e)*b:h+(se-s)*a+(s-h)*b;
  }
  function declive(x,z,dx,dz){
   const n=Math.hypot(dx,dz);if(!n)return 0;
   const a=altura(x,z),b=altura(x+dx/n,z+dz/n);return a===null||b===null?null:b-a;
  }
  function mover(p,dx,dz,dt,velocidade,livre=()=>true){
   if(![p.x,p.z,dx,dz,dt,velocidade].every(Number.isFinite)||dt<0||dt>.1||velocidade<0||velocidade>30)throw Error('Movimento invalido');
   const n=Math.hypot(dx,dz);if(n<1e-8)return {...p,y:altura(p.x,p.z)};
   dx/=n;dz/=n;
   const slope=declive(p.x,p.z,dx,dz);if(slope===null)return p;
   const d=velocidade*dt/Math.sqrt(1+slope*slope),x=p.x+dx*d,z=p.z+dz*d;
   const y=altura(x,z);if(y===null||!livre(x,z)||Math.abs(y-altura(p.x,p.z))>d*.12+.001)return p;
   // Check intermediate samples so collision footprints cannot be skipped.
   const steps=Math.max(1,Math.ceil(d/.35));
   for(let i=1;i<steps;i++)if(!livre(p.x+dx*d*i/steps,p.z+dz*d*i/steps))return p;
   return {x,z,y,pitch:Math.atan(slope),angle:Math.atan2(dx,dz)};
  }
  return {altura,declive,mover};
 }
 root.criarTerrenoV42=criarTerrenoV42;
 if(typeof module!=='undefined')module.exports={criarTerrenoV42};
})(typeof globalThis!=='undefined'?globalThis:this);
