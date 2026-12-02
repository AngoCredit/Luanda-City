/* Original street meshes, in metres. The forward axis is +Z. */
function streetModels(gl,pos,col){
 const buffer=gl.createBuffer();let vertices=[];
 function face(p,a,b,c,color,shade=1){
  const co=Math.cos(p.angle),si=Math.sin(p.angle);
  for(let [x,y,z] of [a,b,c]){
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
  if(!p.rolagem){
   const co=Math.cos(p.angle),si=Math.sin(p.angle),part={y:p.y,x:p.x+x*co+z*si,z:p.z-x*si+z*co,angle:p.angle};
   shell(part,[[-d/2,w/2,y,y+h,w*.47],[d/2,w/2,y,y+h,w*.47]],c);return
  }
  const f=d/2,l=w/2;
  const base=[[-l,y,-f],[l,y,-f],[l,y,f],[-l,y,f]].map(([u,v,k])=>[u+x,v,k+z]);
  const top=base.map(([u,v,k])=>[u,v+h,k]);
  quad(p,...top,c);quad(p,...base,c,.67);
  for(let i=0;i<4;i++){const j=(i+1)%4;quad(p,base[i],base[j],top[j],top[i],c,.83)}

 }
 function wheel(p,x,z){
  const direction=Math.sign(x),outer=x+.12*direction,inner=x-.12*direction;
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,b=(i+1)*Math.PI/8,ring=(side,angle,r)=>[side,.37+Math.cos(angle)*r,z+Math.sin(angle)*r];
   quad(p,ring(inner,a,.35),ring(inner,b,.35),ring(outer,b,.35),ring(outer,a,.35),[.023,.026,.030]);
   face(p,[outer,.37,z],ring(outer,a,.35),ring(outer,b,.35),[.035,.04,.046]);
   face(p,[outer+.007*direction,.37,z],ring(outer+.007*direction,a,.216),ring(outer+.007*direction,b,.216),i%2?[.32,.35,.37]:[.12,.14,.16])
  }
 }
 function shadow(p,rx,rz){
  if(p.rolagem)p={...p,rolagem:0,elevacao:0};
  for(let i=0;i<24;i++){let a=i*Math.PI/12,b=(i+1)*Math.PI/12;face(p,[0,-.045,0],[Math.cos(a)*rx,-.045,Math.sin(a)*rz],[Math.cos(b)*rx,-.045,Math.sin(b)*rz],[.045,.049,.048])}
 }
 function car(p,paint=[.50,.095,.037]){
  shadow(p,1.08,2.38);
  for(const x of [-.88,.88])for(const z of [-1.34,1.32])wheel(p,x,z);
  shell(p,[[-2.25,.78,.34,.78,.70],[-1.95,.94,.30,.89,.83],[-1.12,.98,.30,.96,.89],[.9,.97,.30,.95,.89],[1.84,.93,.34,.83,.84],[2.20,.78,.36,.67,.71]],paint);
  shell(p,[[-1.52,.79,.87,.94,.72],[-.83,.80,.91,1.51,.66],[.34,.80,.91,1.54,.66],[1.05,.82,.91,.98,.78]],[.055,.115,.15]);
  shell(p,[[-.82,.64,1.49,1.54,.59],[.32,.64,1.52,1.56,.60]],paint);
  for(const sign of [-1,1]){
   block(p,sign*.80,.93,-.16,.045,.51,.10,paint);
   block(p,sign*.98,.96,.60,.21,.13,.24,paint);
   block(p,sign*.66,.59,2.18,.34,.12,.08,[.96,.89,.62]);
   block(p,sign*.57,.62,-2.24,.39,.115,.07,[.91,.042,.022]);
   block(p,sign*.925,.77,-.32,.04,.035,.16,[.32,.34,.35])
  }
  block(p,0,.42,-2.26,.46,.14,.04,[.77,.77,.65]);block(p,0,.44,2.20,.81,.12,.04,[.035,.037,.04])
 }
 function autocarro(p){
  const azul=[.045,.24,.31],creme=[.77,.72,.56],vidro=[.036,.084,.103];
  shadow(p,1.26,3.55);
  for(const x of [-1.03,1.03])for(const z of [-2.05,2.1])wheel(p,x,z);
  shell(p,[[-3.4,1.04,.43,2.59,.98],[-3.18,1.14,.42,2.69,1.06],[2.98,1.14,.42,2.69,1.06],[3.4,1.03,.46,2.5,.95]],creme);
  for(const lado of [-1,1]){
   block(p,lado*1.14,.78,0,.026,.29,6.23,azul);
   for(let i=0;i<5;i++)block(p,lado*1.145,1.57,-2.52+i*1.01,.035,.78,.89,vidro);
   block(p,lado*1.15,.50,2.56,.04,1.91,.73,vidro);
   block(p,lado*.77,.75,3.40,.28,.15,.035,[1,.87,.49]);
   block(p,lado*.76,.78,-3.40,.21,.23,.035,[.84,.045,.02]);
  }
  block(p,0,1.56,3.40,1.87,.85,.035,vidro);
  block(p,0,1.63,-3.40,1.81,.70,.035,vidro);
  block(p,0,.79,3.40,1.2,.23,.04,azul);
 }
 function casa(p){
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
 function person(p,step,shirt=[.12,.30,.25],carrying=false){
  const skin=[.35,.17,.095],pants=[.045,.068,.094];shadow(p,.31,.23);
  limb(p,[0,.78,0],[0,1.36,0],.17,.235,shirt);
  limb(p,[0,1.38,0],[0,1.48,0],.073,.08,skin);
  limb(p,[0,1.48,.01],[0,1.70,.015],.10,.137,skin);
  limb(p,[0,1.68,0],[0,1.77,-.007],.138,.102,[.040,.033,.031]);
  for(const s of [-1,1]){
   const swing=Math.sin(step)*s*.23;
   limb(p,[s*.105,.83,0],[s*.105,.44,swing*.52],.10,.081,pants);
   limb(p,[s*.105,.44,swing*.52],[s*.105,.10,swing],.081,.060,pants);
   block(p,s*.105,.015,swing+.04,.14,.09,.24,[.063,.059,.055]);
   const elbow=[s*.255,1.08,-swing*.52];
   limb(p,[s*.20,1.33,0],elbow,.081,.072,shirt);
   limb(p,elbow,[s*.23,carrying?1.04:.88,carrying?.22:-swing],.061,.049,skin)
  }
  if(carrying)block(p,0,.91,.23,.43,.28,.34,[.68,.37,.14])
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
  const shader=gl.getParameter(gl.CURRENT_PROGRAM),vapor=gl.getUniformLocation(shader,'vapor');
  const dados=[];
  for(const p of particulas){
   const f=p.t/p.vida;
   dados.push(p.x,p.y,p.z,.12+f*.42,.36*(1-f),0)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dados),gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
  gl.uniform1f(vapor,1);gl.uniform1f(gl.getUniformLocation(shader,'escalaVapor'),gl.drawingBufferHeight*.78);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,particulas.length);
  gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(vapor,0)
 }

 function flush(){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);vertices=[]}
 return {painels,escape,desenharVapor,shadow,car,servico,autocarro,taxi,person,parcel,beacon,flush,casa}
}
