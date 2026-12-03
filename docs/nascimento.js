const bairrosNascimento=[["Cazenga","Cazenga Popular",6298,2787,25000,220000],["Samba","Corimba",-3382,6312,35000,320000],["Viana","Vila de Viana",15466,10782,30000,300000],["Sambizanga","São Paulo",2797,559,25000,210000],["Rangel","Vila Alice",1886,2033,40000,370000],["Talatona","Talatona",-4332,12474,150000,1000000],["Kilamba","Centralidade do Kilamba",3840,21265,85000,650000]];
function sortearNascimento(){
 const [municipioNascimento,bairroNascimento,x,z,minimo,maximo]=bairrosNascimento[Math.floor(Math.random()*bairrosNascimento.length)];
 return {municipioNascimento,bairroNascimento,home:[x,z],pos:[x,z],balance:minimo+Math.floor(Math.random()*(maximo-minimo+1))};
}
