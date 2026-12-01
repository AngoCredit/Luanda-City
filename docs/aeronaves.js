// A passagem fixa a trajetória no mundo quando começa. A câmara pode afastar-se livremente.
function criarTrafegoAereo(gl,pos,col){
 const buffer=gl.createBuffer(),voos=[];
 let tempo=0,proximoAviao=6,proximaRonda=32;
 function iniciar(tipo,x,z,yaw){
  const heli=tipo==='heli',lado=Math.random()<.5?-1:1;
  const rumo=yaw+Math.PI,distancia=heli?285:780;
  voos.push({tipo,x:x+Math.sin(rumo)*distancia,z:z+Math.cos(rumo)*distancia,
   rumo,lado,idade:0,duracao:heli?88:37})
 }
 function passo(dt,x,z,yaw){
  tempo+=dt;
  if(configuracaoCidade.mundo.avioes&&tempo>=proximoAviao){iniciar('aviao',x,z,yaw);proximoAviao=tempo+105+Math.random()*65}
  if(configuracaoCidade.mundo.helicoptero&&tempo>=proximaRonda){iniciar('heli',x,z,yaw);proximaRonda=tempo+180+Math.random()*135}
  for(let i=voos.length-1;i>=0;i--){voos[i].idade+=dt;if(voos[i].idade>=voos[i].duracao)voos.splice(i,1)}
 }
 const branco=[.82,.85,.82],azul=[.022,.08,.19],vidro=[.026,.092,.13],preto=[.023,.028,.034],ouro=[.87,.57,.10];
 function desenhar(){
  if(!voos.length)return;
  const verts=[];
  for(const v of voos){
   const heli=v.tipo==='heli',t=v.idade;
   const orbita=Math.max(0,Math.min(54,t-17)),a=orbita*.118*v.lado;
   const tangente=t-17-orbita;
   const u=heli?160*(Math.sin(a)+tangente*.118*v.lado*Math.cos(a)):v.lado*(t-v.duracao/2)*67;
   const d=heli?100*(Math.cos(a)-tangente*.118*v.lado*Math.sin(a)):t*4;
   const rumo=v.rumo+(heli?Math.atan2(160*Math.cos(a)*v.lado,-100*Math.sin(a)*v.lado):Math.atan2(v.lado*67,4));
   const cx=v.x+Math.cos(v.rumo)*u+Math.sin(v.rumo)*d,cz=v.z-Math.sin(v.rumo)*u+Math.cos(v.rumo)*d;
   const cy=heli?77+4*Math.sin(t*.23):180+t*.55;
   const c=Math.cos(rumo),s=Math.sin(rumo);
   function vert([x,y,z],cor){verts.push(cx+x*c+z*s,cy+y,cz-x*s+z*c,...cor)}
   function tri(a,b,c,cor){vert(a,cor);vert(b,cor);vert(c,cor)}
   function quad(a,b,c,d,cor){tri(a,b,c,cor);tri(a,c,d,cor)}
   function corpo(secoes,cor,offset=0){
    const anel=([z,w,h,y],i)=>[offset+w*Math.cos(i*Math.PI/6),y+h*Math.sin(i*Math.PI/6),z];
    for(let n=1;n<secoes.length;n++)for(let i=0;i<12;i++)
     quad(anel(secoes[n-1],i),anel(secoes[n-1],i+1),anel(secoes[n],i+1),anel(secoes[n],i),cor(n,i))
   }
   function luz(x,y,z,cor){
    const r=heli?.22:.50;
    for(const dy of [-r,r]){tri([x-r,y,z],[x,y+dy,z+r],[x+r,y,z],cor);tri([x-r,y,z],[x,y+dy,z-r],[x+r,y,z],cor)}
   }
   if(!heli){
    corpo([[-17,0,0,1.3],[-13,1.1,1.2,.65],[-8,1.8,1.85,0],[10,1.8,1.85,0],[13,1.55,1.55,0],[16,.9,.8,-.25],[17,0,0,-.3]],(n,i)=>n===5&&i<6?vidro:i===0||i===5?azul:branco);
    for(const l of [-1,1]){
     quad([l,-.4,3],[l*17,.55,-5],[l*17,.62,-6.6],[l,-.4,-3.6],branco);
     quad([l*1.1,1,-11],[l*6.4,1.6,-14],[l*6.2,1.6,-15.4],[l,1,-14],branco);
     corpo([[-2,.1,.1,-1.7],[-1,.78,.8,-1.7],[2.5,.84,.86,-1.6],[2.55,0,0,-1.6]],n=>n===3?preto:azul,l*6);
     luz(l*17,.65,-6,l<0?[1,.01,.01]:[.02,1,.12])
    }
    quad([0,1,-9],[0,6.7,-14],[0,6.7,-15.6],[0,1,-15],azul)
   }else{
    corpo([[-7,.08,.13,1.15],[-2.2,.35,.4,.7],[-1.8,1.12,1.05,0],[1.2,1.30,1.30,0],[2.7,.96,.96,-.12],[3.3,0,0,-.28]],(n,i)=>n>=4&&i<6?vidro:i===0||i===5?ouro:i<6?branco:azul);
    quad([0,1,-6],[0,2.6,-7.2],[0,2.6,-7.6],[0,.6,-7.1],azul);
    for(const l of [-1,1]){
     quad([l*.82,-.6,1],[l*1.23,-1.4,1],[l*1.23,-1.4,1.22],[l*.82,-.6,1.22],preto);
     quad([l*1.15,-1.43,-2],[l*1.32,-1.43,-2],[l*1.32,-1.43,2.3],[l*1.15,-1.43,2.3],preto);
     luz(l*1.22,.55,0,l<0?[1,.01,.01]:[.01,1,.12])
    }
    corpo([[-.17,.16,.34,1.47],[.17,.16,.34,1.47]],()=>preto);
    for(let i=0;i<4;i++){const ang=t*29+i*Math.PI/2,cs=Math.cos(ang),sn=Math.sin(ang);
     quad([0,1.71,0],[6.4*cs,1.71,6.4*sn],[6.4*cs-.25*sn,1.71,6.4*sn+.25*cs],[-.25*sn,1.71,.25*cs],preto)}
    const h=t*36,ry=Math.cos(h),rz=Math.sin(h);
    quad([.16,1.4-ry,-6.8-rz],[.16,1.4+ry,-6.8+rz],[.16,1.4+ry-.16*rz,-6.8+rz+.16*ry],[.16,1.4-ry-.16*rz,-6.8-rz+.16*ry],preto);
    if(t%1.3<.5)luz(0,1.33,1.1,[.02,.16,1])
   }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,verts.length/6)
 }
 return {passo,desenhar}
}
