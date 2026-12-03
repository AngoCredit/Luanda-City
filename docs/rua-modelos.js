/* Original street meshes, in metres. The forward axis is +Z. */
function streetModels(gl,pos,col){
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
 function luzesPolicia(p,fase){
  block(p,-.23,1.66,-.10,.36,.13,.29,fase?[.35,.03,.04]:[1,.12,.08]);
  block(p,.23,1.66,-.10,.36,.13,.29,fase?[.15,.42,1]:[.04,.12,.38]);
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
 const racasCaes=[
  {tamanho:1.04,focinho:.24,orelha:1,cauda:.37,peito:[.51,.27,.12],dorso:[.105,.075,.047],patas:[.47,.24,.098]},
  {tamanho:1.02,focinho:.18,orelha:-1,cauda:.34,peito:[.67,.51,.29],dorso:[.69,.515,.27],patas:[.71,.56,.31]},
  {tamanho:.72,focinho:.17,orelha:-1.22,cauda:.27,peito:[.80,.73,.60],dorso:[.13,.089,.059],patas:[.78,.74,.66]},
  {tamanho:1.10,focinho:.14,orelha:-.68,cauda:.21,peito:[.112,.083,.061],dorso:[.064,.062,.060],patas:[.47,.245,.097]},
  {tamanho:.86,focinho:.21,orelha:.56,cauda:.39,peito:[.76,.70,.60],dorso:[.43,.25,.124],patas:[.59,.41,.26]}
 ];
 function cao(p,raca,fase,ritmo,tempo){
  const forma=racasCaes[raca],escala=forma.tamanho,chao=.012,molejo=Math.abs(Math.sin(fase))*ritmo*.022;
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
 function faca(p,a,b){
  const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d)||1;
  const ponto=t=>a.map((v,i)=>v+t*d[i]/l);
  limb(p,ponto(-.05),ponto(.045),.020,.019,[.11,.095,.085]);
  const v=ponto(.045),s=ponto(.178),t=ponto(.222),k=[.64,.72,.75];
  const g=[0,.023,.007];
  const borda=(q,m)=>q.map((n,i)=>n+m*g[i]);
  quad(p,borda(v,1),borda(v,-1),borda(s,-.55),borda(s,.72),k);
  face(p,borda(s,.72),borda(s,-.55),t,[.83,.87,.88]);
 }
 function person(p,step,shirt=[.12,.30,.25],carrying=false,soco=-1){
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
   const golpe=s===-1&&soco>=0?Math.sin(soco/.58*Math.PI):0;
   const elbow=[s*.255,1.08+golpe*.27,-swing*.52+golpe*.25];
   limb(p,[s*.20,1.33,0],elbow,.081,.072,shirt);
   limb(p,elbow,[s*.23,carrying?1.04:.88+golpe*.47,carrying?.22:-swing+golpe*.62],.061,.049,skin)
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
 return {chapeu,botas,faca,sangue,luzesPolicia,wheel,cao,painels,escape,desenharVapor,shadow,car,servico,autocarro,taxi,person,parcel,beacon,flush,casa}
}
