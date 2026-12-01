function criarAmbienteLuanda(canvas){
 const relogio=new Intl.DateTimeFormat('pt-AO',{timeZone:'Africa/Luanda',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const painel=document.createElement('small'),texto=document.createElement('span'),fonte=document.createElement('a');
 painel.id='ambiente-luanda';fonte.textContent='Open-Meteo';fonte.href='https://open-meteo.com/';fonte.target='_blank';fonte.rel='noopener';
 painel.append(texto,fonte);document.body.append(painel);
 let dados=null,offline=false,proxima=0,ocupado=false,ultimo=-1,luz=1;
 try{dados=JSON.parse(localStorage.getItem('lc.clima.luanda'))}catch{}
 async function atualizar(){
  ocupado=true;proxima=Date.now()+900000;
  try{
   const url='https://api.open-meteo.com/v1/forecast?latitude=-8.81&longitude=13.23&timezone=Africa%2FLuanda&timeformat=unixtime&forecast_days=1&current=temperature_2m,cloud_cover,precipitation&daily=sunrise,sunset';
   const r=await fetch(url,{signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error();
   const j=await r.json(),c=j.current,novo={temp:c.temperature_2m,nuvens:c.cloud_cover,chuva:c.precipitation,nascer:j.daily.sunrise[0],por:j.daily.sunset[0],hora:c.time};
   if(!Object.values(novo).every(Number.isFinite))throw Error();
   dados=novo;offline=false;try{localStorage.setItem('lc.clima.luanda',JSON.stringify(novo))}catch{}
  }catch{offline=true;proxima=Date.now()+180000}finally{ocupado=false;ultimo=-1}
 }
 const limitar=v=>Math.max(0,Math.min(1,v));
 function passo(){
  const agora=Date.now();if(!ocupado&&agora>=proxima)void atualizar();
  const minuto=Math.floor(agora/60000);if(minuto===ultimo)return luz;ultimo=minuto;
  const hora=relogio.format(agora),seg=agora/1000,d=Number.isFinite(dados?.hora)&&Math.abs(seg-dados.hora)<86400?dados:null;
  const inicio=Math.floor((seg+3600)/86400)*86400-3600;
  const mesmoDia=d&&d.nascer>=inicio&&d.nascer<inicio+86400;
  const nascer=mesmoDia?d.nascer:inicio+6*3600,por=mesmoDia?d.por:inicio+18*3600;
  const dia=limitar((Math.min(seg-nascer,por-seg)+1650)/2700),nuvens=limitar((d?.nuvens||0)/100),chuva=d?.chuva>0;
  luz=.22+dia*(.78-.20*nuvens-(chuva?.09:0));
  const misturar=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
  const css=c=>'rgb('+c.map(Math.round).join(',')+')';
  const topo=misturar(misturar([8,17,40],[29,34,45],nuvens),misturar([74,139,189],[119,132,147],nuvens),dia);
  const fundo=misturar([34,43,59],misturar([196,218,225],[170,177,183],nuvens),dia);
  const crepusculo=4*dia*(1-dia)*(1-.78*nuvens);
  const horizonte=misturar(fundo,[236,162,112],crepusculo);
  const alpha=1-nuvens*(.14+.59*dia),rgba=c=>'rgba('+c.map(Math.round).join(',')+','+alpha+')';
  canvas.style.backgroundImage='linear-gradient(180deg,'+rgba(topo)+','+rgba(horizonte)+' 60%,'+css(fundo)+' 95%),url("materiais/nuvens.png"),linear-gradient('+css(topo)+','+css(fundo)+')';
  canvas.style.backgroundSize='100% 100%, 85vw 39vh, 100% 100%';
  canvas.style.backgroundPosition='center, '+(minuto%1000)+'px top, center';
  texto.textContent='Luanda · '+hora+(d?' · '+Math.round(d.temp)+' °C · '+(chuva?'Chuva':nuvens>.68?'Nublado':nuvens>.24?'Parcialmente nublado':'Céu limpo')+(offline||seg-d.hora>3600?' (última leitura)':''):' · Meteorologia '+(offline?'indisponível':'a carregar'))+' ';
  fonte.hidden=!d;return luz
 }
 return {passo}
}
