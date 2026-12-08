/* Imported geometry from luanda_urban_assets_v2(1).blend, metres, +Z entrance.
 * Only catalogue residences are replaced in the live world; luxury pool lots
 * and mission houses retain their current geometry. No economic data changes.
 */
(function(root){
'use strict';
const ids=['residencia_popular_01','residencia_intermedia_01','residencia_premium_01'];
const meshes=new Map();let pending;
function expand(bytes,palette,expected){
 const d=new DataView(bytes),n=d.getUint16(0,true),out=[];let off=2;
 if(n<1||n>10000||!Number.isInteger(expected)||expected<1||expected>20000)throw Error('Catalogo V2 invalido');
 const tri=(a,b,c,color)=>{for(const p of [a,b,c])out.push(...p,...color);};
 const quad=(a,b,c,e,color)=>{tri(a,b,c,color);tri(a,c,e,color);};
 for(let i=0;i<n;i++){
  if(off+2>bytes.byteLength)throw Error('Registo V2 incompleto');
  const t=d.getUint8(off++),m=d.getUint8(off++),color=palette[m],count=t===7?9:6;
  if(t>7||!Array.isArray(color)||color.length!==3||!color.every(v=>Number.isFinite(v)&&v>=0&&v<=1)||off+count*2>bytes.byteLength)throw Error('Geometria V2 invalida');
  const values=Array.from({length:count},(_,j)=>d.getInt16(off+j*2,true)/1000);off+=count*2;
  if(values.some(v=>Math.abs(v)>32.768))throw Error('Limites V2');
  if(t===7){tri(values.slice(0,3),values.slice(3,6),values.slice(6,9),color);continue;}
  const lo=values.slice(0,3),hi=values.slice(3,6);
  if(lo.some((v,j)=>v>hi[j]))throw Error('Caixa V2 invalida');
  const corners=Array.from({length:8},(_,j)=>[j&1?hi[0]:lo[0],j&2?hi[1]:lo[1],j&4?hi[2]:lo[2]]);
  const faces=[[1,3,7,5],[0,4,6,2],[2,6,7,3],[0,1,5,4],[4,5,7,6],[0,2,3,1]];
  if(t===0){
   if(lo.some((v,j)=>v===hi[j]))throw Error('Caixa V2 degenerada');
   for(const f of faces)quad(...f.map(j=>corners[j]),color);
  }else{
   const axis=Math.floor((t-1)/2);
   if(lo[axis]!==hi[axis]||lo.some((v,j)=>j!==axis&&v===hi[j]))throw Error('Plano V2 invalido');
   quad(...faces[t-1].map(j=>corners[j]),color);
  }
 }
 if(off!==bytes.byteLength||out.length!==expected*18)throw Error('Contagem V2 invalida');
 return new Float32Array(out);
}
function decodeBase64(s){const chars=atob(s),a=new Uint8Array(chars.length);for(let i=0;i<a.length;i++)a[i]=chars.charCodeAt(i);return a;}
async function decodeModel(model,palette){
 if(typeof model.data!=='string'||model.data.length>100000||!globalThis.DecompressionStream)throw Error('Formato V2 indisponivel');
 const stream=new Blob([decodeBase64(model.data)]).stream().pipeThrough(new DecompressionStream('gzip'));
 const reader=stream.getReader(),chunks=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>200000){await reader.cancel();throw Error('Dados V2 demasiado grandes');}chunks.push(value);}
 const raw=new Uint8Array(size);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.length;}
 if(globalThis.crypto?.subtle){
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==model.sha256)throw Error('Hash V2 invalido');
 }
 return expand(raw.buffer,palette,model.triangles);
}
function validarCasa(mesh){
 let front=0;
 for(let i=0;i<mesh.length;i+=6){
  const [x,y,z]=mesh.subarray(i,i+3);
  if(x< -3.4||x>3.4||y<-.01||y>7.5||z< -2.5||z>3.3)throw Error('Implantacao residencial V2');
  if(z>1.63&&z<1.9&&Math.abs(x)<.7&&y>0&&y<2.6)front++;
 }
 if(!front)throw Error('Entrada residencial V2');
 return mesh;
}
function carregar(){
 if(pending)return pending;
 pending=(async()=>{try{
  const r=await fetch('assets/urban-v2/catalogo.json?rev=1',{signal:AbortSignal.timeout(10000)});if(!r.ok)return;
  const catalog=await r.json();if(catalog.source_sha256!=='cae5e2f15e4f10c9c560984c8fcf4d49c8e83d5fb1e75d9dfed8fbe8620386d9')return;
  await Promise.all(ids.map(async id=>{try{meshes.set(id,validarCasa(await decodeModel(catalog.models[id],catalog.palette)));}catch{}}));
 }catch{}})();
 return pending;
}
function modelo(p){
 if(!Number.isFinite(p.preco)||p.preco<=0||!Number.isFinite(p.angle))return null;
 return meshes.get(ids[p.preco<=100000?0:p.preco<=190000?1:2])??null;
}
root.urbanV2={carregar,modelo,expand,decodeModel,validarCasa};
if(typeof module!=='undefined')module.exports=root.urbanV2;
})(typeof globalThis!=='undefined'?globalThis:this);
