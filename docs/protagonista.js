async function carregarProtagonistaV1(gl,programa,pos){
 const [res,foto,pegas]=await Promise.all([
  fetch('modelos/protagonista-luanda.bin'),
  (async()=>{const img=new Image();img.src='modelos/protagonista-luanda.jpg';await img.decode();return img})(),fetch("modelos/pegas-luanda.json").then(r=>r.json())
 ]);
 if(!res.ok)throw Error('Protagonista de Luanda indisponível');
 const bytes=await res.arrayBuffer(),[vertices,indices,amostras]=new Uint32Array(bytes,0,3);
 const uvOffset=12,frameOffset=uvOffset+vertices*8,frameSize=vertices*6;
 const total=14*amostras;
 if(!vertices||!amostras||pegas.length!==total||frameOffset+total*frameSize+indices*2!==bytes.byteLength)
  throw Error('Pacote de animações do protagonista inválido');
 function buffer(tipo,dados){
  const b=gl.createBuffer();gl.bindBuffer(tipo,b);gl.bufferData(tipo,dados,gl.STATIC_DRAW);return b
 }
 const geometria=buffer(gl.ARRAY_BUFFER,new Uint8Array(bytes));
 const faces=buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(bytes,frameOffset+14*amostras*frameSize,indices));
 const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,foto);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.activeTexture(gl.TEXTURE0);
 const cor=gl.getAttribLocation(programa,'col');
 const altura=gl.getUniformLocation(programa,'alturaModelo');
 const textura=gl.getUniformLocation(programa,'roupa');gl.uniform1i(textura,1);
 const ativo=gl.getUniformLocation(programa,'v1Ativo'),mistura=gl.getUniformLocation(programa,'v1Mistura'),pose=gl.getUniformLocation(programa,'poseModelo');
 const destino=gl.getAttribLocation(programa,'v1Proximo'),uv=gl.getAttribLocation(programa,'v1UV');
 const anteriorA=gl.getAttribLocation(programa,'v1AnteriorA'),anteriorB=gl.getAttribLocation(programa,'v1AnteriorB');
 const transicao=gl.getUniformLocation(programa,'v1Transicao');
 const principal={geometria,frameOffset,pegas};
 let capoeira=null,pedidoCapoeira=null;
 function carregarCapoeira(){
  pedidoCapoeira??=(async()=>{
   const resposta=await fetch('modelos/capoeira-luanda.bin');
   if(!resposta.ok)throw Error('Animação de capoeira indisponível');
   const dados=await resposta.arrayBuffer();
   if(dados.byteLength<12)throw Error('Animação de capoeira inválida');
   const cabecalho=new DataView(dados),quadros=cabecalho.getUint32(4,true),duracao=cabecalho.getFloat32(8,true);
   if(cabecalho.getUint32(0,true)!==vertices||quadros<2||!Number.isFinite(duracao)||duracao<=0||dados.byteLength!==12+quadros*frameSize)
    throw Error('A animação não corresponde ao protagonista');
   capoeira={geometria:buffer(gl.ARRAY_BUFFER,new Uint8Array(dados)),frameOffset:12,quadros,duracao};
   return duracao;
  })().catch(erro=>{pedidoCapoeira=null;throw erro});
  return pedidoCapoeira;
 }
 let ultimo=null,anterior=null,inicio=0;
 function desenhar(p,fase,amplitude,corrida,tempo,acenar=false,acoes=null){
  let clip=amplitude<.08?0:corrida?2:1,periodo=clip?fase/(2*Math.PI):tempo/3;
  if(acoes?.salto>=0){clip=6;periodo=Math.min(.999,acoes.salto/1.65)}
  else if(acoes?.agachado){clip=amplitude<.08?4:5;periodo=clip===4?tempo/3:fase/(2*Math.PI)}
  else if(acoes?.aceno>=0||acenar){clip=3;periodo=acoes?.aceno>=0?acoes.aceno/3.8:tempo/3.8}
  if(acoes?.carga){clip=amplitude<.08?8:9;periodo=clip===8?tempo/3:fase/(2*Math.PI)}
  if(acoes?.nado){clip=13;periodo=tempo/1.8}
  const gesto=acoes?.pega;
  if(gesto){clip=gesto.de;periodo=0}
  const danca=capoeira&&acoes?.capoeira>=0&&!acoes.carga&&!acoes.nado&&!gesto;
  const pacote=danca?capoeira:principal,quadros=danca?capoeira.quadros:amostras;
  const progresso=danca?Math.min(1,acoes.capoeira/capoeira.duracao)*(quadros-1):((periodo%1+1)%1)*quadros;
  const i=Math.floor(progresso),j=danca?Math.min(i+1,quadros-1):(i+1)%quadros;
  const base=pacote.frameOffset+(danca?0:clip*amostras*frameSize);
  const amostra={clip:danca?'Capoeira':clip,pacote,a:base+i*frameSize,b:base+j*frameSize,t:progresso-i},agora=performance.now();
  if(ultimo&&ultimo.clip!==clip){anterior=ultimo;inicio=agora}
  ultimo=amostra;
  const peso=Math.min(1,(agora-inicio)/([4,5].includes(amostra.clip)||[4,5].includes(anterior?.clip)?230:160));
  if(peso===1)anterior=null;
  let origem=anterior||amostra,alvo=amostra,blend=anterior?peso*peso*(3-2*peso):1;
  if(gesto){
   const offset=frameOffset+gesto.para*amostras*frameSize;
   alvo={pacote:principal,a:offset,b:offset,t:0};origem=amostra;blend=gesto.peso;ultimo=alvo;ultimo.clip=gesto.para
  }
  function pega(frame,k){
   if(!frame.pacote.pegas)return 0;
   const a=frame.pacote.pegas[(frame.a-frameOffset)/frameSize],b=frame.pacote.pegas[(frame.b-frameOffset)/frameSize];
   return a[k]+(b[k]-a[k])*frame.t
  }
  const mao=[0,1,2].map(k=>pega(origem,k)*(1-blend)+pega(alvo,k)*blend);
  gl.uniform1f(altura,p.y||0);
  gl.uniform2f(transicao,origem.t,blend);
  gl.uniform1f(ativo,1);gl.uniform1f(mistura,alvo.t);
  gl.uniform4f(pose,p.x,p.z,Math.cos(p.angle),Math.sin(p.angle));
  gl.bindBuffer(gl.ARRAY_BUFFER,alvo.pacote.geometria);gl.vertexAttribPointer(pos,3,gl.SHORT,false,6,alvo.a);
  gl.bindBuffer(gl.ARRAY_BUFFER,origem.pacote.geometria);
  gl.enableVertexAttribArray(anteriorA);gl.vertexAttribPointer(anteriorA,3,gl.SHORT,false,6,origem.a);
  gl.enableVertexAttribArray(anteriorB);gl.vertexAttribPointer(anteriorB,3,gl.SHORT,false,6,origem.b);
  gl.bindBuffer(gl.ARRAY_BUFFER,alvo.pacote.geometria);
  gl.disableVertexAttribArray(cor);gl.enableVertexAttribArray(destino);gl.vertexAttribPointer(destino,3,gl.SHORT,false,6,alvo.b);
  gl.bindBuffer(gl.ARRAY_BUFFER,geometria);
  gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,8,uvOffset);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,faces);gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
  gl.disableVertexAttribArray(anteriorA);gl.disableVertexAttribArray(anteriorB);gl.enableVertexAttribArray(cor);gl.disableVertexAttribArray(destino);gl.disableVertexAttribArray(uv);gl.uniform1f(ativo,0);gl.uniform1f(altura,0);return mao
 }
 return Object.assign(desenhar,{carregarCapoeira})
}
