function criarFilaSetores(carregar,limite){
 const emCurso=new Map(),espera=new Map();
 let fila=[];

 function despachar(){
  while(emCurso.size<limite&&fila.length){
   const chave=fila.shift(),pedido=espera.get(chave);
   espera.delete(chave);
   emCurso.set(chave,pedido);
   void Promise.resolve().then(()=>carregar(chave)).then(pedido.resolver,pedido.rejeitar).finally(()=>{
    emCurso.delete(chave);
    despachar()
   })
  }
 }

 return function atualizar(chaves){
  const desejadas=new Set(chaves);
  for(const [chave,pedido] of espera){
   if(desejadas.has(chave))continue;
   espera.delete(chave);pedido.resolver()
  }
  const pedidos=new Map();
  for(const chave of desejadas){
   let pedido=emCurso.get(chave)??espera.get(chave);
   if(!pedido){
    pedido={};
    pedido.promessa=new Promise((resolver,rejeitar)=>Object.assign(pedido,{resolver,rejeitar}));
    espera.set(chave,pedido);
   }
   pedidos.set(chave,pedido.promessa)
  }
  fila=[...desejadas].filter(chave=>espera.has(chave));
  despachar();
  return pedidos
 }
}
