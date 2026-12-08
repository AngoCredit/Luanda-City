const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.goto('http://127.0.0.1:8080',{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('#acesso-visitante').click({timeout:30000});
  await page.waitForFunction(()=>!document.querySelector('#acesso-overlay').open,null,{timeout:120000});
  await page.waitForTimeout(3000);
  assert(await page.getByLabel('Vista 3D da Grande Luanda').isVisible());
  assert(await page.evaluate(()=>{const gl=document.querySelector('canvas[aria-label="Vista 3D da Grande Luanda"]').getContext('webgl');return !!gl&&!gl.isContextLost()}));
  await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');
  await page.waitForTimeout(1000);
  assert.deepEqual(errors,[]);
  console.log('OK: Chromium, WebGL, entrada visitante e input');
 }finally{
  await page.screenshot({path:'/tmp/luanda-v4.png'}).catch(()=>{});
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
