const tiposLocal={shopping:'Shopping',barbeiro:'Barbeiro',escola:'Escola',faculdade:'Faculdade',mercado:'Mercado',cemiterio:'Cemitério',empresa:'Empresa',aeroporto:'Aeroporto',porto:'Porto',bar:'Bar',restaurante:'Restaurante',discoteca:'Discoteca',futebol:'Campo de futebol',hotel:'Hotel',hospital:'Hospital',barcos:'Embarcadouro'};
const opcoesMundo=[
 ['publicidade','Painéis e banners',true],['ondas','Ondulação e espuma',true],['aves','Aves costeiras',true],['peixes','Cardumes',true],['mergulho','Natação e mergulho',true],['folego','Fôlego debaixo de água (segundos)',24,5,120],
 ['postes','Iluminação dos postes',true],['avioes','Aviões',true],['helicoptero','Helicóptero policial',true],['fumo','Fumo de escape',true],['capotar','Capotamento por impacto',true]
];
const padraoMundo=Object.fromEntries(opcoesMundo.map(([k,,v])=>[k,v]));
const publicidadeTaxi={chave:'taxi-hiace',bucket:'luanda-taxi-publicidade',pasta:'hiace',largura:1024,altura:384};
const publicidadeAutocarro={...publicidadeTaxi,chave:'autocarro',pasta:'autocarro'};
const somMundoPadrao={ativo:true,geral:100,ambiente:100,motor:100,efeitos:100,radio:100};
const formatoKwanza=new Intl.NumberFormat('pt-AO',{style:'currency',currency:'AOA',currencyDisplay:'code',maximumFractionDigits:0});
const kwanza=valor=>formatoKwanza.format(valor);
