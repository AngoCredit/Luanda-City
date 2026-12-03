function criarLetreirosTaxi(gl,programa,pos,col){
 const buffer=gl.createBuffer(),modo=gl.getUniformLocation(programa,'letreiro');
 const nome=gl.createTexture(),campanha=gl.createTexture();
 function carregar(tex,img){
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
 }
 const simbolo=document.createElement('canvas');
 simbolo.width=512;simbolo.height=128;
 const c=simbolo.getContext('2d');
 c.textAlign='center';c.textBaseline='middle';
 c.font='900 110px system-ui';c.lineJoin='round';
 c.strokeStyle='#15366a';c.lineWidth=7;
 c.strokeText('TÁXI',256,65);
 c.fillStyle='#fff9e6';c.fillText('TÁXI',256,65);
 carregar(nome,simbolo);
 const ad=configuracaoCidade.mundo.banners?.[publicidadeTaxi.chave];
 const origem=luandaCloud.url+'/storage/v1/object/public/'+publicidadeTaxi.bucket+'/hiace/';
 let pronto=false;
 if(ad?.ativo&&ad.imagem?.startsWith(origem)){
  const imagem=new Image();
  imagem.crossOrigin='anonymous';
  imagem.onload=()=>{carregar(campanha,imagem);pronto=true};
  imagem.src=ad.imagem;
 }
 const uv=[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]];
 const lateral=[-1,1].flatMap(lado=>uv.map(([u,v])=>[lado*.826,.94-v*.32,lado*(.78-1.42*u),u,v]));
 const vidro=Array.from({length:8},(_,faixa)=>uv.map(([u,v])=>{
  const s=(faixa+u)/8,d=s*2-1;
  return [d*.545,1.645-.410*v,2.156+.073*v-.041*d*d,s,v];
 })).flat();
 const pontos=new Float32Array((lateral.length+vidro.length)*6);
 return function desenhar(p){
  const cos=Math.cos(p.angle),sin=Math.sin(p.angle);
  let i=0;
  function transformar(malha){
   for(const [x,y,z,u,v] of malha){
    pontos[i++]=p.x+x*cos+z*sin;
    pontos[i++]=y+.32+(p.y||0);
    pontos[i++]=p.z-x*sin+z*cos;
    pontos[i++]=u;pontos[i++]=v;pontos[i++]=0;
   }
  }
  transformar(lateral);
  if(pronto)transformar(vidro);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,pontos.subarray(0,i),gl.STREAM_DRAW);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.activeTexture(gl.TEXTURE3);
  gl.uniform1f(modo,2);
  gl.bindTexture(gl.TEXTURE_2D,nome);
  gl.drawArrays(gl.TRIANGLES,0,lateral.length);
  if(pronto){
   gl.bindTexture(gl.TEXTURE_2D,campanha);
   gl.drawArrays(gl.TRIANGLES,lateral.length,vidro.length);
  }
  gl.uniform1f(modo,0);
  gl.activeTexture(gl.TEXTURE0);
  gl.disable(gl.BLEND);
 }
}
