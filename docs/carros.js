// Vehicle footprints and contact response in metres.
function dimensoesCarro(p){
 if(p.tipo==='peao')return [.22,.22,1.66];
 if(p.tipo==='autocarro')return [1.16,3.46,2.69];
 if(p.tipo==='agua'||p.tipo==='bombeiros')return [1.17,3.1,2.42];
 return [1.02,2.26,1.54]
}
function tocaCarros(a,b){
 const [wa,la]=dimensoesCarro(a),[wb,lb]=dimensoesCarro(b);
 if(Math.abs(a.x-b.x)>wa+la+wb+lb||Math.abs(a.z-b.z)>wa+la+wb+lb)return false;
 const axes=p=>[[Math.cos(p.angle),-Math.sin(p.angle)],[Math.sin(p.angle),Math.cos(p.angle)]];
 const A=axes(a),B=axes(b),dot=(u,v)=>u[0]*v[0]+u[1]*v[1],delta=[a.x-b.x,a.z-b.z];
 return [...A,...B].every(n=>Math.abs(dot(n,delta))<wa*Math.abs(dot(n,A[0]))+la*Math.abs(dot(n,A[1]))+wb*Math.abs(dot(n,B[0]))+lb*Math.abs(dot(n,B[1])))
}
function bloqueiaViatura(antes,depois,obstaculo){
 if(!tocaCarros(depois,obstaculo))return false;
 if(!tocaCarros(antes,obstaculo))return true;
 const distancia=p=>(p.x-obstaculo.x)**2+(p.z-obstaculo.z)**2;
 return distancia(depois)<=distancia(antes);
}
function grelhaViaturas(tamanho=12){
 const celulas=new Map();
 const indice=(x,z)=>Math.floor(x/tamanho)+','+Math.floor(z/tamanho);
 return {
  inserir(p){const id=indice(p.x,p.z);if(!celulas.has(id))celulas.set(id,new Set());celulas.get(id).add(p)},
  retirar(p){celulas.get(indice(p.x,p.z))?.delete(p)},
  perto(p){
   const vizinhos=[];
   for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)
    vizinhos.push(...(celulas.get(indice(p.x+x*tamanho,p.z+z*tamanho))??[]));
   return vizinhos
  }
 }
}
function danoDeAtropelamento(peao,antes,depois,velocidade){
 if(!(velocidade>=3.2&&velocidade<=36)||depois.virado||depois.giro)return 0;
 const dx=depois.x-antes.x,dz=depois.z-antes.z,distancia=Math.hypot(dx,dz);
 if(distancia<.002||distancia>3||tocaCarros(peao,antes))return 0;
 const amostras=Math.ceil(distancia/.16);
 for(let i=1;i<=amostras;i++){
  const t=i/amostras;
  const pose={...depois,x:antes.x+dx*t,z:antes.z+dz*t,angle:antes.angle+anguloCircular(depois.angle-antes.angle)*t};
  if(tocaCarros(peao,pose))return velocidade>=7?100:velocidade>=4.8?48:26;
 }
 return 0
}
function iniciarCapotamento(p,impacto,lado){
 if(configuracaoCidade.mundo?.capotar===false||p.giro||impacto<15)return;
 p.giro={t:0,duracao:1.55,sign:lado<0?-1:1};p.rolagem=0
}
function avancarCapotamento(p,dt){
 if(!p.giro)return;
 const g=p.giro;g.t=Math.min(1,g.t+dt/g.duracao);
 const fase=g.t*g.t*(3-2*g.t);
 p.rolagem=g.sign*Math.PI*fase;
 const [w,,h]=dimensoesCarro(p),a=p.rolagem;
 p.elevacao=Math.abs(Math.sin(a))*w+Math.max(0,-Math.cos(a))*h+.28*Math.sin(Math.PI*g.t);
 if(g.t===1){p.giro=null;p.virado=true}
}
// Find a clear route around either end of the car, including a player approaching from its far side.
function caminhoCarro(inicio,fim,carro,relativo,pode){
 const nodes=[inicio,fim];
 for(const x of [-1.57,1.57])for(const z of [-2.84,0,2.84])nodes.push(relativo(carro,x,z));
 const custos=nodes.map(()=>Infinity),pais=[],visitados=new Set();custos[0]=0;
 for(let k=0;k<nodes.length;k++){
  let i=-1;
  for(let j=0;j<nodes.length;j++)if(!visitados.has(j)&&(i<0||custos[j]<custos[i]))i=j;
  if(i<0||!Number.isFinite(custos[i]))break;
  if(i===1){const resultado=[];while(i){resultado.unshift(nodes[i]);i=pais[i]}return resultado}
  visitados.add(i);
  for(let j=1;j<nodes.length;j++){
   if(visitados.has(j))continue;
   const a=nodes[i],b=nodes[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
   if(custos[i]+d>=custos[j])continue;
   const n=Math.max(1,Math.ceil(d/.14));let livre=true;
   for(let q=1;q<=n;q++)if(!pode(a.x+dx*q/n,a.z+dz*q/n)){livre=false;break}
   if(livre){custos[j]=custos[i]+d;pais[j]=i}
  }
 }
 return null
}
