async function criarPublicidade(gl,prog,pos,col,cadastro){
 const buffer=gl.createBuffer(),cache=new Map(),grid=new Map();
 const modo=gl.getUniformLocation(prog,'letreiro');
 gl.uniform1i(gl.getUniformLocation(prog,'arteLocal'),3);
 for(const p of cadastro){
  const k=Math.floor(p[3]/160)+','+Math.floor(p[4]/160);
  if(!grid.has(k))grid.set(k,[]);grid.get(k).push(p)
 }
 function textura(nome,tipo,frase,cor,imagem){
  const c=document.createElement('canvas');c.width=512;c.height=192;
  const g=c.getContext('2d'),t=gl.createTexture();let ativa=true;
  function pintar(img){
   if(!ativa)return;
   g.fillStyle=cor||'#124852';g.fillRect(0,0,512,192);
   if(img){g.drawImage(img,0,0,512,192);g.fillStyle='rgba(6,18,23,.66)';g.fillRect(0,0,512,192)}
   g.fillStyle='#ffda91';g.font='600 25px system-ui';g.fillText(tipo.toLocaleUpperCase('pt'),18,38,478);
   g.fillStyle='white';g.font='bold 46px system-ui';g.fillText(nome||tipo,18,110,478);
   g.font='26px system-ui';g.fillText(frase||'',18,162,478);
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.activeTexture(gl.TEXTURE0)
  }
  pintar();if(imagem&&/^https:\/\//i.test(imagem)){const img=new Image();img.crossOrigin='anonymous';img.onload=()=>pintar(img);img.src=imagem}
  return {t,limpar(){ativa=false;gl.deleteTexture(t)}}
 }
 function desenhar(x,z,yaw){
  const cfg=configuracaoCidade.mundo;if(!cfg.publicidade)return;
  const ix=Math.floor(x/160),iz=Math.floor(z/160),perto=[];
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++)for(const p of grid.get(i+','+j)||[]){
   const d=Math.hypot(p[3]-x,p[4]-z);if(d<115)perto.push({p,d})
  }
  const manter=new Set();
  for(const {p} of perto.sort((a,b)=>a.d-b.d).slice(0,18)){
   const [id,tipo,nome,px,pz]=p,local=cfg.banners?.[id]||{},grupo=cfg.banners?.[tipo]||{};
   if(local.ativo===false||grupo.ativo===false)continue;
   manter.add(id);if(!cache.has(id))cache.set(id,textura(nome,tiposLocal[tipo],local.texto||grupo.texto,local.cor||grupo.cor,local.imagem||grupo.imagem));
   const a=Math.cos(yaw),b=-Math.sin(yaw),dados=[];
   function rect(l,r,base,top){for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){const w=l+(r-l)*u;dados.push(px+w*a,top+(base-top)*v,pz+w*b,u,v,0)}}
   rect(-.09,.09,.18,2.65);rect(-2.2,2.2,2.65,4.30);
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dados),gl.STREAM_DRAW);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.disableVertexAttribArray(col);gl.vertexAttrib3f(col,.18,.19,.18);gl.drawArrays(gl.TRIANGLES,0,6);gl.enableVertexAttribArray(col);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,cache.get(id).t);gl.uniform1f(modo,1);gl.drawArrays(gl.TRIANGLES,6,6);gl.uniform1f(modo,0);gl.activeTexture(gl.TEXTURE0)
  }
  for(const [id,v] of cache)if(!manter.has(id)){v.limpar();cache.delete(id)}
 }
 return {desenhar}
}
