function pontosLuzMissoes(missoes,progresso,dia,minuto){
 const atual=progresso?.ativo,feitas=progresso?.dia===dia?progresso?.feitos:null;
 return missoes.flatMap(missao=>{
  if(atual){
   if(atual.id!==missao.id)return [];
   const recolhida=atual.desde!=null;
   if(!recolhida&&missao.horario&&!missaoNoHorario(missao.horario,minuto))return [];
   return [{missao,ponto:recolhida?missao.fim:missao.inicio,acao:recolhida?'entregar':'recolher',objetivo:true}];
  }
  if(feitas?.[missao.id]||missao.horario&&!missaoNoHorario(missao.horario,minuto))return [];
  return [{missao,ponto:missao.inicio,acao:'iniciar',objetivo:false}];
 });
}

const raioEntradaMissao=2.5;
const raioSaidaMissao=3.25;

function criarEntradaMissoes(localizar,iniciar,avisar){
 let contacto=null,conta=null,esperaAvisada=false;
 return function passo({marcadores,perfil,identidade,x,z,agora,ativo,ocupado}){
  if(conta!==identidade){conta=identidade;contacto=null;esperaAvisada=false}
  if(!ativo)return;
  let maisPerto=null,distancia=raioSaidaMissao;
  for(const marcador of marcadores){
   const {ponto}=marcador;
   if(!ponto||Math.hypot(ponto.x-x,ponto.z-z)>24+raioSaidaMissao)continue;
   const local=localizar(ponto);
   if(!local)continue;
   const d=Math.hypot(local.x-x,local.z-z);
   if(d<distancia){maisPerto=marcador;distancia=d}
  }
  if(!maisPerto){contacto=null;esperaAvisada=false;return}
  const chave=maisPerto.ponto.osm;
  if(contacto===chave||distancia>raioEntradaMissao||ocupado)return;
  if(maisPerto.acao==='entregar'&&agora-perfil.missoes.ativo.desde<maisPerto.missao.tempo){
   if(!esperaAvisada){avisar('Aguarda o tempo mínimo do percurso.');esperaAvisada=true}
   return
  }
  contacto=chave;esperaAvisada=false;
  void iniciar(maisPerto,{x,z}).catch(e=>{if(conta===identidade)avisar(e.message)});
 };
}

function criarLuzesMissoes(gl,loc,pos,col,livre){
 const modo=loc('luzMissao'),buffer=gl.createBuffer();
 const movimentoReduzido=matchMedia('(prefers-reduced-motion: reduce)');
 const deslocamentos=[[0,0]];
 for(const raio of [2,4,8,14,24])for(let i=0;i<8;i++){
  const a=i*Math.PI/4;deslocamentos.push([raio*Math.cos(a),raio*Math.sin(a)]);
 }

 const vertices=[];
 function quadrado(a,b,c,d){vertices.push(...a,...b,...c,...a,...c,...d)}
 function ponto(a,r,y,alpha){return [Math.cos(a)*r,y,Math.sin(a)*r,alpha,0,0]}
 const bandas=[[0,.22],[1.75,.28],[2.25,.78],[2.5,.9],[3,.19],[5.3,0]];
 const segmentos=32;
 for(let i=0;i<segmentos;i++){
  const a=i*2*Math.PI/segmentos,b=(i+1)*2*Math.PI/segmentos;
  for(let j=1;j<bandas.length;j++){
   const [r,alpha]=bandas[j-1],[s,beta]=bandas[j];
   quadrado(ponto(a,r,.49,alpha),ponto(b,r,.49,alpha),ponto(b,s,.49,beta),ponto(a,s,.49,beta));
  }
 }
 for(const a of [0,Math.PI/3,Math.PI*2/3]){
  for(const [u,v] of [[-1.6,0],[0,1.6]]){
   const alpha=(r,b)=>r===0?b:0;
   quadrado(ponto(a,u,.5,alpha(u,.21)),ponto(a,v,.5,alpha(v,.21)),
    ponto(a,v*.5,6,alpha(v,.14)),ponto(a,u*.5,6,alpha(u,.14)));
   quadrado(ponto(a,u*.5,6,alpha(u,.14)),ponto(a,v*.5,6,alpha(v,.14)),
    ponto(a,v*.2,17,0),ponto(a,u*.2,17,0));
  }
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
 const locais=new WeakMap();
 function encontrar(p){
  if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z))return null;
  if(locais.has(p))return locais.get(p);
  for(const [dx,dz] of deslocamentos){
   const x=p.x+dx,z=p.z+dz;
   if(livre(x,z)){
    const local={x,z};locais.set(p,local);return local
   }
  }
  return null
 }
 function desenhar(marcadores,x,z,t){
  const visiveis=[];
  for(const {ponto:p,objetivo} of marcadores){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.hypot(p.x-x,p.z-z)>750)continue;
   const local=encontrar(p);
   if(local)visiveis.push({local,objetivo});
  }
  if(!visiveis.length)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
  const pulso=movimentoReduzido.matches?1:.95+.05*Math.sin(t*.002);
  for(const {local,objetivo} of visiveis){
   gl.uniform3f(modo,local.x,local.z,pulso*(objetivo?1:.77));
   gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);
  }
  gl.uniform3f(modo,0,0,0);gl.depthMask(true);gl.disable(gl.BLEND);
 }
 return {desenhar,localizar:encontrar}
}
