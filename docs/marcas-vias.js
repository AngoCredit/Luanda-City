function criarMarcasVias(gl,pos,col,gps,pertoDaMarginal){
 const buffer=gl.createBuffer(),grade=120;let celula='',quantidade=0;
 function redesenhar(x,z){
  const i=Math.floor(x/grade),j=Math.floor(z/grade),chave=i+':'+j;
  if(chave===celula)return;
  celula=chave;
  const dados=[],cor=[.80,.75,.59],reflector=[.91,.73,.36],visitados=new Set();
  for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++)for(const r of gps.viasPrincipais(a,b)){
   if(visitados.has(r))continue;
   visitados.add(r);
   const [ax,az,bx,bz,bifurca]=r,dx=bx-ax,dz=bz-az,d=Math.hypot(dx,dz);
   if(d<9)continue;
   const ux=dx/d,uz=dz/d;
   const meio=((i+.5)*grade-ax)*ux+((j+.5)*grade-az)*uz;
   const primeiro=Math.max(2,Math.ceil((meio-295)/10)*10),ultimo=Math.min(d-2,meio+295);
   function pintar(comp,lado,largura,comprimento,cor,y){
    const px=ax+ux*comp+uz*lado,pz=az+uz*comp-ux*lado;
    if(pertoDaMarginal(px,pz))return;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
     dados.push(px+a*largura*uz+b*comprimento*ux,y,pz-a*largura*ux+b*comprimento*uz,...cor);
    }
   }
   for(let comp=primeiro;comp<ultimo;comp+=10){
    pintar(comp,0,.065,1.52,cor,.235);
    pintar(comp+3,0,.055,.10,reflector,.405);
   }
   if(bifurca&&d>21&&Math.abs(meio)<270){
    for(let lado=-2.3;lado<=2.4;lado+=.56)pintar(4.3,lado,.17,1.04,cor,.235);
   }
  }
  quantidade=dados.length/6;
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dados),gl.STATIC_DRAW);
 }
 return function desenhar(x,z,h){
  if(h>235)return;
  redesenhar(x,z);
  if(!quantidade)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,quantidade);
 }
}
