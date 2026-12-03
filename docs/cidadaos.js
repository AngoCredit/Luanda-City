async function carregarCidadaos(gl,programa,pos,col){
 const textura=new Image();
 textura.src='modelos/cidadaos-luanda.jpg';
 const [resposta]=await Promise.all([fetch('modelos/cidadaos-luanda-v2.bin'),textura.decode()]);
 if(!resposta.ok)throw Error('Pacote de cidadãos indisponível');
 const bytes=await resposta.arrayBuffer();
 if(bytes.byteLength<12)throw Error('Pacote de cidadãos inválido');
 const vista=new DataView(bytes),quantidade=vista.getUint32(0,true),parado=vista.getUint32(4,true),andar=vista.getUint32(8,true);
 if(!quantidade||parado<2||andar<2)throw Error('Pacote de cidadãos vazio');
 const figuras=[];
 let inicio=12,totalIndices=0;
 for(let i=0;i<quantidade;i++){
  if(inicio+8>bytes.byteLength)throw Error('Falta uma figura no pacote de cidadãos');
  const vertices=vista.getUint32(inicio,true),indices=vista.getUint32(inicio+4,true);
  const uv=inicio+8,piso=uv+vertices*8,passo=vertices*6,faces=piso+(parado+andar)*passo;
  if(!vertices||!indices||faces+indices*2>bytes.byteLength)throw Error('Figura de cidadão inválida');
  figuras.push({uv,piso,passo,indices,faces,indiceInicio:totalIndices*2});
  totalIndices+=indices;
  inicio=Math.ceil((faces+indices*2)/4)*4;
 }
 if(inicio!==bytes.byteLength)throw Error('Dimensão do pacote de cidadãos inválida');
 const faces=new Uint16Array(totalIndices);
 for(const f of figuras)faces.set(new Uint16Array(bytes,f.faces,f.indices),f.indiceInicio/2);
 const vbo=gl.createBuffer(),ibo=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
 gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW);
 gl.activeTexture(gl.TEXTURE4);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,textura);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.activeTexture(gl.TEXTURE0);
 const localizar=nome=>gl.getUniformLocation(programa,nome);
 const ativo=localizar('v1Ativo'),mistura=localizar('v1Mistura'),corpo=localizar('poseModelo');
 const roupa=localizar('roupa'),altura=localizar('alturaModelo'),postura=localizar('posturaNpc');
 const destino=gl.getAttribLocation(programa,'v1Proximo'),uv=gl.getAttribLocation(programa,'v1UV');
 return function desenhar(p,passada,variante,movendo){
  const f=figuras[Math.abs(variante)%figuras.length];
  const comprimento=movendo?andar:parado,inicio=movendo?parado:0;
  const fase=p.caida>1?0:movendo?passada/(2*Math.PI):performance.now()*.00033+variante*.38197;
  const ciclo=(fase-Math.floor(fase))*comprimento;
  const quadro=Math.floor(ciclo),a=inicio+quadro,b=inicio+(quadro+1)%comprimento;
  gl.uniform1i(roupa,4);
  gl.uniform1f(ativo,2);
  gl.uniform1f(mistura,ciclo%1);
  gl.uniform1f(postura,p.caida||0);gl.uniform1f(altura,p.caida>1?.07:p.y||0);
  gl.uniform4f(corpo,p.x,p.z,Math.cos(p.angle),Math.sin(p.angle));
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.vertexAttribPointer(pos,3,gl.SHORT,false,6,f.piso+a*f.passo);
  gl.disableVertexAttribArray(col);
  gl.enableVertexAttribArray(destino);
  gl.vertexAttribPointer(destino,3,gl.SHORT,false,6,f.piso+b*f.passo);
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv,2,gl.FLOAT,false,8,f.uv);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
  gl.drawElements(gl.TRIANGLES,f.indices,gl.UNSIGNED_SHORT,f.indiceInicio);
  gl.disableVertexAttribArray(uv);
  gl.disableVertexAttribArray(destino);
  gl.enableVertexAttribArray(col);
  gl.uniform1f(ativo,0);
  gl.uniform1f(altura,0);gl.uniform1f(postura,0);
  gl.uniform1i(roupa,1);
  return true
 }
}
