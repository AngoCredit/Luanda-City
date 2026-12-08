const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {criarTerrenoV42}=require('../docs/terreno-v42-runtime.js');
const folder=process.argv[2]||'/tmp/superficie';
const raw=fs.readFileSync(folder+'/luanda-ground-50m.bin');
const terrain=criarTerrenoV42(JSON.parse(fs.readFileSync(folder+'/manifest.json','utf8')),raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const meta=JSON.parse(fs.readFileSync(folder+'/manifest.json','utf8'));
assert.equal(terrain.altura(meta.bounds[0]-1,meta.bounds[1]),null);
const synthetic=new ArrayBuffer(8),v=new DataView(synthetic);[0,40,0,40].forEach((a,i)=>v.setInt16(i*2,a,true));
const s=criarTerrenoV42({bounds:[0,0,50,50],width:2,height:2,step:50},synthetic);
assert.equal(s.altura(25,25),2);assert.equal(s.declive(25,25,1,0).toFixed(2),'0.08');
const p={x:25,z:25,y:2};
assert.deepEqual(s.mover(p,1,0,.1,12,()=>false),p);
const moved=s.mover(p,1,0,.1,12);
assert(moved.x>25&&moved.y>2&&moved.pitch>0);
assert(Math.abs(Math.hypot(moved.x-25,moved.y-2)-1.2)<.00001);
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 try{
  await page.goto('http://127.0.0.1:8081/jogar.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.laboratorioV42?.ready,null,{timeout:60000});
  const state=()=>page.evaluate(()=>window.laboratorioV42);
  const a=await state();
  assert(a.groundN>100000&&a.buildingN>0);
  assert(Math.abs(a.y-terrain.altura(a.x,a.z))<.00001);
  async function move(){
   const a=await state();
   for(const key of ['w','d','s','a']){
    await page.keyboard.down(key);await page.waitForTimeout(600);await page.keyboard.up(key);
    const b=await state();if(Math.hypot(b.x-a.x,b.z-a.z)>.1){assert(Math.abs(b.y-terrain.altura(b.x,b.z))<.00001);return b;}
   }
   throw Error('Nenhum movimento válido');
  }
  await move();await page.locator('#mode').click();await page.waitForFunction(()=>window.laboratorioV42?.car);await move();
  await page.selectOption('#zona','talatona');
  await page.waitForFunction(()=>window.laboratorioV42?.x< -4000&&window.laboratorioV42?.z>12000,null,{timeout:60000});
  const b=await state();assert(b.groundN>150000&&b.buildingN>0);await move();
  await page.locator('#mode').click();await page.waitForFunction(()=>!window.laboratorioV42?.car);
  const before=await state();for(const key of ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']){
   const box=await page.locator('button[data-key="'+key+'"]').boundingBox();
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(600);await page.mouse.up();
   const after=await state();if(Math.hypot(after.x-before.x,after.z-before.z)>.1)break;
  }
  const after=await state();assert(Math.hypot(after.x-before.x,after.z-before.z)>.1);
  assert(Math.abs(after.y-terrain.altura(after.x,after.z))<.00001);
  assert(await page.evaluate(()=>!document.querySelector('canvas').getContext('webgl').isContextLost()));
  assert.deepEqual(errors,[]);
  console.log('OK: terreno GLB, altitude de runtime, dois setores, marcha, viatura, controlos por botões e WebGL');
 }finally{await page.screenshot({path:'/tmp/v42-piloto.png'}).catch(()=>{});await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
