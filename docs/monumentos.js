// OpenStreetMap way 408043157 (ODbL), coordenadas X/Z do jogo em metros.
const contornoPalacio=[
 [550.003,411.561],[574.821,394.34],[583.544,407.531],[558.045,424.753]
];
// OpenStreetMap way 1124468591 (ODbL), coordenadas X/Z do jogo em metros.
const contornoFortaleza=[
 [-824.306,-219.512],[-804.505,-212.053],[-804.758,-209.137],[-806.859,-185.07],
 [-804.956,-181.162],[-802.789,-163.062],[-789.775,-148.223],[-781.942,-143.792],
 [-752.724,-142.69],[-747.554,-136.545],[-752.383,-121.261],[-730.305,-105.309],
 [-724.551,-101.268],[-732.802,-71.0],[-734.342,-37.448],[-722.725,-20.628],
 [-730.184,25.158],[-766.816,15.952],[-766.75,-1.714],[-807.574,-2.527],
 [-808.476,11.421],[-849.828,24.535],[-851.94,-0.234],[-850.664,-24.112],
 [-867.088,-80.807],[-873.215,-94.778],[-880.806,-108.147],[-881.455,-133.306],
 [-890.805,-146.408],[-898.66,-153.399],[-906.096,-161.882],[-905.953,-173.181],
 [-901.344,-178.969],[-885.481,-182.353],[-866.527,-180.717],[-861.4,-187.218],
 [-849.146,-188.921],[-836.77,-211.308]
];

const acessosMonumentos={
 'way/408043157':{ponto:[578,425],fachada:[570.79,416.14]},
 'node/7246710027':{ponto:[-781,82],fachada:[-787,-2.12]},
};
acessosMonumentos['node/1700958810']=acessosMonumentos['node/7246710027'];

function distArestaMonumento(x,z,[ax,az],[bx,bz]){
 const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(x-ax-t*dx,z-az-t*dz);
}
function dentroMonumento(x,z,anel,margem=0){
 let dentro=false;
 for(let i=0,j=anel.length-1;i<anel.length;j=i++){
  const a=anel[j],b=anel[i];
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])dentro=!dentro;
  if(margem&&distArestaMonumento(x,z,a,b)<=margem)return true;
 }
 return dentro;
}
function substituirVolumesMonumentos(file,base,modelo){
 const edificio=modelo.nodes.find(n=>n.name==='Edificios');
 if(!edificio)return 0;
 const vista=new DataView(file);
 const limites=[contornoPalacio,contornoFortaleza].map(anel=>{
  const xs=anel.map(p=>p[0]),zs=anel.map(p=>p[1]),m=.26;
  return {anel,m,x0:Math.min(...xs)-m,x1:Math.max(...xs)+m,z0:Math.min(...zs)-m,z1:Math.max(...zs)+m};
 });
 let removidos=0;
 for(const p of modelo.meshes[edificio.mesh].primitives){
  const a=modelo.accessors[p.attributes.POSITION],v=modelo.bufferViews[a.bufferView],stride=v.byteStride??12;
  const inicio=base+(v.byteOffset??0)+(a.byteOffset??0),fim=inicio+a.count*stride;
  for(let off=inicio;off<fim;off+=stride*3){
   const x=vista.getFloat32(off,true),z=vista.getFloat32(off+8,true);
   const area=limites.find(l=>x>=l.x0&&x<=l.x1&&z>=l.z0&&z<=l.z1&&dentroMonumento(x,z,l.anel,l.m));
   if(!area)continue;
   if(![off+stride,off+2*stride].every(q=>dentroMonumento(vista.getFloat32(q,true),vista.getFloat32(q+8,true),area.anel,area.m)))continue;
   // Degenerate the original triangle without changing interleaved buffer offsets or other meshes.
   for(const q of [off+stride,off+2*stride]){
    vista.setFloat32(q,x,true);vista.setFloat32(q+4,vista.getFloat32(off+4,true),true);vista.setFloat32(q+8,z,true);
   }
   removidos++;
  }
 }
 return removidos;
}

function criarMonumentos(gl,pos,col){
 const elementos=[];
 const linear=n=>{const c=n/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4};
 const cor=hex=>[16,8,0].map(bits=>linear((hex>>bits)&255));
 function geometria(){
  const dados=[];
  function tri(a,b,c,material){for(const v of [a,b,c])dados.push(...v,...material)}
  function face(a,b,c,d,material){tri(a,b,c,material);tri(a,c,d,material)}
  function caixa(t,x0,y0,z0,x1,y1,z1,material){
   const p=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]].map(t);
   for(const [a,b,c,d] of [[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]])face(p[a],p[b],p[c],p[d],material);
  }
  return {dados,tri,face,caixa};
 }
 function enviar(malha,x,z,raio){
  const buffer=gl.createBuffer();
  if(!buffer)throw Error('Falha ao criar a malha do monumento.');
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(malha.dados),gl.STATIC_DRAW);
  elementos.push({buffer,n:malha.dados.length/6,x,z,raio});
 }
 const palacio=geometria(),origem=contornoPalacio[3],fim=contornoPalacio[2];
 const w=Math.hypot(fim[0]-origem[0],fim[1]-origem[1]),d=15.45;
 const ux=(fim[0]-origem[0])/w,uz=(fim[1]-origem[1])/w;
 const t=([u,y,v])=>[origem[0]+u*ux+v*uz,y,origem[1]+u*uz-v*ux];
 const metal=cor(0xe4ac40),dourado=cor(0xf7cb63),parede=cor(0xe9b24c),sombra=cor(0xaf6e28);
 const escuro=cor(0x42413a),vidro=cor(0x465b56),pedra=cor(0xb39c81),telha=cor(0x494d49);
 const box=(...args)=>palacio.caixa(t,...args);
 box(0,.14,0,w,.44,d,pedra);
 box(1.75,.44,2.4,w-1.75,8.75,d-1.7,parede);
 for(const y of [4.1,8.05]){
  box(.18,y,.36,w-.18,y+.22,d-.15,dourado);
  box(1.56,y+.23,2.32,w-1.56,y+.42,d-1.63,sombra);
 }
 for(let i=0;i<9;i++){
  const x=.72+i*(w-1.44)/8;
  for(const z of [.62,d-.59])box(x-.10,.43,z-.10,x+.10,8.14,z+.10,metal);
  if(i<8){
   const vao=(w-1.44)/8;
   const janela=x+vao/2;
   for(const z of [.62,d-.59])for(const base of [3.51,7.63]){
    // Arcos delgados sob o varandim e a cornija do ferro.
    for(let j=0;j<8;j++){
     const a=j/8,b=(j+1)/8;
     const y0=base+.53*Math.sin(Math.PI*a),y1=base+.53*Math.sin(Math.PI*b);
     palacio.face(t([x+vao*a,y0,z]),t([x+vao*b,y1,z]),
      t([x+vao*b,y1+.085,z]),t([x+vao*a,y0+.085,z]),dourado);
    }
   }
   for(const y of [1.32,5.14]){
    for(const z of [2.4,d-1.7]){
     box(janela-.70,y-.12,z-.04,janela+.70,y+2.03,z+.04,dourado);
     box(janela-.56,y,z-.065,janela+.56,y+1.9,z+.065,vidro);
     box(janela-.042,y,z-.079,janela+.042,y+1.9,z+.079,metal);
    }
   }
  }
 }
 function grade(tGrade,largura,apartir){
  for(const y of [4.44,5.35])palacio.caixa(tGrade,apartir,y,-.04,largura,y+.075,.04,metal);
  for(let x=apartir+.14;x<largura;x+=.29){
   palacio.caixa(tGrade,x-.027,4.46,-.028,x+.027,5.38,.028,dourado);
   palacio.face(tGrade([x,4.6,-.04]),tGrade([x+.10,4.9,-.04]),tGrade([x,5.2,-.04]),tGrade([x-.10,4.9,-.04]),metal);
  }
 }
 for(const v of [.55,d-.55])grade(([x,y,z])=>t([x,y,v+z]),w-.65,.65);
 for(const x of [.65,w-.65]){
  grade(([v,y,z])=>t([x+z,y,v]),d-.55,.55);
  for(let v=2.7;v<d-2;v+=3.4){
   box(x-.115,.42,v-.115,x+.115,8.1,v+.115,metal);
   const lado=x<1?1.75:w-1.75;
   for(const y of [1.45,5.3])box(lado-.045,y,v-.65,lado+.045,y+1.8,v+.65,escuro);
  }
 }
 box(w/2-1.35,.44,.17,w/2+1.35,4.36,2.35,pedra);
 for(const lado of [-1,1]){
  for(let i=0;i<23;i++){
   const a=w/2+lado*(1.34+.296*i),b=a+lado*.30,y=4.34-i*.169;
   box(Math.min(a,b),.25,.25,Math.max(a,b),y,1.58,pedra);
   box(Math.min(a,b),y,.21,Math.max(a,b),y+.055,1.63,dourado);
   if(i%3===0)box(a-.04,y,.22,a+.04,y+.81,.30,metal);
   const altura=y+.81;
   palacio.face(t([a,altura,.19]),t([b,altura-.17,.19]),t([b,altura-.23,.19]),t([a,altura-.06,.19]),metal);
  }
 }
 const cumeeira1=t([3.2,10.94,d*.52]),cumeeira2=t([w-3.2,10.94,d*.52]);
 const beiral=[[0,8.79,0],[w,8.79,0],[w,8.79,d],[0,8.79,d]].map(t);
 palacio.face(beiral[0],beiral[1],cumeeira2,cumeeira1,telha);
 palacio.tri(beiral[1],beiral[2],cumeeira2,telha);
 palacio.face(beiral[2],beiral[3],cumeeira1,cumeeira2,telha);
 palacio.tri(beiral[3],beiral[0],cumeeira1,telha);
 box(-.05,8.69,-.04,w+.05,8.85,d+.04,metal);
 const fachada=t([w/2,0,0]);enviar(palacio,fachada[0],fachada[2],430);

 const forte=geometria(),muros=[];
 const calcario=[cor(0xd8c6a9),cor(0xcbb797),cor(0xdfceb3)],rodape=cor(0xa58c6d);
 const capitel=cor(0xe4d6be),telhado=cor(0x905044),pateo=cor(0xb9a78b),terra=cor(0xa69374);
 const centro=[-814,-95];
 function muralha(a,b,i,y=0,topo=7.8){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
  const dentro=dentroMonumento((a[0]+b[0])/2+nx*.8,(a[1]+b[1])/2+nz*.8,contornoFortaleza)?1:-1;
  const q=(p,h,inset=0)=>[p[0]+nx*inset*dentro,h,p[1]+nz*inset*dentro];
  forte.face(q(a,y),q(b,y),q(b,Math.max(y,2.5),.44),q(a,Math.max(y,2.5),.44),rodape);
  forte.face(q(a,Math.max(y,2.5),.44),q(b,Math.max(y,2.5),.44),q(b,topo,.92),q(a,topo,.92),calcario[i%3]);
  forte.face(q(b,y,1.9),q(a,y,1.9),q(a,topo,1.9),q(b,topo,1.9),calcario[(i+1)%3]);
  forte.face(q(a,topo,.78),q(b,topo,.78),q(b,topo,2.05),q(a,topo,2.05),capitel);
  forte.face(q(a,topo-.25,.78),q(b,topo-.25,.78),q(b,topo,.78),q(a,topo,.78),capitel);
  if(!y)muros.push([a,b]);
 }
 for(let i=0;i<contornoFortaleza.length;i++){
  const a=contornoFortaleza[i],b=contornoFortaleza[(i+1)%contornoFortaleza.length];
  if(i!==18){muralha(a,b,i);continue}
  const interp=f=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
  muralha(a,interp(.42),i);muralha(interp(.58),b,i);
  for(let j=0;j<12;j++){
   const f=.42+j*.16/12,g=f+.16/12;
   const arco=3.1+1.45*Math.sin(Math.PI*(j+.5)/12);
   muralha(interp(f),interp(g),i,arco,7.8);
  }
  for(const f of [.418,.582]){
   const [x,z]=interp(f);
   forte.caixa(p=>p,x-.42,.15,z-.64,x+.42,5.2,z+.34,capitel);
  }
 }
 function volume(x,z,w,d,h){
  forte.caixa(p=>p,x,.18,z,x+w,h,z+d,capitel);
  const a=[x-.35,h,z-.35],b=[x+w+.35,h,z-.35],c=[x+w+.35,h,z+d+.35],e=[x-.35,h,z+d+.35];
  const d1=[x+w*.15,h+2.6,z+d*.52],d2=[x+w*.85,h+2.6,z+d*.52];
  forte.face(a,b,d2,d1,telhado);forte.tri(b,c,d2,telhado);forte.face(c,e,d1,d2,telhado);forte.tri(e,a,d1,telhado);
 }
 const edificiosFortaleza=[[-855,-143,37,12,6.1],[-796,-125,29,12,6.1],[-824,-88,15,34,6.3]];
 for(const e of edificiosFortaleza)volume(...e);
 for(const [x,z,w,d,material] of [[-805,-110,36,89,pateo],[-857,-151,44,55,terra],[-803,-21,32,19,pateo]]){
  forte.face([x,.23,z],[x+w,.23,z],[x+w,.23,z+d],[x,.23,z+d],material);
 }
 enviar(forte,...centro,580);
 function altura(x,z,margem=0){
  if(x>545&&x<588&&z>390&&z<430&&dentroMonumento(x,z,contornoPalacio,margem))return 11;
  if(x< -715&&x> -913&&z> -227&&z<33){
   if(muros.some(([a,b])=>distArestaMonumento(x,z,a,b)<1.9+margem))return 7.8;
   for(const [a,b,w,d,h] of edificiosFortaleza)
    if(x>a-margem&&x<a+w+margem&&z>b-margem&&z<b+d+margem)return h+2.6;
  }
  return 0;
 }
 function desenhar(x,z){
  for(const m of elementos){
   if(Math.hypot(x-m.x,z-m.z)>m.raio)continue;
   gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
   gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
   gl.drawArrays(gl.TRIANGLES,0,m.n);
  }
 }
 return {altura,desenhar};
}
