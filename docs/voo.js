const altitudeVistaCidade=20000;
const tetoVoo=80000;

function velocidadeAterragem(alturaLivre){
 return Math.max(3,Math.min(7500,alturaLivre*.5));
}

function movimentoVoo(dx,dz,referencia,altitude,dt){
 const velocidade=(26+Math.min(420,altitude*.046))*dt/Math.max(1,Math.hypot(dx,dz));
 const c=Math.cos(referencia),s=Math.sin(referencia);
 return {x:(dx*c+dz*s)*velocidade,z:(dz*c-dx*s)*velocidade}
}

function criarPanoramaVoo(gl,prog,pos,col,[o,n,l,s]){
 const modo=gl.getUniformLocation(prog,'letreiro');
 const vertices=new Float32Array([
  o,-.48,n,0,0,0, l,-.48,n,1,0,0, l,-.48,s,1,1,0,
  o,-.48,n,0,0,0, l,-.48,s,1,1,0, o,-.48,s,0,1,0
 ]);
 let textura=null,buffer=null,carregando=false,proximaTentativa=0;
 function carregar(){
  if(textura||carregando||performance.now()<proximaTentativa)return;
  carregando=true;
  const imagem=new Image();
  imagem.onload=()=>{
   textura=gl.createTexture();buffer=gl.createBuffer();
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,textura);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,imagem);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.activeTexture(gl.TEXTURE0);
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
   carregando=false;
  };
  imagem.onerror=()=>{carregando=false;proximaTentativa=performance.now()+8000};
  imagem.src='regiao/panorama.png';
 }
 function desenhar(){
  if(!textura)return;
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,textura);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
  gl.uniform1f(modo,1);gl.drawArrays(gl.TRIANGLES,0,6);gl.uniform1f(modo,0);
  gl.activeTexture(gl.TEXTURE0);
 }
 return {carregar,desenhar,get pronta(){return !!textura}};
}
