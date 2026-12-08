/* Reuse Blender V4 embedded base-color maps on the existing geographic surfaces. */
function extrairTexturaV4(bytes,material){
 const d=new DataView(bytes);
 if(d.byteLength<28||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==d.byteLength)throw Error('GLB V4 invalido');
 const n=d.getUint32(12,true),start=28+n;
 if(start>d.byteLength||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(24+n,true)!==0x004e4942||d.getUint32(20+n,true)+start!==d.byteLength)throw Error('Chunks V4 invalidos');
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
 const m=g.materials.find(m=>m.name==='LCV4_'+material);
 const t=g.textures[m.pbrMetallicRoughness.baseColorTexture.index],i=g.images[t.source],v=g.bufferViews[i.bufferView];
 if(i.mimeType!=='image/png'||v.buffer!==0||v.byteLength<24||v.byteLength>4000000)throw Error('Textura V4 invalida');
 const off=start+(v.byteOffset??0);
 if(off+v.byteLength>d.byteLength||d.getUint32(off,false)!==0x89504e47||d.getUint32(off+4,false)!==0x0d0a1a0a)throw Error('PNG V4 invalido');
 const width=d.getUint32(off+16,false),height=d.getUint32(off+20,false);
 if(width<16||height<16||width>2048||height>2048||(width&(width-1))||(height&(height-1)))throw Error('Dimensoes da textura V4');
 return new Uint8Array(bytes,off,v.byteLength);
}
function criarMateriaisV4(gl,prog){
 const sampler=gl.getUniformLocation(prog,'texturaV4'),modo=gl.getUniformLocation(prog,'materialV4'),textures=new Map();
 const ativos=modo!==null&&sampler!==null&&gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)>6;
 const mapa=new Map([[0x545b60,['Asfalto',.19]],[0xa99b83,['Terra',.35]],[0xc5b790,['Terra',.24]],[0xe4c997,['Areia',.40]],[0x75a17b,['Relva',.4]],[0x99ac78,['Relva',.4]],[0x78996b,['Relva',.35]],[0xe1dac6,['Betao',.40]]]);
 if(!ativos)return {parte(){},limpar(){},ready:Promise.resolve()};
 gl.uniform1i(sampler,6);gl.uniform1f(modo,0);
 const previousUnit=gl.getParameter(gl.ACTIVE_TEXTURE),placeholder=gl.createTexture();
 gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,placeholder);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.activeTexture(previousUnit);
 const sources=[['estrada_urbana',['Asfalto','Betao']],['estrada_rural',['Terra']],['terreno_praia',['Areia']],['relvado',['Relva']]];
 const ready=Promise.all(sources.map(async([asset,materials])=>{
  try{
   const res=await fetch('assets/ambiente-v2/'+asset+'.glb?revisao=4',{signal:AbortSignal.timeout(10000)});
   if(!res.ok)return;const bytes=await res.arrayBuffer();
   for(const name of materials){
    const data=extrairTexturaV4(bytes,name),blob=new Blob([data],{type:'image/png'});
    const img=await createImageBitmap(blob);
    const previous=gl.getParameter(gl.ACTIVE_TEXTURE);
    const tex=gl.createTexture();
    try{
     gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,tex);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
     textures.set(name,tex);
    }finally{gl.activeTexture(previous);img.close();}
   }
  }catch{}
 }));
 let atual=null,scale=0;
 function parte(cor){
  const [name,s]=mapa.get(cor)??[],tex=textures.get(name);
  if(!tex){if(scale){gl.uniform1f(modo,0);scale=0;}return;}
  if(tex!==atual){gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,tex);gl.activeTexture(gl.TEXTURE0);atual=tex;}
  if(scale!==s){gl.uniform1f(modo,s);scale=s;}
 }
 function limpar(){if(scale){gl.uniform1f(modo,0);scale=0;}atual=null;}
 return {parte,limpar,ready};
}
