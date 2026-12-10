function criarRegistoRP({perfil}){
 let chaveAtual,dados;
 function estado(){
  const chave='lc.registo-rp.v1.'+(perfil()?.id??'visitante');
  if(chave===chaveAtual)return dados;
  chaveAtual=chave;
  dados={mortos:0,acertosCabeca:0};
  try{
   const salvo=JSON.parse(localStorage.getItem(chave));
   for(const campo of Object.keys(dados)){
    if(Number.isSafeInteger(salvo?.[campo])&&salvo[campo]>=0)dados[campo]=salvo[campo];
   }
  }catch{}
  return dados
 }
 function registar(cabeca=false){
  const atual=estado();
  atual.mortos++;
  if(cabeca)atual.acertosCabeca++;
  try{localStorage.setItem(chaveAtual,JSON.stringify(atual))}catch{}
 }
 function montar(secao){
  const {mortos,acertosCabeca}=estado();
  const titulo=document.createElement('h3');
  titulo.textContent='Registo RP';
  secao.replaceChildren(titulo);
  for(const texto of ['RP · '+(mortos+acertosCabeca),'NPCs abatidos · '+mortos,'Acertos na cabeça · '+acertosCabeca]){
   const linha=document.createElement('p');
   linha.textContent=texto;secao.append(linha)
  }
 }
 return {registar,montar}
}
