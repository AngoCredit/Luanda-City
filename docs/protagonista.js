async function carregarProtagonistaV1(gl,programa,pos){
 const respostaManifesto=await fetch('modelos/protagonista-manifesto.json',{cache:'no-cache'});
 if(!respostaManifesto.ok)throw Error('Manifesto do protagonista indisponível');
 const manifesto=await respostaManifesto.json();
 function recurso(nome){
  const ficheiro=manifesto.recursos?.[nome]?.ficheiro;
  if(typeof ficheiro!=='string'||!/^[a-z-]+\.[0-9a-f]{16}\.(bin|json)$/.test(ficheiro))
   throw Error('Recurso inválido no manifesto do protagonista: '+nome);
  return fetch('modelos/protagonista-versoes/'+ficheiro);
 }
 const [res,foto,pegas,vestuario,ancoras]=await Promise.all([
  recurso('protagonista-luanda.bin'),
  (async()=>{const img=new Image();img.src='modelos/protagonista-luanda.jpg';await img.decode();return img})(),recurso('pegas-luanda.json').then(r=>r.json()),
  fetch("modelos/vestuario-luanda.bin").then(r=>r.arrayBuffer()).catch(()=>null),
  fetch("modelos/acessorios-luanda.json?revisao=2").then(r=>r.json()).catch(()=>null)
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
 const altura=gl.getUniformLocation(programa,'alturaModelo'),postura=gl.getUniformLocation(programa,'posturaNpc');
 const textura=gl.getUniformLocation(programa,'roupa');gl.uniform1i(textura,1);
 const mapaNormal=gl.getUniformLocation(programa,'normalProtagonista');
 const relevo=gl.getUniformLocation(programa,'relevoProtagonista');
 let relevoDisponivel=false;
 if(mapaNormal!==null){
  gl.uniform1i(mapaNormal,7);
  const normal=new Image();normal.src='modelos/protagonista-luanda-normal.jpg';
  void normal.decode().then(()=>{
   gl.activeTexture(gl.TEXTURE7);
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,normal);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   if(Number.isInteger(Math.log2(normal.width))&&Number.isInteger(Math.log2(normal.height))){
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   }
   gl.activeTexture(gl.TEXTURE0);
   relevoDisponivel=true;
  }).catch(erro=>console.warn('Mapa de normais do protagonista indisponível.',erro));
 }
 const ativo=gl.getUniformLocation(programa,'v1Ativo'),mistura=gl.getUniformLocation(programa,'v1Mistura'),pose=gl.getUniformLocation(programa,'poseModelo');
 const destino=gl.getAttribLocation(programa,'v1Proximo'),uv=gl.getAttribLocation(programa,'v1UV');
 const anteriorA=gl.getAttribLocation(programa,'v1AnteriorA'),anteriorB=gl.getAttribLocation(programa,'v1AnteriorB');
 const transicao=gl.getUniformLocation(programa,'v1Transicao');
 const principal={geometria,frameOffset,pegas,coords:new Int16Array(bytes)};
 const corCamisa=gl.getUniformLocation(programa,'tintaCamisa'),corCalcas=gl.getUniformLocation(programa,'tintaCalcas');
 const marcaRoupa=gl.getAttribLocation(programa,'marcaRoupa'),mascara=vestuario?.byteLength===vertices*2?buffer(gl.ARRAY_BUFFER,new Uint8Array(vestuario)):null;
 const aderecos=streetModels(gl,pos,cor),historico=new Map();
 const origemEquipamento=gl.getUniformLocation(programa,'origemEquipamento');
 const eixosEquipamento=gl.getUniformLocation(programa,'eixosEquipamento');
 function ponto(amostra,grupo){
  const indices=ancoras[grupo],coords=amostra.pacote.coords;
  const p=[0,0,0],a=amostra.a/2,b=amostra.b/2;
  for(const indice of indices)for(let k=0;k<3;k++){
   const j=indice*3+k;
   p[k]+=coords[a+j]+(coords[b+j]-coords[a+j])*amostra.t;
  }
  return p.map(v=>v*.001/indices.length)
 }
 let capoeira=null,soco=null,golpeFoice=null,morte=null,pedidoCapoeira=null;
 async function carregarGesto(ficheiro){
   const resposta=await recurso(ficheiro+'-luanda.bin');
   if(!resposta.ok)throw Error('Animação indisponível');
   const dados=await resposta.arrayBuffer();
   if(dados.byteLength<12)throw Error('Animação inválida');
   const cabecalho=new DataView(dados),quadros=cabecalho.getUint32(4,true),duracao=cabecalho.getFloat32(8,true);
   if(cabecalho.getUint32(0,true)!==vertices||quadros<2||!Number.isFinite(duracao)||duracao<=0||dados.byteLength!==12+quadros*frameSize)
    throw Error('A animação não corresponde ao protagonista');
   return {geometria:buffer(gl.ARRAY_BUFFER,new Uint8Array(dados)),frameOffset:12,quadros,duracao,coords:new Int16Array(dados)};
 }
 void carregarGesto('golpe').then(pacote=>{soco=pacote}).catch(e=>console.warn(e.message));
 void carregarGesto('foice-golpe').then(pacote=>{golpeFoice=pacote}).catch(e=>console.warn(e.message));
 void carregarGesto('morte').then(pacote=>{morte=pacote}).catch(e=>console.warn(e.message));
 function carregarCapoeira(){
  pedidoCapoeira??=carregarGesto('capoeira').then(pacote=>{capoeira=pacote;return pacote.duracao})
   .catch(erro=>{pedidoCapoeira=null;throw erro});
  return pedidoCapoeira;
 }
 let foice=null;
 async function carregarFoice(){
  const imagem=new Image();imagem.src='modelos/foice-luanda.jpg';
  const [resposta]=await Promise.all([fetch('modelos/foice-luanda.bin'),imagem.decode()]);
  if(!resposta.ok)throw Error('Foice indisponível');
  const dados=await resposta.arrayBuffer();
  if(dados.byteLength<8)throw Error('Malha da foice inválida');
  const [vertices,indices]=new Uint32Array(dados,0,2);
  const posicao=8+vertices*8,faces=posicao+vertices*6;
  if(!vertices||!indices||indices%3||faces+indices*2!==dados.byteLength)throw Error('Malha da foice inválida');
  const geometria=buffer(gl.ARRAY_BUFFER,new Uint8Array(dados));
  const triangulos=buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(dados,faces,indices));
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,imagem);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  foice={geometria,triangulos,posicao,indices};
 }
 void carregarFoice().catch(e=>console.warn(e.message));
 function desenharFoice(p,palma,dedos,polegar){
  const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/Math.max(.00001,n))};
  const cruzar=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const x=unit(palma.map((v,i)=>v-dedos[i]));
  const z=unit(cruzar(x,polegar.map((v,i)=>v-palma[i])));
  if(Math.hypot(...z)<.5)return;
  const y=cruzar(z,x);
  const pega=palma.map((v,i)=>v-.021*x[i]+.014*z[i]);
  // Inclina o cabo para cima e para fora do corpo na pose de repouso.
  const c=Math.cos(Math.PI/3),s=Math.sin(Math.PI/3);
  const lateral=x.map((v,i)=>v*c+y[i]*s),cabo=x.map((v,i)=>v*s-y[i]*c);
  gl.uniform3fv(origemEquipamento,pega);
  gl.uniformMatrix3fv(eixosEquipamento,false,[...lateral,...cabo,...z.map(v=>-v)]);
  gl.uniform1i(textura,5);gl.uniform1f(ativo,3);gl.uniform1f(mistura,0);
  gl.uniform1f(altura,p.y||0);gl.uniform1f(postura,p.caida||0);
  gl.bindBuffer(gl.ARRAY_BUFFER,foice.geometria);gl.vertexAttribPointer(pos,3,gl.SHORT,false,6,foice.posicao);
  gl.disableVertexAttribArray(cor);gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,8,8);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,foice.triangulos);gl.drawElements(gl.TRIANGLES,foice.indices,gl.UNSIGNED_SHORT,0);
  gl.disableVertexAttribArray(uv);gl.enableVertexAttribArray(cor);
  gl.uniform1i(textura,1);gl.uniform1f(ativo,0);gl.uniform1f(altura,0);gl.uniform1f(postura,0);
 }
 function desenhar(p,fase,amplitude,corrida,tempo,acenar=false,acoes=null,visual=null){
  const id=p.id??'local';
  if(!historico.has(id)){
   if(historico.size>=100)historico.delete([...historico.keys()].find(k=>k!=='local'));
   historico.set(id,{ultimo:null,anterior:null,inicio:0});
  }
  let {ultimo,anterior,inicio}=historico.get(id);
  let clip=amplitude<.08?0:corrida?2:1,periodo=clip?fase/(2*Math.PI):tempo/3;
  if(acoes?.salto>=0){clip=6;periodo=acoes.salto/1.65}
  else if(acoes?.agachado){clip=amplitude<.08?4:5;periodo=clip===4?tempo/3:fase/(2*Math.PI)}
  else if(acoes?.aceno>=0||acenar){clip=3;periodo=acoes?.aceno>=0?acoes.aceno/3.8:tempo/3.8}
  if(acoes?.carga){clip=amplitude<.08?8:9;periodo=clip===8?tempo/3:fase/(2*Math.PI)}
  if(acoes?.nado){clip=13;periodo=tempo/1.8}
  const gesto=acoes?.pega;
  if(gesto){clip=gesto.de;periodo=0}
  const danca=capoeira&&acoes?.capoeira>=0&&!acoes.carga&&!acoes.nado&&!gesto;
  const golpe=acoes?.soco>=0&&(acoes.arma?golpeFoice??soco:soco);
  const falecido=morte&&acoes?.morte>=0;
  const pacote=falecido?morte:golpe||(danca?capoeira:principal),especial=pacote!==principal;
  const quadros=especial?pacote.quadros:amostras;
  // Salto e aceno local terminam no último quadro disponível.
  const semRepeticao=especial||clip===6||(clip===3&&acoes?.aceno>=0);
  const progresso=especial
   ?(falecido&&acoes.morte>=duracaoMorte?1:Math.min(1,(falecido?acoes.morte:golpe?acoes.soco:acoes.capoeira)/pacote.duracao))*(quadros-1)
   :semRepeticao?Math.min(quadros-1,periodo*quadros):((periodo%1+1)%1)*quadros;
  const i=Math.floor(progresso),j=semRepeticao?Math.min(i+1,quadros-1):(i+1)%quadros;
  const base=pacote.frameOffset+(especial?0:clip*amostras*frameSize);
  const amostra={clip:falecido?'Morte':golpe?'Golpe':danca?'Capoeira':clip,pacote,a:base+i*frameSize,b:base+j*frameSize,t:progresso-i},agora=performance.now();
  if(ultimo&&ultimo.clip!==amostra.clip){anterior=ultimo;inicio=agora}
  ultimo=amostra;
  const peso=Math.min(1,(agora-inicio)/(falecido?200:golpe?70:[4,5].includes(amostra.clip)||[4,5].includes(anterior?.clip)?230:145));
  if(peso===1)anterior=null;
  let origem=anterior||amostra,alvo=amostra,blend=anterior?peso*peso*(3-2*peso):1;
  if(gesto&&!falecido){
   const offset=frameOffset+gesto.para*amostras*frameSize;
   alvo={pacote:principal,a:offset,b:offset,t:0};origem=amostra;blend=gesto.peso;ultimo=alvo;ultimo.clip=gesto.para
  }
  function pega(frame,k){
   if(!frame.pacote.pegas)return 0;
   const a=frame.pacote.pegas[(frame.a-frameOffset)/frameSize],b=frame.pacote.pegas[(frame.b-frameOffset)/frameSize];
   return a[k]+(b[k]-a[k])*frame.t
  }
  const mao=[0,1,2].map(k=>pega(origem,k)*(1-blend)+pega(alvo,k)*blend);
  const tintas=visual&&tintasAvatar[visual.roupa],forca=tintas&&mascara?1:0;
  gl.uniform4f(corCamisa,...(tintas?.[0]??[0,0,0]),forca);
  gl.uniform4f(corCalcas,...(tintas?.[1]??[0,0,0]),forca);
  const queda=falecido?0:p.caida||0;
  gl.uniform1f(altura,(p.y||0)+(Math.abs(queda)>1?.06:0));gl.uniform1f(postura,queda);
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
  if(mascara){gl.bindBuffer(gl.ARRAY_BUFFER,mascara);gl.enableVertexAttribArray(marcaRoupa);gl.vertexAttribPointer(marcaRoupa,2,gl.UNSIGNED_BYTE,true,2,0)}
  gl.uniform1f(relevo,relevoDisponivel?1:0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,faces);gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
  gl.uniform1f(relevo,0);
  if(mascara)gl.disableVertexAttribArray(marcaRoupa);
  gl.uniform4f(corCamisa,0,0,0,0);gl.uniform4f(corCalcas,0,0,0,0);
  gl.disableVertexAttribArray(anteriorA);gl.disableVertexAttribArray(anteriorB);gl.enableVertexAttribArray(cor);gl.disableVertexAttribArray(destino);gl.disableVertexAttribArray(uv);gl.uniform1f(ativo,0);gl.uniform1f(altura,0);gl.uniform1f(postura,0);
  historico.set(id,{ultimo,anterior,inicio});
  const chapeu=visual?.chapeu&&visual.chapeu!=='nenhum',botas=visual?.botas&&visual.botas!=='originais';
  const arma=foice&&ancoras?.polegar&&acoes?.arma&&!falecido;
  if(ancoras&&(chapeu||botas||arma)){
   const ancora=g=>{const a=ponto(origem,g),b=ponto(alvo,g);return a.map((v,k)=>v+(b[k]-v)*blend)};
   if(chapeu)aderecos.chapeu(p,ancora('cabeca'),visual.chapeu);
   if(botas)aderecos.botas(p,[ancora('peE'),ancora('peD')],visual.botas);
   if(chapeu||botas)aderecos.flush();
   if(arma)desenharFoice(p,ancora('palma'),ancora('dedos'),ancora('polegar'));
  }
  return mao
 }
 document.documentElement.dataset.buildProtagonista=manifesto.build;
 return Object.assign(desenhar,{carregarCapoeira})
}
