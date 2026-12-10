/* Original street meshes, in metres. The forward axis is +Z. */
// Talatona V2: a geometria e as colisões usam a mesma implantação local (+Z = entrada).
function residenciaLuxoTalatona(p){
 return (p.id==='talatona-residencia'||p.municipio==='Talatona')&&Number(p.preco)>190000;
}
const loteLuxoTalatona=Object.freeze({
 muros:[[-5.7,-3.85,.22,13.7],[5.7,-3.85,.22,13.7],[0,-10.7,11.4,.22],[-3.5,2.95,4.4,.22],[2.15,2.95,1.8,.22]],
 piscina:[-1.05,-6.8,7,4],
 pilares:[[3.18,-2.25,.18,.18],[5.35,-2.25,.18,.18],[3.18,2.25,.18,.18],[5.35,2.25,.18,.18]]
});
function colisaoLuxoTalatona(casa,x,z,margem=0){
 if(!residenciaLuxoTalatona(casa))return false;
 const dx=x-casa.x,dz=z-casa.z;
 if(Math.abs(dx)>15+margem||Math.abs(dz)>15+margem)return false;
 const c=Math.cos(casa.angulo),s=Math.sin(casa.angulo),u=dx*c-dz*s,v=dx*s+dz*c;
 const dentro=([a,b,w,d])=>Math.abs(u-a)<w/2+margem&&Math.abs(v-b)<d/2+margem;
 // A piscina é decorativa nesta versão; impedir andar sobre a água.
 return [...loteLuxoTalatona.muros,...loteLuxoTalatona.pilares,loteLuxoTalatona.piscina].some(dentro);
}
// V4: optional, verified static models. Existing meshes remain the fallback.
const moradiasBlenderV4=new Map();
let pedidoMoradiasBlenderV4=null;
function carregarMoradiasBlenderV4(){
 if(pedidoMoradiasBlenderV4)return pedidoMoradiasBlenderV4;
 pedidoMoradiasBlenderV4=Promise.all([['talatona_luxury',4668],['talatona_exclusive',5172]].map(async([id,n])=>{
  try{
   const r=await fetch('assets/ambiente-v2/'+id+'.bin?revisao=4',{signal:AbortSignal.timeout(10000)});
   if(!r.ok)return;
   const b=await r.arrayBuffer();
   if(b.byteLength!==n*24)return;
   const data=new Float32Array(b);
   for(let i=0;i<data.length;i+=6){
    if(!data.subarray(i,i+6).every(Number.isFinite)||Math.abs(data[i])>5.82||data[i+1]<-.01||data[i+1]>6.10||data[i+2]<-10.82||data[i+2]>3.10||data.subarray(i+3,i+6).some(v=>v<0||v>1))return;
   }
   moradiasBlenderV4.set(id,data);
  }catch{}
 }));
 return pedidoMoradiasBlenderV4;
}
function modeloMoradiaV4(p){
 if(!residenciaLuxoTalatona(p))return null;
 // Preserve current catalog price; use a stable visual variant only.
 let h=0;for(const c of String(p.id??p.x+':'+p.z))h=Math.imul(h,31)+c.charCodeAt(0)|0;
 const id=(h&1)?'talatona_exclusive':'talatona_luxury';
 return moradiasBlenderV4.get(id)??null;
}
// Decode only the audited V4 dog GLB; bake its four independent leg tracks once.
function prepararCaoV4(bytes){
 const d=new DataView(bytes);
 if(d.byteLength<28||d.byteLength>1500000||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==d.byteLength)throw Error('GLB cachorro invalido');
 const n=d.getUint32(12,true),inicio=28+n;
 if(inicio>d.byteLength||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(24+n,true)!==0x004e4942||d.getUint32(20+n,true)+inicio!==d.byteLength)throw Error('Chunks cachorro invalidos');
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
 if(g.scenes.length!==1||g.nodes.length!==15||g.animations.length!==4)throw Error('Modelo cachorro inesperado');
 function ler(i,tipo){
  const a=g.accessors[i],b=g.bufferViews[a.bufferView],k={SCALAR:1,VEC3:3,VEC4:4}[a.type],sz=a.componentType===5126?4:a.componentType===5123?2:0;
  if(!k||!sz||a.type!==tipo||a.sparse||b.buffer!==0||a.normalized)throw Error('Accessor cachorro');
  const off=inicio+(b.byteOffset??0)+(a.byteOffset??0),stride=b.byteStride??k*sz;
  if(a.count<1||a.count>12000||stride<k*sz||off+(a.count-1)*stride+k*sz>d.byteLength)throw Error('Limites cachorro');
  return Array.from({length:a.count},(_,j)=>Array.from({length:k},(_,v)=>sz===4?d.getFloat32(off+j*stride+v*sz,true):d.getUint16(off+j*stride+v*sz,true)));
 }
 const tracks=new Map();
 for(const a of g.animations){
  if(a.channels.length!==1)throw Error('Animacao cachorro');
  const ch=a.channels[0],s=a.samplers[ch.sampler];
  if(ch.target.path!=='rotation'||s.interpolation!=='LINEAR'||tracks.has(ch.target.node))throw Error('Canal cachorro');
  const time=ler(s.input,'SCALAR'),q=ler(s.output,'VEC4');
  if(time.length!==25||q.length!==25)throw Error('Frames cachorro');
  tracks.set(ch.target.node,q);
 }
 const pecas=g.scenes[0].nodes.map(i=>{
  const no=g.nodes[i];
  if(no.children?.length||no.matrix||no.skin!==undefined)throw Error('Hierarquia cachorro');
  const ps=g.meshes[no.mesh].primitives;
  if(ps.length!==1||(ps[0].mode??4)!==4)throw Error('Malha cachorro');
  const p=ps[0],v=ler(p.attributes.POSITION,'VEC3'),ix=ler(p.indices,'SCALAR').flat();
  if(ix.some(x=>x>=v.length)||ix.length%3)throw Error('Indices cachorro');
  return {no,v,ix,q:tracks.get(i),cor:g.materials[p.material].name.endsWith('Escuro')?[.10,.075,.05]:[.45,.25,.12]};
 });
 const frames=[];
 for(let f=0;f<25;f++){
  const out=[];
  for(const {no,v,ix,q,cor} of pecas){
   const [x,y,z,w]=q?.[f]??no.rotation??[0,0,0,1], [sx,sy,sz]=no.scale??[1,1,1], [tx,ty,tz]=no.translation??[0,0,0];
   const coords=v.map(([a,b,c])=>{
    a*=sx;b*=sy;c*=sz;
    return [(1-2*(y*y+z*z))*a+2*(x*y-z*w)*b+2*(x*z+y*w)*c+tx,2*(x*y+z*w)*a+(1-2*(x*x+z*z))*b+2*(y*z-x*w)*c+ty,2*(x*z-y*w)*a+2*(y*z+x*w)*b+(1-2*(x*x+y*y))*c+tz];
   });
   for(const j of ix)out.push(...coords[j],...cor);
  }
  if(out.length!==1144*18||!out.every(Number.isFinite))throw Error('Geometria cachorro');
  let base=Infinity;for(let i=1;i<out.length;i+=6)base=Math.min(base,out[i]);
  if(base<-.5||base>.3)throw Error('Altura cachorro');
  for(let i=1;i<out.length;i+=6)out[i]-=base;
  frames.push(new Float32Array(out));
 }
 return frames;
}
let caoV4Frames=null,pedidoCaoV4=null;
function carregarCaoV4(){
 if(!pedidoCaoV4)pedidoCaoV4=(async()=>{try{
  const r=await fetch('assets/ambiente-v2/cachorro.glb?revisao=4',{signal:AbortSignal.timeout(10000)});
  if(r.ok)caoV4Frames=prepararCaoV4(await r.arrayBuffer());
 }catch{}})();
 return pedidoCaoV4;
}
function streetModels(gl,pos,col){
 void carregarMoradiasBlenderV4();
 void carregarCaoV4();
 const buffer=gl.createBuffer();let vertices=[];
 function face(p,a,b,c,color,shade=1){
  const co=Math.cos(p.angle),si=Math.sin(p.angle);
  for(let [x,y,z] of [a,b,c]){
   if(p.caida){const c=Math.cos(p.caida),s=Math.sin(p.caida);[y,z]=[y*c-z*s,y*s+z*c]}
   if(p.rolagem){const cr=Math.cos(p.rolagem),sr=Math.sin(p.rolagem);[x,y]=[x*cr-y*sr,x*sr+y*cr+(p.elevacao||0)]}
   vertices.push(p.x+x*co+z*si,y+.32+(p.y||0),p.z-x*si+z*co,...color.map(v=>v*shade))
  }
 }
 function quad(p,a,b,c,d,k,l=1){face(p,a,b,c,k,l);face(p,a,c,d,k,l)}
 function shell(p,rows,color){
  const rings=rows.map(([z,w,lo,hi,top])=>[[-w,lo,z],[w,lo,z],[w,hi-.07,z],[top,hi,z],[-top,hi,z],[-w,hi-.07,z]]);
  for(let n=1;n<rings.length;n++)for(let i=0;i<6;i++){let j=(i+1)%6;quad(p,rings[n-1][i],rings[n-1][j],rings[n][j],rings[n][i],color,[.62,.83,.94,1,.91,.72][i])}
  for(const r of [rings[0],rings.at(-1)])for(let i=1;i<5;i++)face(p,r[0],r[i],r[i+1],color,.82)
 }
 function block(p,x,y,z,w,h,d,c){
  if(!p.rolagem&&!p.caida){
   const co=Math.cos(p.angle),si=Math.sin(p.angle),part={y:p.y,x:p.x+x*co+z*si,z:p.z-x*si+z*co,angle:p.angle};
   shell(part,[[-d/2,w/2,y,y+h,w*.47],[d/2,w/2,y,y+h,w*.47]],c);return
  }
  const f=d/2,l=w/2;
  const base=[[-l,y,-f],[l,y,-f],[l,y,f],[-l,y,f]].map(([u,v,k])=>[u+x,v,k+z]);
  const top=base.map(([u,v,k])=>[u,v+h,k]);
  quad(p,...top,c);quad(p,...base,c,.67);
  for(let i=0;i<4;i++){const j=(i+1)%4;quad(p,base[i],base[j],top[j],top[i],c,.83)}

 }
 function wheel(p,x,z,raio=.35,meiaLargura=.12){
  const lado=Math.sign(x),outer=meiaLargura*lado,inner=-outer;
  const giro=((p.rodagem??0)/raio)%(2*Math.PI),altura=raio+.02;
  const esterco=z>0?(p.esterco??0):0,ce=Math.cos(esterco),se=Math.sin(esterco);
  const local=(u,y,v)=>[x+u*ce+v*se,y+altura,z-u*se+v*ce];
  const ring=(u,a,r)=>local(u,Math.cos(a)*r,Math.sin(a)*r);
  const centro=local(outer,0,0),aro=outer+.007*lado;
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8+giro,b=a+Math.PI/8;
   quad(p,ring(inner,a,raio),ring(inner,b,raio),ring(outer,b,raio),ring(outer,a,raio),[.023,.026,.030]);
   face(p,centro,ring(outer,a,raio),ring(outer,b,raio),[.035,.04,.046]);
   face(p,local(aro,0,0),ring(aro,a,raio*.62),ring(aro,b,raio*.62),i%2?[.32,.35,.37]:[.12,.14,.16])
  }
 }
 function shadow(p,rx,rz){
  if(p.rolagem)p={...p,rolagem:0,elevacao:0};
  for(let i=0;i<24;i++){let a=i*Math.PI/12,b=(i+1)*Math.PI/12;face(p,[0,-.045,0],[Math.cos(a)*rx,-.045,Math.sin(a)*rz],[Math.cos(b)*rx,-.045,Math.sin(b)*rz],[.045,.049,.048])}
 }
 function car(p,paint=[.50,.095,.037]){
  const destruido=p.origemColisao==='destroco',apagado=[.027,.023,.022];
  shadow(p,1.08,2.38);
  for(const x of [-.88,.88])for(const z of [-1.34,1.32])wheel(p,x,z);
  shell(p,[[-2.25,.78,.34,.78,.70],[-1.95,.94,.30,.89,.83],[-1.12,.98,.30,.96,.89],[.9,.97,.30,.95,.89],[1.84,.93,.34,.83,.84],[2.20,.78,.36,.67,.71]],paint);
  shell(p,[[-1.52,.79,.87,.94,.72],[-.83,.80,.91,1.51,.66],[.34,.80,.91,1.54,.66],[1.05,.82,.91,.98,.78]],destruido?apagado:[.055,.115,.15]);
  shell(p,[[-.82,.64,1.49,1.54,.59],[.32,.64,1.52,1.56,.60]],paint);
  for(const sign of [-1,1]){
   block(p,sign*.80,.93,-.16,.045,.51,.10,paint);
   block(p,sign*.98,.96,.60,.21,.13,.24,paint);
   block(p,sign*.66,.59,2.18,.34,.12,.08,destruido?apagado:[.96,.89,.62]);
   block(p,sign*.57,.62,-2.24,.39,.115,.07,destruido?apagado:[.91,.042,.022]);
   block(p,sign*.925,.77,-.32,.04,.035,.16,[.32,.34,.35])
  }
  block(p,0,.42,-2.26,.46,.14,.04,[.77,.77,.65]);block(p,0,.44,2.20,.81,.12,.04,[.035,.037,.04])
 }
 function autocarro(p,cor){
  const destruido=p.origemColisao==='destroco',vidro=destruido?[.027,.023,.022]:[.036,.084,.103];
  const azul=cor??[.045,.24,.31],creme=cor??[.77,.72,.56];
  shadow(p,1.26,3.55);
  for(const x of [-1.03,1.03])for(const z of [-2.05,2.1])wheel(p,x,z);
  shell(p,[[-3.4,1.04,.43,2.59,.98],[-3.18,1.14,.42,2.69,1.06],[2.98,1.14,.42,2.69,1.06],[3.4,1.03,.46,2.5,.95]],creme);
  for(const lado of [-1,1]){
   block(p,lado*1.14,.78,0,.026,.29,6.23,azul);
   for(let i=0;i<5;i++)block(p,lado*1.145,1.57,-2.52+i*1.01,.035,.78,.89,vidro);
   block(p,lado*1.15,.50,2.56,.04,1.91,.73,vidro);
   block(p,lado*.77,.75,3.40,.28,.15,.035,destruido?vidro:[1,.87,.49]);
   block(p,lado*.76,.78,-3.40,.21,.23,.035,destruido?vidro:[.84,.045,.02]);
  }
  block(p,0,1.56,3.40,1.87,.85,.035,vidro);
  block(p,0,1.63,-3.40,1.81,.70,.035,vidro);
  block(p,0,.79,3.40,1.2,.23,.04,azul);
 }
 function luzesPolicia(p,fase){
  block(p,-.23,1.66,-.10,.36,.13,.29,fase?[.35,.03,.04]:[1,.12,.08]);
  block(p,.23,1.66,-.10,.36,.13,.29,fase?[.15,.42,1]:[.04,.12,.38]);
 }
 function casaOriginal(p){
  block(p,0,.01,0,6.6,.18,4.7,[.53,.47,.35]);
  block(p,0,.19,-.25,5.8,2.77,3.8,[.69,.55,.37]);
  block(p,0,2.96,-.24,6.1,.22,4.1,[.15,.22,.22]);
  block(p,0,.19,1.66,1.04,2.17,.06,[.075,.19,.19]);
  block(p,.35,1.25,1.702,.07,.07,.03,[.9,.63,.24]);
  for(const x of [-1.76,1.76]){
   block(p,x,1.12,1.67,1.13,.91,.08,[.87,.76,.53]);
   block(p,x,1.18,1.72,1.0,.79,.07,[.15,.27,.29]);
  }
  block(p,0,.015,2.44,1.67,.17,1.48,[.55,.47,.31]);
 }
 // Exterior por preço de catálogo (Kz virtuais). A porta e a implantação
 // conservam as coordenadas usadas por alturaMobilia e portaResidencia.
 function classeResidencia(preco){return preco<=100000?0:preco<=190000?1:2}
 const paletasCasa=[
  [[.68,.54,.36],[.48,.65,.56],[.68,.52,.45],[.58,.65,.74],[.74,.69,.52],[.68,.68,.62]],
  [[.80,.73,.60],[.62,.76,.75],[.69,.75,.66],[.82,.64,.50],[.76,.76,.74],[.65,.69,.79]],
  [[.87,.85,.77],[.76,.80,.83],[.85,.78,.69],[.73,.79,.74],[.83,.84,.83],[.83,.72,.63]]
 ];
 function corCasa(p,t){
  const chave=String(p.id??(Math.round(p.x)+":"+Math.round(p.z)));let hash=2166136261;
  for(let i=0;i<chave.length;i++)hash=Math.imul(hash^chave.charCodeAt(i),16777619);
  return paletasCasa[t][(hash>>>0)%paletasCasa[t].length]
 }
 function moradiaLuxoTalatona(p,parede,moldura,vidro,telha){
  const cimento=[.73,.72,.67],relva=[.26,.39,.19],madeira=[.43,.28,.16],metal=[.17,.19,.20],agua=[.08,.51,.65];
  // Caixas ortogonais sem bisel: também adequadas a elementos finos.
  function caixa(x,y,z,w,h,d,cor){
   const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2];
   const base=[a,b,c,e],top=base.map(([u,v,k])=>[u,v+h,k]);
   quad(p,...top,cor);
   for(let i=0;i<4;i++){const j=(i+1)%4;quad(p,base[i],base[j],top[j],top[i],cor,.84+(i%2)*.08)}
  }
  // Segundo piso completo na projeção original, mantendo a porta do rés do chão.
  caixa(0,2.96,-.25,6.12,.24,4.12,telha);
  caixa(0,3.20,-.35,5.55,2.65,3.52,parede);
  caixa(0,5.85,-.35,6.02,.24,4.0,telha);
  for(const yy of [.82,3.64]){
   const zz=yy<3?1.69:1.425;
   for(const xx of [-1.65,1.65]){
    caixa(xx,yy,zz,1.66,1.51,.06,moldura);
    caixa(xx,yy+.075,zz+.05,1.5,1.36,.045,vidro);
    caixa(xx,yy+.075,zz+.079,.045,1.36,.025,metal);
   }
  }
  caixa(0,3.15,1.89,5.65,.18,.86,cimento);
  caixa(0,3.33,2.29,5.6,.045,.045,metal);
  for(const xx of [-2.7,-1.35,0,1.35,2.7])caixa(xx,3.33,2.29,.045,.89,.045,metal);
  caixa(0,4.22,2.29,5.6,.06,.065,metal);
  // Quintal atrás da casa e corredor lateral com acesso pela frente.
  caixa(0,.01,-3.85,11.16,.025,13.45,relva);
  caixa(0,.038,-3.85,1.6,.045,3.3,cimento);
  caixa(4.27,.04,0,2.48,.06,5.1,cimento);
  const [px,pz,pw,pd]=loteLuxoTalatona.piscina;
  caixa(px,.04,pz,pw+.6,.10,pd+.6,cimento);
  caixa(px,.142,pz,pw,.022,pd,agua);
  // Friso da piscina e linhas discretas na água.
  for(const lado of [-1,1]){
   caixa(px+lado*(pw/2+.12),.14,pz,.24,.14,pd+.48,moldura);
   caixa(px,.14,pz+lado*(pd/2+.12),pw,.14,.24,moldura);
  }
  for(const zz of [-1.2,0,1.2])caixa(px,.166,pz+zz,pw-.55,.008,.035,[.24,.65,.75]);
  // Espreguiçadeiras e deck; sem ocupar o corredor de acesso.
  caixa(3.83,.04,-6.8,2.05,.08,4.6,madeira);
  for(const zz of [-7.65,-5.95]){
   caixa(3.84,.12,zz,1.52,.23,.69,madeira);
   caixa(3.84,.35,zz,1.4,.095,.60,moldura);
   caixa(4.35,.44,zz,.38,.27,.60,moldura);
  }
  for(const [xx,zz,w,d] of loteLuxoTalatona.muros){
   caixa(xx,.02,zz,w,1.55,d,parede);
   caixa(xx,1.57,zz,w+.06,.10,d+.06,metal);
  }
  // Garagem coberta aberta (carport), sem bloquear a entrada.
  for(const [xx,zz,w,d] of loteLuxoTalatona.pilares)caixa(xx,.1,zz,w,2.55,d,metal);
  caixa(4.265,2.65,0,2.62,.16,4.85,telha);
 }
 function casa(p){
  // Casas de missões sem preço conservam o modelo histórico.
  if(!Number.isFinite(p.preco)||p.preco<=0){casaOriginal(p);return}
  const meshV4=modeloMoradiaV4(p);
  if(meshV4&&Number.isFinite(p.angle)){
   const co=Math.cos(p.angle),si=Math.sin(p.angle);
   for(let i=0;i<meshV4.length;i+=6){
    const u=meshV4[i],v=meshV4[i+2];
    vertices.push(p.x+u*co+v*si,meshV4[i+1]+.32+(p.y||0),p.z-u*si+v*co,meshV4[i+3],meshV4[i+4],meshV4[i+5]);
   }
   return;
  }
  const t=classeResidencia(p.preco),parede=corCasa(p,t),escura=parede.map(v=>v*.60),
   moldura=t===0?[.83,.75,.57]:[.86,.87,.82],vidro=t===2?[.07,.15,.22]:[.12,.24,.29],
   telha=t===0?[.27,.25,.23]:t===1?[.15,.22,.24]:[.12,.14,.17];
  block(p,0,.01,0,6.6,.18,4.7,[.53,.47,.35]);
  block(p,0,.19,-.25,5.8,2.77,3.8,parede);
  // Z frontal 1.65: entrada comum e inalterada.
  block(p,0,.19,1.66,1.04,2.17,.06,t===2?[.20,.13,.09]:[.075,.19,.19]);
  block(p,.35,1.25,1.702,.07,.07,.03,[.9,.63,.24]);
  block(p,0,.015,2.44,1.67,.17,1.48,[.55,.47,.31]);
  const janela=(x,y,z,w,h)=>{
   block(p,x,y,z,w+.14,h+.14,.045,moldura);
   block(p,x,y+.07,z+.036,w,h,.03,vidro);
   block(p,x,y+.07,z+.06,.045,h,.025,moldura);
   if(t!==2)block(p,x,y+h*.54,z+.06,w,.045,.025,moldura)
  };
  if(t===0){
   // Cobertura de chapa, rodapé e janelas pequenas.
   block(p,0,2.96,-.24,6.1,.18,4.1,telha);
   for(let i=-5;i<=5;i++)block(p,i*.52,3.14,-.24,.045,.045,4.05,[.41,.39,.35]);
   for(const x of [-1.76,1.76])janela(x,1.22,1.67,.94,.76);
   block(p,0,.19,1.655,5.8,.19,.025,escura);
  }else if(t===1){
   // Fachada moderna com platibanda, faixa de cor e cobertura da entrada.
   block(p,0,2.96,-.24,6.1,.20,4.1,telha);
   block(p,0,3.12,1.69,6.0,.38,.16,parede);
   block(p,0,3.46,1.70,6.04,.08,.19,moldura);
   block(p,0,2.51,1.92,1.65,.15,.70,telha);
   for(const x of [-1.78,1.78]){janela(x,.91,1.67,1.38,1.14);block(p,x,.83,1.76,1.56,.075,.16,moldura)}
   block(p,0,.19,1.655,5.8,.38,.035,escura);
  }else if(residenciaLuxoTalatona(p)){
   moradiaLuxoTalatona(p,parede,moldura,vidro,telha);
  }else{
   // Moradia premium: volumes de fachada, janelas panorâmicas e frisos.
   block(p,0,2.96,-.24,6.1,.24,4.1,telha);
   block(p,-1.45,3.20,-.26,3.0,.42,3.9,parede);
   block(p,-1.45,3.62,-.26,3.06,.08,3.95,telha);
   for(const x of [-2.72,2.72])block(p,x,.19,1.66,.28,2.93,.12,moldura);
   block(p,0,2.58,1.95,2.0,.18,.72,telha);
   for(const x of [-1.65,1.65]){
    janela(x,.65,1.67,1.53,1.68);
    block(p,x,2.43,1.76,1.69,.10,.15,moldura);
   }
   for(const x of [-.68,.68])block(p,x,.19,1.70,.14,2.42,.09,escura);
   block(p,0,.19,1.66,5.8,.25,.025,escura);
  }
  // Janelas laterais dentro da implantação existente; decoração sem colisão nova.
  for(const lado of [-1,1]){
   const co=Math.cos(p.angle),si=Math.sin(p.angle),q={...p,x:p.x+lado*2.9*co,z:p.z-lado*2.9*si,angle:p.angle+lado*Math.PI/2};
   block(q,-.35,1.13,.018,t===0?.85:1.28,t===2?1.32:.93,.04,moldura);
   block(q,-.35,1.20,.052,t===0?.71:1.12,t===2?1.18:.79,.025,vidro);
   block(q,-.35,1.20,.071,.04,t===2?1.18:.79,.02,moldura);
  }
 }
 function taxi(p){
  // Fallback visual caso o asset Hiace ainda não esteja disponível.
  car(p,[.035,.18,.72]);
  block(p,0,1.48,-.10,.46,.15,.25,[.92,.92,.88]);
  block(p,0,1.60,.04,.62,.06,.42,[.92,.92,.88]);
 }
 function servico(p,tipo){
  if(tipo==='agua'||tipo==='bombeiros'){
   const cor=tipo==='agua'?[.11,.41,.62]:[.70,.052,.025];
   shadow(p,1.18,3.10);
   for(const x of [-.98,.98])for(const z of [-1.9,1.85])wheel(p,x,z);
   block(p,0,.42,0,2.1,.37,5.9,cor);block(p,0,.77,1.87,2.03,1.42,1.84,cor);
   block(p,0,1.41,2.81,1.75,.61,.04,[.05,.10,.13]);
   if(tipo==='agua'){
    for(let i=0;i<16;i++){
     const a=i*Math.PI/8,b=a+Math.PI/8,r=(k,z)=>[.99*Math.cos(k),1.58+.79*Math.sin(k),z];
     quad(p,r(a,-2.8),r(b,-2.8),r(b,.89),r(a,.89),[.48,.65,.68],.8+.16*Math.sin(a));
     for(const z of [-2.8,.89])face(p,[0,1.58,z],r(a,z),r(b,z),cor)
    }
   }else{block(p,0,.78,-1.03,2,1.6,3.75,cor);for(const x of [-.4,.4])block(p,x,2.4,-1,.08,.08,3.8,[.57,.60,.59])}
  }else{
   car(p,tipo==='policia'?[.075,.145,.32]:[.58,.29,.12]);
   if(tipo==='policia')block(p,0,1.57,-.1,.90,.16,.28,[.08,.25,.95]);
   else block(p,0,.91,-1.65,.85,.56,.67,[.76,.36,.065])
  }
 }
 function limb(p,a,b,r1,r2,c){
  const d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d)||1;
  const u=Math.hypot(d[0],d[1])<.00001?[1,0,0]:[d[1],-d[0],0],l=Math.hypot(...u)||1;for(let i=0;i<3;i++)u[i]/=l;
  const v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]].map(n=>n/len);
  const ring=(o,r,t)=>o.map((n,i)=>n+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));
  for(let i=0;i<8;i++){const t=i*Math.PI/4,n=t+Math.PI/4;quad(p,ring(a,r1,t),ring(a,r1,n),ring(b,r2,n),ring(b,r2,t),c,.78+.20*(1+Math.cos(t))/2);face(p,b,ring(b,r2,t),ring(b,r2,n),c)}
 }
 const racasCaes=[
  {tamanho:1.04,focinho:.24,orelha:1,cauda:.37,peito:[.51,.27,.12],dorso:[.105,.075,.047],patas:[.47,.24,.098]},
  {tamanho:1.02,focinho:.18,orelha:-1,cauda:.34,peito:[.67,.51,.29],dorso:[.69,.515,.27],patas:[.71,.56,.31]},
  {tamanho:.72,focinho:.17,orelha:-1.22,cauda:.27,peito:[.80,.73,.60],dorso:[.13,.089,.059],patas:[.78,.74,.66]},
  {tamanho:1.10,focinho:.14,orelha:-.68,cauda:.21,peito:[.112,.083,.061],dorso:[.064,.062,.060],patas:[.47,.245,.097]},
  {tamanho:.86,focinho:.21,orelha:.56,cauda:.39,peito:[.76,.70,.60],dorso:[.43,.25,.124],patas:[.59,.41,.26]}
 ];
 function cao(p,raca,fase,ritmo,tempo){
  const forma=racasCaes[raca],escala=forma.tamanho,chao=.012,molejo=Math.abs(Math.sin(fase))*ritmo*.022;
  // Keep the other four original breeds until distinct Blender assets exist.
  if(raca===4&&caoV4Frames&&Number.isFinite(p.angle)){
   const ciclo=(((fase/(2*Math.PI))%1+1)%1)*24;
   const a=caoV4Frames[Math.floor(ciclo)],b=caoV4Frames[Math.floor(ciclo)+1],mix=ciclo%1;
   const co=Math.cos(p.angle),si=Math.sin(p.angle);
   shadow(p,.28*escala,.59*escala);
   for(let i=0;i<a.length;i+=6){
    const u=(a[i]+(b[i]-a[i])*mix)*escala,v=(a[i+2]+(b[i+2]-a[i+2])*mix)*escala,y=(a[i+1]+(b[i+1]-a[i+1])*mix)*escala;
    vertices.push(p.x+u*co+v*si,y+.32+(p.y||0),p.z-u*si+v*co,a[i+3],a[i+4],a[i+5]);
   }
   return;
  }
  const converter=pt=>pt.map(n=>n*escala);
  const elo=(a,b,ra,rb,cor)=>limb(p,converter(a),converter(b),ra*escala,rb*escala,cor);
  const cortado=(a,b,c,cor)=>face(p,converter(a),converter(b),converter(c),cor);
  const corpo=[0,.47+molejo,0],peito=[0,.495+molejo,.26],anca=[0,.46+molejo,-.32];
  shadow(p,.28*escala,.59*escala);
  elo(anca,corpo,.127,.17,forma.dorso);elo(corpo,peito,.169,.162,forma.dorso);
  elo([0,.409,0],[0,.44,.28],.133,.135,forma.peito);
  const balanco=Math.sin(tempo*4.3)*.10;
  const abaixa=(1-ritmo)*Math.max(0,Math.sin(tempo*.85))* .17;
  const cabeca=[balanco*.45,.68+molejo-abaixa,.435+abaixa*.30];
  elo(peito,cabeca,.118,.100,forma.peito);
  elo([cabeca[0],cabeca[1],cabeca[2]-.059],[cabeca[0],cabeca[1],cabeca[2]+.057],.119,.090,forma.peito);
  const nariz=[cabeca[0],cabeca[1]-.041,cabeca[2]+forma.focinho];
  elo([cabeca[0],cabeca[1]-.041,cabeca[2]+.045],nariz,.079,.047,raca===3?[.29,.15,.07]:forma.peito);
  elo(nariz,[nariz[0],nariz[1]+.006,nariz[2]+.019],.042,.039,[.047,.042,.035]);
  for(const lado of [-1,1]){
   const o=[cabeca[0]+lado*.081,cabeca[1]+.063,cabeca[2]-.031];
   const alto=forma.orelha>0;
   const ponta=[o[0]+lado*(alto?.029:.053),o[1]+forma.orelha*.116,o[2]+(alto?.018:.059)];
   cortado([o[0]-lado*.045,o[1]-.012,o[2]+.045],[o[0]+lado*.047,o[1]-.018,o[2]-.031],ponta,forma.dorso);
   cortado(o,[o[0]+lado*.07,o[1]-.030,o[2]+.036],ponta,forma.dorso);
   const olho=[cabeca[0]+lado*.084,cabeca[1]+.017,cabeca[2]+.059];
   elo(olho,[olho[0]+lado*.012,olho[1],olho[2]+.011],.020,.014,[.059,.038,.025]);
   for(const frente of [-1,1]){
    const f=fase+(lado===frente?0:Math.PI),base=frente*.25;
    const passada=Math.sin(f)*ritmo*.113,elevacao=Math.max(0,Math.cos(f))*ritmo*.059;
    const anca=[lado*.099,.425+molejo,base],joelho=[lado*.115,.22+elevacao*.4,base+passada*.43+(frente===1?-.036:.078)];
    const pe=[lado*.117,chao+.024+elevacao,base+passada];
    elo(anca,joelho,frente===1?.066:.091,.039,forma.peito);
    elo(joelho,pe,.036,.027,forma.patas);elo([pe[0],pe[1],pe[2]-.026],[pe[0],pe[1],pe[2]+.047],.027,.023,forma.patas);
   }
  }
  const cauda=[balanco,.46+(raca===2?.106:.023),-.37-forma.cauda*.54];
  elo([0,.495,-.35],cauda,.047,.034,forma.dorso);
  elo(cauda,[balanco*2,.48+(raca===2?.24:.072),-.37-forma.cauda],.034,.012,raca===2?forma.peito:forma.dorso);
 }

 function chapeu(p,[x,y,z],tipo){
  const panama=tipo==='panama',pano=panama?[.74,.61,.38]:[.08,.22,.33];
  const base=y-.087;
  limb(p,[x,base,z],[x,base+.022,z],panama?.20:.141,panama?.198:.139,pano);
  limb(p,[x,base+.018,z],[x,base+.108,z],.128,.104,pano);
  if(panama)limb(p,[x,base+.024,z],[x,base+.047,z],.132,.125,[.20,.12,.08]);
  else block(p,x,base+.008,z+.142,.205,.026,.148,pano);
 }
 function botas(p,pes,tipo){
  const couro=tipo==='areia'?[.59,.41,.25]:[.065,.066,.070],sola=[.046,.044,.039];
  for(const [x,y,z] of pes){
   limb(p,[x,y-.025,z-.04],[x,y+.135,z-.050],.085,.071,couro);
   block(p,x,y-.048,z+.015,.153,.045,.244,sola);
   block(p,x,y-.010,z+.018,.150,.070,.242,couro);
   block(p,x,y+.095,z+.015,.107,.041,.013,[.23,.20,.16]);
  }
 }
 function sangue(p,idade){
  const t=idade/1000;
  if(t<0||t>=.48)return;
  const cor=[.43,.027,.039],f=1-t/.48;
  for(let i=0;i<6;i++){
   const a=i*2.39,x=Math.cos(a)*t*(1+i*.12),z=Math.sin(a)*t*(1+i*.10);
   const y=Math.max(.055,.94+t*(i*.24-.32)-3.4*t*t);
   const r=.034*f;
   block(p,x,y,z,r,.038*f,r,cor);
  }
 }
 function person(p,step,shirt=[.12,.30,.25],carrying=false,soco=-1,pants=[.045,.068,.094],mirando=false){
  const skin=[.35,.17,.095];if(!p.y)shadow(p,.31,.23);
  limb(p,[0,.78,0],[0,1.36,0],.17,.235,shirt);
  limb(p,[0,1.38,0],[0,1.48,0],.073,.08,skin);
  limb(p,[0,1.48,.01],[0,1.70,.015],.10,.137,skin);
  limb(p,[0,1.68,0],[0,1.77,-.007],.138,.102,[.040,.033,.031]);
  for(const s of [-1,1]){
   const swing=Math.sin(step)*s*.23;
   limb(p,[s*.105,.83,0],[s*.105,.44,swing*.52],.10,.081,pants);
   limb(p,[s*.105,.44,swing*.52],[s*.105,.10,swing],.081,.060,pants);
   block(p,s*.105,.015,swing+.04,.14,.09,.24,[.063,.059,.055]);
   const golpe=s===-1&&soco>=0?Math.sin(soco/.58*Math.PI):0;
   const elbow=[s*.255,1.08+golpe*.27,-swing*.52+golpe*.25];
   limb(p,[s*.20,1.33,0],elbow,.081,.072,shirt);
   limb(p,elbow,mirando?[s*.07,1.20,.49]:
    [s*.23,carrying?1.04:.88+golpe*.47,carrying?.22:-swing+golpe*.62],.061,.049,skin)
  }
  if(carrying)block(p,0,.91,.23,.43,.28,.34,[.68,.37,.14])
 }
 function armaPolicia(p,disparo){
  block(p,.045,1.205,.55,.084,.085,.29,[.083,.095,.105]);
  block(p,.045,1.13,.48,.071,.11,.08,[.085,.087,.09]);
  if(!disparo)return;
  const c=Math.cos(p.angle),s=Math.sin(p.angle),dx=disparo.x-p.x,dz=disparo.z-p.z;
  const x=dx*c-dz*s,z=dx*s+dz*c,y=disparo.y,laranja=[1,.52,.085];
  face(p,[.045,1.24,.71],[.19,1.30,.65],[.045,1.48,.61],laranja);
  face(p,[.045,1.24,.71],[.045,1.48,.61],[-.12,1.29,.65],laranja);
  const a=[.035,1.24,.72],b=[.055,1.26,.72],fim=[x,y,z];
  face(p,a,b,fim,[1,.76,.35]);face(p,b,a,fim,[1,.76,.35])
 }
 function avaria(p){
  const vermelho=[.96,.28,.05],escuro=[.27,.20,.14];
  block(p,0,.03,-2.61,.49,.07,.27,escuro);
  const a=[-.22,.08,-2.61],b=[.22,.08,-2.61],c=[0,.47,-2.61];
  face(p,a,c,b,vermelho);face(p,a,b,c,vermelho);
 }
 function parcel(p){block(p,0,.02,0,.61,.43,.48,[.70,.38,.16]);block(p,0,.445,0,.095,.012,.48,[.9,.72,.44])}
 function beacon(p,t){const r=1.35+.10*Math.sin(t*3);for(let i=0;i<32;i++){
  const a=i*Math.PI/16,b=a+Math.PI/16,pt=(a,r)=>[r*Math.cos(a),.04,r*Math.sin(a)];
  quad(p,pt(a,r),pt(b,r),pt(b,r+.11),pt(a,r+.11),[1,.53,.07])
 }}
 function painels(p){
  const tinta=[.58,.11,.025],forro=[.045,.04,.036],metal=[.25,.25,.23];
  if(p.tampa>.001){
   block(p,0,.60,-1.76,1.44,.032,.73,forro);
   for(const lado of [-1,1])block(p,lado*.716,.60,-1.76,.026,.29,.73,forro);
   const a=p.tampa*1.83;
   const tampa=(x,z)=>[x,.932-z*Math.sin(a),-1.40+z*Math.cos(a)];
   const chapa=[tampa(-.72,0),tampa(.72,0),tampa(.72,-.72),tampa(-.72,-.72)];
   quad(p,...chapa,tinta);quad(p,...chapa.map(([x,y,z])=>[x,y-.025,z]),forro);
   for(const lado of [-1,1])limb(p,[lado*.63,.68,-1.45],tampa(lado*.63,-.29),.014,.011,metal)
  }
  if(p.porta>.001){
   block(p,-.42,.46,0,.56,.14,.83,forro);
   const a=p.porta*1.17;
   const porta=(z,h,x)=>[x+z*Math.sin(a),h,.60+z*Math.cos(a)];
   for(const [baixo,alto,xb,xa,cor] of [[.46,.94,-.96,-.95,tinta],[.94,1.41,-.92,-.72,[.06,.105,.13]],[1.41,1.46,-.72,-.69,tinta]]){
    quad(p,porta(0,baixo,xb),porta(-1.16,baixo,xb),porta(-1.16,alto,xa),porta(0,alto,xa),cor)
   }
  }
 }
 function escape(p){
  const z=-dimensoesCarro(p)[1]-.02;
  limb(p,[.62,.35,z+.20],[.62,.35,z-.08],.064,.064,[.29,.29,.27]);
  limb(p,[.62,.35,z-.08],[.62,.35,z-.085],.048,.048,[.016,.016,.018])
 }
 function desenharVapor(particulas){
  if(!particulas.length)return;
  const shader=gl.getParameter(gl.CURRENT_PROGRAM);
  if(!shader)return;
  const vapor=gl.getUniformLocation(shader,'vapor');
  const dados=[];
  for(const p of particulas){
   const f=p.t/p.vida;
   const tipo=p.tipo??0;
   dados.push(p.x,p.y,p.z,tipo===2?.55-.29*f:.12+f*(tipo===1?.83:.42),
    (tipo===2?.87:tipo===1?.48:.36)*(1-f),tipo)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dados),gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
  gl.uniform1f(vapor,1);gl.uniform1f(gl.getUniformLocation(shader,'escalaVapor'),gl.drawingBufferHeight*.78);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,particulas.length);
  gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(vapor,0)
 }

 function flush(){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);vertices=[]}
 function condutor(p){
  const alto=p.tipo==='autocarro',x=-.42,y=alto?1.32:.67,z=alto?2.45:.24;
  const cor=[.12,.93,1],detalhe=[.25,.67,.72];
  block(p,x,y,z,.31,.44,.22,detalhe);
  block(p,x,y+.44,z,.22,.24,.21,cor);
  for(const lado of [-1,1])block(p,x+lado*.145,y+.25,z+.19,.10,.10,.37,cor);
 }
 return {chapeu,botas,sangue,luzesPolicia,armaPolicia,wheel,cao,painels,escape,desenharVapor,shadow,car,servico,autocarro,taxi,person,parcel,avaria,beacon,flush,casa,condutor}
}
