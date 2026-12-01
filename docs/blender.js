async function carregarModelosBlender(gl,programa,pos,col){
 const pesos=gl.getAttribLocation(programa,'juntas');
 const paleta=gl.getUniformLocation(programa,'ossos[0]'),ativo=gl.getUniformLocation(programa,'articulado');
 const rolagem=gl.getUniformLocation(programa,'rolagem'),abertura=gl.getUniformLocation(programa,'abertura');
 const altura=gl.getUniformLocation(programa,'alturaModelo');
 const pose=gl.getUniformLocation(programa,'poseModelo');
 async function ler(nome){
  const res=await fetch('modelos/'+nome+'.bin');if(!res.ok)throw Error('Modelo indisponível: '+nome);
  const bytes=await res.arrayBuffer(),[vertices,indices,ossos,fases]=new Uint32Array(bytes,0,4);
  const inicio=16+vertices*20,comprimento=ossos*16;
  const matrizes=new Float32Array(bytes,inicio,comprimento*fases);
  const vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes,16,vertices*20),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(bytes,inicio+matrizes.byteLength,indices),gl.STATIC_DRAW);
  const mistura=new Float32Array(comprimento);
  return function desenhar(p,fase,intensidade){
   const periodo=fases-1,ciclo=((fase/(2*Math.PI)%1+1)%1)*periodo;
   const a=(1+Math.floor(ciclo))*comprimento,b=(1+(Math.floor(ciclo)+1)%periodo)*comprimento,t=ciclo%1;
   for(let i=0;i<comprimento;i++){
    const animada=matrizes[a+i]+(matrizes[b+i]-matrizes[a+i])*t;
    mistura[i]=matrizes[i]+(animada-matrizes[i])*intensidade
   }
   gl.uniform1f(rolagem,p.rolagem||0);gl.uniform2f(abertura,p.tampa||0,p.porta||0);gl.uniform1f(altura,p.elevacao||p.y||0);gl.uniformMatrix4fv(paleta,false,mistura);gl.uniform1f(ativo,1);gl.uniform4f(pose,p.x,p.z,Math.cos(p.angle),Math.sin(p.angle));
   gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(col,3,gl.UNSIGNED_BYTE,true,20,12);
   gl.enableVertexAttribArray(pesos);gl.vertexAttribPointer(pesos,3,gl.UNSIGNED_BYTE,false,20,16);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
   gl.disableVertexAttribArray(pesos);gl.uniform1f(ativo,0);gl.uniform1f(altura,0);gl.uniform1f(rolagem,0);gl.uniform2f(abertura,0,0)
  }
 }
 const [morador,sedan,taxi]=await Promise.all([
  carregarProtagonistaV1(gl,programa,pos).catch(()=>ler('morador')),
  ler('sedan'),
  ler('taxi-hiace')
 ]);
 return {morador,sedan,taxi}
}
