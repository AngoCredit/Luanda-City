const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {PGlite}=require(path.resolve(process.argv[2]));

const docs=path.join(__dirname,'../docs');
const js=['agenda.js','horarios-missoes.js','luzes-missoes.js','biscates.js'].map(f=>fs.readFileSync(path.join(docs,f),'utf8')).join('\n');
const contexto=vm.createContext({distanciaCidade:()=>0});
const {missaoNoHorario,pontosLuzMissoes,progredirBiscate}=vm.runInContext(
 js+'\n({missaoNoHorario,pontosLuzMissoes,progredirBiscate})',contexto);
const hora={inicio:'08:00',fim:'17:00'},turno={inicio:'22:00',fim:'05:00'};
assert.equal(missaoNoHorario(hora,'07:59'),false);
assert.equal(missaoNoHorario(hora,'08:00'),true);
assert.equal(missaoNoHorario(hora,'17:00'),false);
assert.equal(missaoNoHorario(turno,'00:00'),true);
assert.equal(missaoNoHorario(turno,'05:00'),false);
const rota={id:'baixa-cultural',inicio:{x:1,z:2},fim:{x:3,z:4},ativo:true,horario:hora,premio:160,tempo:20};
assert.equal(pontosLuzMissoes([rota],{},'2026-12-10','07:59').length,0);
assert.equal(pontosLuzMissoes([rota],{ativo:{id:rota.id,desde:1}},'2026-12-10','17:00')[0].acao,'entregar');
const t=Date.parse('2026-12-10T07:00:00Z')/1000;
const args=(perfil,acao,quando)=>progredirBiscate(perfil,acao,rota.id,rota.inicio,quando,new Map(),[rota],'missoes');
assert.throws(()=>args({balance:100},'aceitar',t-1),/Início das/);
const recolhida=args(args({balance:100},'aceitar',t),'recolher',t);
assert.equal(args(recolhida,'entregar',t+10*3600).balance,260);

async function base(){
 const db=new PGlite();
 try{
  await db.exec(`
   create role anon;
   create role authenticated;
   create schema auth;
   create schema luanda_vida;
   create function auth.uid() returns uuid language sql as $$
    select '00000000-0000-4000-8000-000000000001'::uuid
   $$;
   create table luanda_vida.players(id uuid primary key,state jsonb);
   insert into luanda_vida.players values (auth.uid(),'{"balance":1000}');
   create table public.luanda_config(id int primary key, revisao int, mundo jsonb);
  `);
  const {horario,...semHorario}=rota;
  await db.query('insert into public.luanda_config values(1,1,$1)',[JSON.stringify({missoes:[{...semHorario,ganho:160}]})]);
  const ficheiro=fs.readdirSync(path.join(__dirname,'../supabase/migrations')).find(n=>n.endsWith('_horarios_missoes.sql'));
  await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',ficheiro),'utf8'));
  const {rows:[limites]}=await db.query(`
   select luanda_vida.missao_no_horario($1,'2026-12-10 07:00:00+00') as abre,
    luanda_vida.missao_no_horario($1,'2026-12-10 16:00:00+00') as fecha,
    luanda_vida.missao_no_horario($2,'2026-12-10 23:00:00+00') as noturno,
    mundo#>>'{missoes,0,horario,inicio}' as semente from public.luanda_config
  `,[JSON.stringify(hora),JSON.stringify(turno)]);
  assert.deepEqual(limites,{abre:true,fecha:false,noturno:true,semente:'08:00'});
  const alterar=intervalo=>db.exec(`update public.luanda_config set mundo=jsonb_set(mundo,'{missoes,0,horario}',
   jsonb_build_object('inicio',to_char((now() at time zone 'Africa/Luanda')+${intervalo[0]},'HH24:MI'),
   'fim',to_char((now() at time zone 'Africa/Luanda')+${intervalo[1]},'HH24:MI')))`);
  const fechada=()=>alterar(["interval '1 hour'","interval '2 hours'"]);
  const aberta=()=>alterar(["interval '-1 hour'","interval '1 hour'"]);
  const acao=(tipo,x,z)=>db.query('select luanda_vida.missao($1,$2,$3,$4) as estado',[tipo,rota.id,x,z]);
  await fechada();
  await assert.rejects(acao('aceitar',1,2),/hora de Luanda/);
  await aberta();
  await acao('aceitar',1,2);
  await fechada();
  await assert.rejects(acao('recolher',1,2),/hora de Luanda/);
  await aberta();
  await acao('recolher',1,2);
  await db.exec("update luanda_vida.players set state=jsonb_set(state,'{missoes,ativo,desde}',to_jsonb(floor(extract(epoch from now()))-40))");
  await fechada();
  const {rows:[resultado]}=await acao('entregar',3,4);
  assert.equal(resultado.estado.balance,1160);
  assert.equal(resultado.estado.missoes.ativo,null);
  await assert.rejects(acao('entregar',3,4),/indisponível/);
 } finally {await db.close()}
}
base().then(()=>console.log('Horário de Luanda: abertura, fecho, noite, permissões de início e pagamento após o fecho validados.'))
 .catch(e=>{console.error(e);process.exitCode=1});
