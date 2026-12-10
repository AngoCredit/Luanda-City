function criarParagensCidade(gl,prog,pos,col,paragens,livre,modelos,cidadao){
 const modo=gl.getUniformLocation(prog,'letreiro'),arte=gl.getUniformLocation(prog,'arteLocal');
 const entidades=paragens.map((paragem,i)=>({paragem,i,malha:null}));
 const azul=[.045,.16,.32],creme=[.77,.67,.40],cinza=[.19,.21,.23];
 function implantar(paragem){
  if(!Number.isFinite(paragem.angle))return null;
  const c=Math.cos(paragem.angle),s=Math.sin(paragem.angle);
  const lado=(paragem.local.x-paragem.x)*c-(paragem.local.z-paragem.z)*s<0?-1:1;
  for(const sentido of [lado,-lado])for(const d of [6.8,8.5,10.4]){
   const local=(u,v)=>({x:paragem.x+u*c+v*s,z:paragem.z-u*s+v*c});
   const base=local(d*sentido,0);
   const pessoas=[-1.6,1.3,3.8].map((v,i)=>({...local((d+.85+.25*(i%2))*sentido,v),
    angle:paragem.angle-sentido*Math.PI/2}));
   if(livre(base.x,base.z)&&pessoas.slice(0,2).every(p=>livre(p.x,p.z)))
    return {base,local,pessoas,d:d*sentido,sentido};
  }
  return null;
 }
 function textura(nome){
  const c=document.createElement('canvas');c.width=256;c.height=128;
  const g=c.getContext('2d');
  g.fillStyle='#155895';g.fillRect(0,0,256,128);
  g.fillStyle='#fff9e6';g.fillRect(0,0,256,28);
  g.fillStyle='#18334c';g.font='800 16px system-ui';g.fillText('PARAGEM · CANDONGUEIRO',11,20,234);
  g.fillStyle='white';g.font='800 37px system-ui';g.fillText(nome,11,78,234);
  g.fillStyle='#c9e6f4';g.font='600 17px system-ui';g.fillText('LUANDA CITY',11,109,234);
  const t=gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);return t;
 }
 function montar(paragem){
  const lugar=implantar(paragem);if(!lugar)return null;
  const {local,d,sentido,pessoas}=lugar,vertices=[];
  function quad(a,b,c,e,cores){
   const pontos=[a,b,c,e],indices=[0,1,2,0,2,3];
   for(const i of indices){
    const [u,y,v]=pontos[i],p=local(u,v);
    vertices.push(p.x,y,p.z,...(Array.isArray(cores[0])?cores[i]:cores));
   }
  }
  const faixa=d-.55*sentido;
  for(const v of [-2.4,.15,2.7])
   quad([faixa-.10,.24,v],[faixa+.10,.24,v],[faixa+.10,.24,v+1.5],[faixa-.10,.24,v+1.5],creme);
  quad([d-.09,.27,0],[d+.09,.27,0],[d+.09,2.46,0],[d-.09,2.46,0],cinza);
  quad([d,.27,-.09],[d,.27,.09],[d,2.46,.09],[d,2.46,-.09],azul);
  const n=vertices.length/6;
  quad([d,2.74,-.83],[d,2.74,.83],[d,1.90,.83],[d,1.90,-.83],[[0,0,0],[1,0,0],[1,1,0],[0,1,0]]);
  quad([d,2.74,-.83],[d,2.74,.83],[d,1.90,.83],[d,1.90,-.83],[[1,0,0],[0,0,0],[0,1,0],[1,1,0]]);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  return {buffer,n,pessoas,base:lugar.base,letras:textura(paragem.name)};
 }
 return function desenhar(x,z,h){
  if(h>185)return;
  for(const e of entidades){
   const dist=Math.hypot(x-e.paragem.x,z-e.paragem.z);
   if(dist>160)continue;
   e.malha??=montar(e.paragem);
   if(!e.malha)continue;
   const {buffer,n,letras,pessoas,base}=e.malha;
   const inverter=(x-base.x)*Math.cos(e.paragem.angle)-(z-base.z)*Math.sin(e.paragem.angle)>0;
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
   gl.drawArrays(gl.TRIANGLES,0,n);
   gl.uniform1i(arte,3);
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,letras);
   gl.uniform1f(modo,1);gl.drawArrays(gl.TRIANGLES,n+(inverter?6:0),6);
   gl.uniform1f(modo,0);gl.activeTexture(gl.TEXTURE0);
   if(dist>65||configuracaoCidade.peoes<=0)continue;
   for(const [i,p] of pessoas.slice(0,Math.min(3,configuracaoCidade.peoes)).entries())
    if(livre(p.x,p.z)){
     if(cidadao(p,0,e.i*3+i,false))modelos.shadow(p,.29,.22);
     else modelos.person(p,0,[.18,.25,.32]);
    }
   modelos.flush();
  }
 };
}
