async function carregarModelosBlender(gl,programa,pos,col){
 const pesos=gl.getAttribLocation(programa,'juntas');
 const paleta=gl.getUniformLocation(programa,'ossos[0]'),ativo=gl.getUniformLocation(programa,'articulado');
 const rolagem=gl.getUniformLocation(programa,'rolagem'),abertura=gl.getUniformLocation(programa,'abertura');
 const altura=gl.getUniformLocation(programa,'alturaModelo');
 const pose=gl.getUniformLocation(programa,'poseModelo');
 // Os modelos binários antigos identificam os materiais pela cor original.
 const superficies={
  sedan:new Map([[0x8f250b,150],[0x091a26,215]]),
  'taxi-hiace':new Map([[0x092eb8,150],[0xebebe0,120],[0x091f2e,215],[0x0f3347,215],[0x8f99a3,190]])
 };
 async function ler(nome){
  const res=await fetch('modelos/'+nome+'.bin'+(nome==='taxi-hiace'?'?revisao=2':''));if(!res.ok)throw Error('Modelo indisponível: '+nome);
  return preparar(await res.arrayBuffer(),nome);
 }
 function preparar(bytes,nome){
  const [vertices,indices,ossos,fases]=new Uint32Array(bytes,0,4);
  const inicio=16+vertices*20,comprimento=ossos*16;
  const matrizes=new Float32Array(bytes,inicio,comprimento*fases);
  const dados=new DataView(bytes,16,vertices*20),materiais=superficies[nome];
  if(materiais)for(let p=0;p<dados.byteLength;p+=20){
   const cor=dados.getUint32(p+12,false)>>>8;
   dados.setUint8(p+19,dados.getUint8(p+16)===0?(materiais.get(cor)??0):0);
  }
  const vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes,16,vertices*20),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(bytes,inicio+matrizes.byteLength,indices),gl.STATIC_DRAW);
  const mistura=new Float32Array(comprimento);
  const veiculo=nome!=='morador',frente=nome==='taxi-hiace'?-1:1;
  const rodas=[];
  if(veiculo){
   const limites=Array.from({length:ossos-1},()=>({
    min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]
   }));
   for(let p=0;p<dados.byteLength;p+=20){
    const junta=dados.getUint8(p+16);
    if(!junta)continue;
    const {min,max}=limites[junta-1];
    for(let i=0;i<3;i++){
     const v=dados.getFloat32(p+i*4,true);
     min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v);
    }
   }
   for(const {min,max} of limites){
    const [x,y,z]=min.map((n,i)=>(n+max[i])/2);
    rodas.push({x,y,z,raio:(max[1]-min[1])/2});
   }
   mistura.set(matrizes.subarray(0,comprimento));
  }
  return function desenhar(p,fase,intensidade){
   if(veiculo){
    for(let i=0;i<rodas.length;i++)matrizDaRoda(mistura,(i+1)*16,rodas[i],p,frente);
   }else{
    const periodo=fases-1,ciclo=((fase/(2*Math.PI)%1+1)%1)*periodo;
    const a=(1+Math.floor(ciclo))*comprimento,b=(1+(Math.floor(ciclo)+1)%periodo)*comprimento,t=ciclo%1;
    for(let i=0;i<comprimento;i++){
     const animada=matrizes[a+i]+(matrizes[b+i]-matrizes[a+i])*t;
     mistura[i]=matrizes[i]+(animada-matrizes[i])*intensidade
    }
   }
   gl.uniform1f(rolagem,p.rolagem||0);gl.uniform2f(abertura,p.tampa||0,p.porta||0);gl.uniform1f(altura,p.elevacao||p.y||0);gl.uniformMatrix4fv(paleta,false,mistura);gl.uniform1f(ativo,1);gl.uniform4f(pose,p.x,p.z,Math.cos(p.angle),Math.sin(p.angle));
   gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(col,3,gl.UNSIGNED_BYTE,true,20,12);
   gl.enableVertexAttribArray(pesos);gl.vertexAttribPointer(pesos,4,gl.UNSIGNED_BYTE,false,20,16);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
   gl.disableVertexAttribArray(pesos);gl.uniform1f(ativo,0);gl.uniform1f(altura,0);gl.uniform1f(rolagem,0);gl.uniform2f(abertura,0,0)
  }
 }
 const [morador,sedan,taxi]=await Promise.all([
  carregarProtagonistaV1(gl,programa,pos).catch(()=>ler('morador')),
  ler('sedan'),
  ler('taxi-hiace')
 ]);
 async function carroGlb(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(14000)});
  if(!r.ok)throw Error('Modelo do carro indisponível.');
  return preparar(empacotarCarroGlb(await r.arrayBuffer()),'carro-glb');
 }
 return {morador,sedan,taxi,carroGlb}
}
