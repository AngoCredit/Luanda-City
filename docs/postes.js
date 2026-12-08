async function criarLuzesUrbanas(gl,prog,pos,col){
 const resposta=await fetch('postes.bin');
 if(!resposta.ok)throw Error('Falha ao carregar os postes');
 const dados=new DataView(await resposta.arrayBuffer()),setores=new Map();
 const chave=(i,j)=>i+512*j;
 for(let k=0;k<dados.byteLength;k+=6){
  const i=Math.floor(dados.getInt16(k,true)/128),j=Math.floor(dados.getInt16(k+2,true)/128),id=chave(i,j);
  if(!setores.has(id))setores.set(id,[]);
  setores.get(id).push(k)
 }
 // Optional Blender export. Keep the existing renderer until a valid mesh arrives.
 let posteBlender=null,posteResidencial=null,versao=0,versaoAtual=-1,verticesBlender=0;
 const malhaBlender=gl.createBuffer();
 void (async()=>{
  try{
   const res=await fetch('assets/ambiente-v2/poste_urbano.bin?revisao=4',{signal:AbortSignal.timeout(6000)});
   if(!res.ok)return;
   const bytes=await res.arrayBuffer();
   if(!bytes.byteLength||bytes.byteLength%72||bytes.byteLength>1440000)return;
   const dados=new Float32Array(bytes);
   for(let i=0;i<dados.length;i+=6){
    if(!dados.subarray(i,i+6).every(Number.isFinite)||Math.abs(dados[i])>3||dados[i+1]<-.1||dados[i+1]>10||Math.abs(dados[i+2])>3||dados.subarray(i+3,i+6).some(v=>v<0||v>1))return;
   }
   // V4 includes a separate pale lens; preserve its geometry and apply existing emissive pass.
   const corpo=[],lente=[];
   for(let i=0;i<dados.length;i+=18){
    let vidro=true;
    for(let j=i;j<i+18;j+=6){
     if(dados[j+1]<6.9||dados[j+1]>7.2||dados[j+2]<1.4||dados[j+2]>2.1||
        dados[j+3]<.85||dados[j+4]<.85||dados[j+5]<.75)vidro=false;
    }
    const alvo=vidro?lente:corpo;
    for(let j=i;j<i+18;j+=6){
     alvo.push(dados[j],dados[j+1],dados[j+2]);
     if(!vidro)alvo.push(dados[j+3],dados[j+4],dados[j+5]);
    }
   }
   if(!corpo.length||!lente.length)return;
   posteBlender={corpo:new Float32Array(corpo),lente:new Float32Array(lente)};versao++;
  }catch{}
 })();
 void (async()=>{
  try{
   const res=await fetch('assets/ambiente-v2/poste_residencial.bin?revisao=4',{signal:AbortSignal.timeout(6000)});
   if(!res.ok)return;const bytes=await res.arrayBuffer();if(bytes.byteLength!==324*24)return;
   const a=new Float32Array(bytes),corpo=[],lente=[];
   for(let i=0;i<a.length;i+=18){
    let vidro=true;
    for(let j=i;j<i+18;j+=6){
     if(!a.subarray(j,j+6).every(Number.isFinite)||Math.abs(a[j])>1||a[j+1]<0||a[j+1]>5.2||Math.abs(a[j+2])>1.4||a.subarray(j+3,j+6).some(v=>v<0||v>1))return;
     if(a[j+1]<4.88||a[j+1]>4.95||a[j+2]<.69||a[j+2]>1.21||a[j+3]<.85||a[j+4]<.85||a[j+5]<.75)vidro=false;
    }
    for(let j=i;j<i+18;j+=6){if(vidro)lente.push(a[j],a[j+1],a[j+2]);else corpo.push(...a.subarray(j,j+6));}
   }
   if(corpo.length!==288*6||lente.length!==36*3)return;
   posteResidencial={corpo:new Float32Array(corpo),lente:new Float32Array(lente)};versao++;
  }catch{}
 })();
 const tex=gl.createTexture(),malha=gl.createBuffer(),origem=gl.getUniformLocation(prog,'origemLuzes');
 const emissao=gl.getUniformLocation(prog,'emissivo');
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,tex);
 for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
 gl.uniform1i(gl.getUniformLocation(prog,'mapaLuzes'),2);gl.activeTexture(gl.TEXTURE0);
 let centroX=Infinity,centroZ=Infinity,corpos=0,lentes=0,assinaturaResidencias="";
 function atualizar(x,z,residencias=[]){
  const cx=Math.round(x/48)*48,cz=Math.round(z/48)*48;
  const casas=posteResidencial?residencias.filter(p=>Math.hypot(p.x-cx,p.z-cz)<190):[];
  const assinatura=casas.map(p=>p.x+":"+p.z).sort().join("|");
  if(cx===centroX&&cz===centroZ&&versaoAtual===versao&&assinatura===assinaturaResidencias)return;
  assinaturaResidencias=assinatura;
  versaoAtual=versao;
  centroX=cx;centroZ=cz;
  const ox=cx-192,oz=cz-192,pixels=new Uint8Array(128*128),metal=[],vidro=[],blender=[];
  function caixa(lista,x,y,z,w,h,d){
   const pts=[[-w,0,-d],[w,0,-d],[w,0,d],[-w,0,d],[-w,h,-d],[w,h,-d],[w,h,d],[-w,h,d]];
   for(const i of [0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7,4,5,6,4,6,7,0,3,2,0,2,1]){
    const p=pts[i];lista.push(x+p[0],y+p[1],z+p[2])
   }
  }
  for(let i=Math.floor((ox-26)/128);i<=Math.floor((ox+410)/128);i++)
   for(let j=Math.floor((oz-26)/128);j<=Math.floor((oz+410)/128);j++)
    for(const k of setores.get(chave(i,j))||[]){
     const px=dados.getInt16(k,true),pz=dados.getInt16(k+2,true);
     if(Math.abs(px-cx)>217||Math.abs(pz-cz)>217)continue;
     const a=dados.getUint8(k+4)*Math.PI/128,mapeado=dados.getUint8(k+5);
     const residencial=!mapeado&&posteResidencial&&Math.hypot(px-cx,pz-cz)<=115&&casas.some(p=>Math.hypot(p.x-px,p.z-pz)<35);
     const modelo=residencial?posteResidencial:posteBlender,braco=residencial?.95:1.75;
     const dx=mapeado?0:braco*Math.sin(a),dz=mapeado?0:braco*Math.cos(a);
     if(!mapeado){
      if(modelo&&Math.hypot(px-cx,pz-cz)<=115){
       const c=Math.cos(a),s=Math.sin(a),{corpo,lente}=modelo;
       for(let i=0;i<corpo.length;i+=6){
        const u=corpo[i],h=corpo[i+1],v=corpo[i+2];
        blender.push(px+u*c+v*s,h+.03,pz-u*s+v*c,corpo[i+3],corpo[i+4],corpo[i+5]);
       }
       for(let i=0;i<lente.length;i+=3){
        const u=lente[i],h=lente[i+1],v=lente[i+2];
        vidro.push(px+u*c+v*s,h+.03,pz-u*s+v*c);
       }
      }else{
       caixa(metal,px,.18,pz,.105,7,.105);
       caixa(metal,px+dx/2,7.05,pz+dz/2,Math.abs(dx/2)+.08,.14,Math.abs(dz/2)+.08);
       caixa(vidro,px+dx,6.93,pz+dz,.42,.18,.35);
      }
     }
     const u=(px+dx-ox)/3-.5,v=(pz+dz-oz)/3-.5;
     for(let b=Math.max(0,Math.ceil(v-8));b<=Math.min(127,v+8);b++)
      for(let a=Math.max(0,Math.ceil(u-8));a<=Math.min(127,u+8);a++){
       const f=Math.max(0,1-((u-a)**2+(v-b)**2)/64);
       pixels[b*128+a]=Math.min(255,pixels[b*128+a]+Math.round(245*f*f))
      }
    }
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,128,128,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,pixels);
  gl.activeTexture(gl.TEXTURE0);gl.uniform2f(origem,ox,oz);
  verticesBlender=blender.length/6;
  gl.bindBuffer(gl.ARRAY_BUFFER,malhaBlender);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(blender),gl.STATIC_DRAW);
  corpos=metal.length/3;lentes=vidro.length/3;
  gl.bindBuffer(gl.ARRAY_BUFFER,malha);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(metal.concat(vidro)),gl.STATIC_DRAW)
 }
 function desenhar(luz){
  if(verticesBlender){
   gl.bindBuffer(gl.ARRAY_BUFFER,malhaBlender);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
   gl.enableVertexAttribArray(col);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
   gl.drawArrays(gl.TRIANGLES,0,verticesBlender);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,malha);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);
  gl.disableVertexAttribArray(col);gl.vertexAttrib3f(col,.22,.24,.25);gl.drawArrays(gl.TRIANGLES,0,corpos);
  gl.uniform1f(emissao,luz<.8?1.5:0);gl.vertexAttrib3f(col,1,.82,.48);gl.drawArrays(gl.TRIANGLES,corpos,lentes);
  gl.uniform1f(emissao,0);gl.enableVertexAttribArray(col)
 }
 return {atualizar,desenhar}
}
