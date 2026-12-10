(() => {
 const botao=document.querySelector('#acesso-instalar'),instrucao=document.querySelector('#acesso-instalacao');
 const modoApp=matchMedia('(display-mode: standalone)');
 let convite=null,instalado=modoApp.matches||navigator.standalone===true;
 function atualizar(){
  botao.hidden=instalado;
  if(instalado)instrucao.hidden=true
 }
 window.addEventListener('beforeinstallprompt',evento=>{
  evento.preventDefault();
  convite=evento
 });
 window.addEventListener('appinstalled',()=>{
  instalado=true;convite=null;atualizar()
 });
 modoApp.addEventListener('change',evento=>{
  instalado=evento.matches||navigator.standalone===true;atualizar()
 });
 botao.addEventListener('click',async()=>{
  if(convite){
   const pedido=convite;convite=null;
   try{await pedido.prompt();return}catch{}
  }
  const appleMovel=/iPhone|iPad|iPod/.test(navigator.userAgent)||
   navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  instrucao.textContent=appleMovel
   ?'No Safari, toca em Partilhar e escolhe Adicionar ao ecrã principal.'
   :'Abre o menu do navegador e escolhe Instalar aplicação ou Adicionar ao ecrã principal.';
  instrucao.hidden=!instrucao.hidden;
  botao.setAttribute('aria-expanded',String(!instrucao.hidden))
 });
 atualizar();
 if('serviceWorker' in navigator){
  navigator.serviceWorker.register('/sw-luanda.js',{updateViaCache:'none'}).catch(()=>{})
 }
})();
