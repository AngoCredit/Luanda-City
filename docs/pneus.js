const anguloCircular=a=>Math.atan2(Math.sin(a),Math.cos(a));
const limitarEsterco=a=>Math.max(-.51,Math.min(.51,a));

function animarPneus(veiculo,metros,alvo,dt){
 veiculo.rodagem=(veiculo.rodagem??0)+metros;
 const atual=veiculo.esterco??0;
 veiculo.esterco=atual+(limitarEsterco(alvo)-atual)*(1-Math.exp(-dt*13));
}

function estercoDoComando(lado,velocidade){
 return -lado*(.49-.28*Math.min(1,Math.abs(velocidade)/24));
}

function pneusDoTrajeto(veiculo,antes,depois,dt){
 const metros=Math.hypot(depois.x-antes.x,depois.z-antes.z);
 const curva=anguloCircular(depois.angle-antes.angle);
 const alvo=metros>.001?Math.atan(2.65*curva/metros):0;
 animarPneus(veiculo,metros,alvo,dt);
}

function matrizDaRoda(destino,indice,roda,veiculo,frente){
 const {x,y,z,raio}=roda;
 const angulo=((veiculo.rodagem??0)*frente/raio)%(2*Math.PI);
 const esterco=z*frente>0?(veiculo.esterco??0):0;
 const c=Math.cos(angulo),s=Math.sin(angulo),u=Math.cos(esterco),v=Math.sin(esterco);
 // Inclina no eixo vertical depois de girar no eixo da roda.
 destino[indice]=u;destino[indice+1]=0;destino[indice+2]=-v;destino[indice+3]=0;
 destino[indice+4]=v*s;destino[indice+5]=c;destino[indice+6]=u*s;destino[indice+7]=0;
 destino[indice+8]=v*c;destino[indice+9]=-s;destino[indice+10]=u*c;destino[indice+11]=0;
 destino[indice+12]=x-u*x-v*s*y-v*c*z;
 destino[indice+13]=y-c*y+s*z;
 destino[indice+14]=z+v*x-u*s*y-u*c*z;destino[indice+15]=1;
}
