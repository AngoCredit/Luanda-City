const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.resolve(process.argv[2]));

async function testar() {
 const browser = await chromium.launch({headless:true});
 try {
  for (const viewport of [{width:1280,height:800},{width:375,height:667}]) {
   const page = await browser.newPage({viewport,hasTouch:viewport.width<400});
   const errors = [];
   page.on('pageerror',error=>errors.push(error.message));
   await page.setContent('<main id="telefone"><div id="missoes"><h3>Missões existentes</h3></div></main>');
   await page.addScriptTag({path:path.join(__dirname,'../docs/campanhas.js')});
   await page.evaluate(async () => {
    const missao = {id:'T-01',nome:'Campanha de teste',descricao:'Localiza uma pista',bairro:'Kilamba',premio_kz:150000,xp:300,
     nivel_minimo:1,dica:{name:'Zona de busca',x:10,z:20}};
    const dados = {activa:null,catalogo:[missao],historico:[],nivel:1,xp:0,reputacao:0};
    window.acoes = [];
    const montar = criarPainelCampanhas({
     consultar: async (acao,id) => {
      window.acoes.push([acao,id??null]);
      if (acao==='aceitar') dados.activa={id,estado:'aceite',etapa:1,expiraEm:null,objectivos:['Procura a pista']};
      if (acao==='abandonar') {
       dados.activa=null;
       dados.historico=[{id,estado:'abandonada',kwanza:null}];
      }
      return structuredClone(dados);
     },
     marcar: ponto => { window.ponto=ponto }
    });
    await montar(document.querySelector('#missoes'),new AbortController().signal);
   });
   await page.getByRole('button',{name:'Aceitar',exact:true}).click();
   await page.getByText('Procura a pista',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Marcar área no GPS'}).click();
   assert.deepEqual(await page.evaluate(()=>window.ponto),{name:'Zona de busca',x:10,z:20});
   await page.getByRole('button',{name:'Abandonar campanha'}).click();
   await page.getByText('T-01 · abandonada',{exact:true}).waitFor();
   await page.getByRole('heading',{name:'Missões existentes'}).waitFor();
   assert.deepEqual(await page.evaluate(()=>window.acoes),[['consultar',null],['aceitar','T-01'],['abandonar','T-01']]);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Painel de campanhas: aceitação, área GPS, abandono e histórico em ecrã desktop e móvel.');
 } finally { await browser.close() }
}

testar().catch(error=>{console.error(error);process.exitCode=1});
