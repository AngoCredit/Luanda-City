const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { PGlite } = require(resolve(process.argv[2]));

const jogador = '00000000-0000-4000-8000-000000000001';
const outro = '00000000-0000-4000-8000-000000000002';

async function testar() {
 const db = new PGlite();
 try {
  await db.exec(`
   create role anon;
   create role authenticated;
   create role service_role bypassrls;
   create schema auth;
   create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
   $$;
   create schema luanda_vida;
   create table luanda_vida.players(id uuid primary key,state jsonb not null);
   insert into luanda_vida.players values
    ('${jogador}','{"balance":1000}'),('${outro}','{"balance":500}');
  `);
  const migration = join(__dirname, '../supabase/migrations/20261210202920_motor_missoes.sql');
  await db.exec(readFileSync(migration, 'utf8'));
  await db.exec(`
   insert into luanda_missoes.missions
    (id,nome,descricao,narrativa,categoria,bairro,publicada,premio_kz,xp,reputacao,desbloqueio,prazo_seg)
    values ('TESTE-01','Teste','Teste','Teste','investigacao','Kilamba',true,150000,300,1,'bem:teste',600),
           ('TESTE-02','Teste','Teste','Teste','investigacao','Kilamba',true,30,1,1,null,600),
           ('TESTE-03','Teste','Teste','Teste','investigacao','Kilamba',true,30,1,1,null,600);
   insert into luanda_missoes.dependencies values ('TESTE-02','TESTE-01');
   insert into luanda_missoes.objectives(mission_id,etapa,evento,alvo,descricao) values
    ('TESTE-01',1,'recolher','pista-a','Recolhe uma pista'),
    ('TESTE-01',1,'recolher','pista-b','Recolhe uma pista'),
    ('TESTE-01',2,'identificar','alvo-real','Identifica o alvo'),
    ('TESTE-02',1,'visitar','destino','Visita o destino'),
    ('TESTE-03',1,'visitar','destino','Visita o destino');
   insert into luanda_missoes.objectives values ('TESTE-01',1,'fotografar','cartaz','Fotografa o cartaz',true);
  `);
  const consultar = async (id, acao, missao = null) => {
   await db.exec(`set role authenticated; set request.jwt.claim.sub = '${id}'`);
   try {
    const r = await db.query('select public.luanda_campanha($1,$2) as dados', [acao,missao]);
    return r.rows[0].dados;
   } finally { await db.exec('reset role') }
  };
  const evento = async (id, tipo, alvo, chave = randomUUID()) => {
   await db.exec('set role service_role');
   try {
    const r = await db.query('select luanda_missoes.registar_evento($1,$2,$3,$4) as estado',
     [id,chave,tipo,alvo]);
    return r.rows[0].estado;
   } finally { await db.exec('reset role') }
  };
  const execucao = async (id, missao) => {
   const r = await db.query('select id from luanda_missoes.runs where jogador=$1 and mission_id=$2 and termina_em is null',
    [id,missao]);
   return r.rows[0].id;
  };
  await db.exec("set role anon");
  await assert.rejects(db.query("select public.luanda_campanha('consultar')"), /permission denied/);
  await db.exec("reset role");
  await assert.rejects(consultar('', 'consultar'), /Sessão necessária/);
  await assert.rejects(consultar(jogador,'aceitar','TESTE-02'), /Campanha indisponível/);
  const aceite = await consultar(jogador,'aceitar','TESTE-01');
  assert.deepEqual(aceite.activa.objectivos,['Recolhe uma pista']);
  assert.equal(aceite.activa.estado,'aceite');
  assert.equal(JSON.stringify(aceite).includes('alvo-real'),false);
  assert.equal((await consultar(outro,'consultar')).activa,null);
  await assert.rejects(consultar(jogador,'aceitar','TESTE-03'), /em curso/);
  const id = await execucao(jogador,'TESTE-01');
  await db.exec('set role authenticated');
  await assert.rejects(db.query('select * from luanda_missoes.runs'), /permission denied/);
  await assert.rejects(db.query('select luanda_missoes.registar_evento($1,$2,$3,$4)',
   [id,randomUUID(),'iniciar','']), /permission denied/);
  await db.exec('reset role');
  assert.equal(await evento(id,'identificar','alvo-real'),'aceite');
  assert.equal(await evento(id,'iniciar',''),'activa');
  assert.equal(await evento(id,'fotografar','cartaz'),'activa');
  assert.equal(await evento(id,'fotografar','cartaz'),'activa');
  const primeiro = await consultar(jogador,'consultar');
  assert.equal(primeiro.activa.etapa,1);
  assert.deepEqual(primeiro.activa.secundarios,[{descricao:'Fotografa o cartaz',feito:true}]);
  assert.equal(await evento(id,'identificar','alvo-real'),'activa');
  const chave = randomUUID();
  assert.equal(await evento(id,'recolher','pista-b',chave),'activa');
  assert.equal(await evento(id,'identificar','alvo-real',chave),'activa');
  assert.equal(await evento(id,'identificar','alvo-errado'),'activa');
  assert.equal((await consultar(jogador,'consultar')).activa.etapa,2);
  assert.equal(await evento(id,'identificar','alvo-real'),'concluida');
  assert.equal(await evento(id,'identificar','alvo-real'),'concluida');
  const feito = await consultar(jogador,'consultar');
  assert.equal(feito.activa,null);
  assert.equal(feito.historico[0].kwanza,150000);
  assert.equal(feito.xp,300);
  assert.equal(feito.nivel,2);
  assert.deepEqual(feito.bens,['bem:teste']);
  assert.deepEqual((await db.query('select state from luanda_vida.players order by id')).rows,
   [{state:{balance:151000}},{state:{balance:500}}]);
  assert.equal((await db.query('select count(*)::int as total from luanda_missoes.rewards')).rows[0].total,1);
  await assert.rejects(consultar(jogador,'aceitar','TESTE-01'), /Campanha indisponível/);
  await consultar(jogador,'aceitar','TESTE-02');
  const segunda = await execucao(jogador,'TESTE-02');
  await evento(segunda,'iniciar','');
  assert.equal(await evento(segunda,'falhar',''),'falhada');
  await consultar(jogador,'aceitar','TESTE-03');
  const terceira = await execucao(jogador,'TESTE-03');
  await db.query("update luanda_missoes.runs set expira_em=now()-interval '1 second' where id=$1",[terceira]);
  assert.equal((await consultar(jogador,'consultar')).historico[0].estado,'expirada');
  await consultar(jogador,'aceitar','TESTE-03');
  assert.equal((await consultar(jogador,'abandonar','TESTE-03')).historico[0].estado,'abandonada');
  await db.exec(readFileSync(join(__dirname,'../supabase/migrations/20261210203441_lc001_kilamba.sql'),'utf8'));
  await assert.rejects(consultar(jogador,'aceitar','LC-001'),/Campanha indisponível/);
  await db.exec("update luanda_missoes.missions set publicada=true where id='LC-001'");
  await consultar(jogador,'aceitar','LC-001');
  const busca = async (id, acao, x=null, z=null, peao=null) => {
   await db.exec(`set role authenticated; set request.jwt.claim.sub = '${id}'`);
   try {
    return (await db.query('select public.luanda_kilamba($1,$2,$3,$4) as dados',[acao,x,z,peao])).rows[0].dados;
   } finally { await db.exec('reset role') }
  };
  await assert.rejects(busca(jogador,'iniciar'),/Vai a pé/);
  await db.query("update luanda_vida.players set state=state||'{\"pos\":[3892,21265],\"altitude\":0,\"pvp\":{\"emPe\":true}}' where id=$1",[jogador]);
  const iniciada = await busca(jogador,'iniciar');
  assert.equal(iniciada.estado,'activa');
  assert.equal(iniciada.peoes.length,3);
  assert.equal(await busca(outro,'consultar'),null);
  const saltoInvalido=await busca(jogador,'andar',3913,21310);
  assert.deepEqual(saltoInvalido.pos,iniciada.pos);
  await db.exec("update luanda_missoes.kilamba set suspeito=2,fase=30,inicio=now(),actualizado=now()-interval '500 milliseconds'");
  const passo=await busca(jogador,'andar',3892,21264);
  assert.deepEqual(passo.pos,[3892,21264]);
  assert.equal((await busca(jogador,'denunciar',null,null,0)).estado,'activa');
  await assert.rejects(busca(jogador,'denunciar',null,null,0),/Aguarda/);
  await db.exec("update luanda_missoes.kilamba set suspeito=0,fase=30,inicio=now(),retomar=now()");
  const denuncia=await busca(jogador,'denunciar',null,null,0);
  assert.equal(denuncia.estado,'concluida');
  assert.equal(await busca(jogador,'denunciar',null,null,0),null);
  const kilamba=await consultar(jogador,'consultar');
  assert.equal(kilamba.historico[0].kwanza,150000);
  assert.equal(kilamba.xp,600);
  console.log('Campanhas: permissões, dependências, alternativas, persistência, expiração e prémio idempotente validados.');
 } finally { await db.close() }
}

testar().catch(error => { console.error(error); process.exitCode = 1 });
