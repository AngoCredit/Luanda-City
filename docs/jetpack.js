function criarJetpackVoo(gl,loc,pos,col){
 const pose=loc('poseModelo'),altura=loc('alturaModelo'),modo=loc('jetpackVoo'),luz=loc('emissivo');
 let malha=null,carregando=false,repetirEm=0;
 async function carregar(){
  if(malha||carregando||performance.now()<repetirEm)return;
  carregando=true;
  try{
   const resposta=await fetch('jetpack-luanda.bin');
   if(!resposta.ok)throw Error('Jetpack indisponível.');
   const bytes=await resposta.arrayBuffer(),header=new DataView(bytes);
   const corpo=header.getUint32(0,true),chamas=header.getUint32(4,true);
   if(!corpo||!chamas||corpo%3||chamas%3||8+(corpo+chamas)*24!==bytes.byteLength)
    throw Error('Malha do jetpack inválida.');
   const buffer=gl.createBuffer();
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes,8),gl.STATIC_DRAW);
   malha={buffer,corpo,chamas};
  }catch{repetirEm=performance.now()+8000}
  finally{carregando=false}
 }
 function desenhar(p,t,potencia=0){
  if(!malha){void carregar();return}
  const {buffer,corpo,chamas}=malha;
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
  gl.uniform4f(pose,p.x,p.z,Math.cos(p.angle),Math.sin(p.angle));
  gl.uniform1f(altura,p.y);
  gl.uniform2f(modo,1,1);
  gl.drawArrays(gl.TRIANGLES,0,corpo);
  gl.uniform2f(modo,1,.71+potencia*.43+.16*Math.sin(t*.023)+.12*Math.sin(t*.059));
  gl.uniform1f(luz,1.35);
  gl.drawArrays(gl.TRIANGLES,corpo,chamas);
  gl.uniform1f(luz,0);
  gl.uniform2f(modo,0,1);
 }
 return {carregar,desenhar,get pronta(){return !!malha}};
}
