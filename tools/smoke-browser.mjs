// Optional focused browser smoke test. No full-suite browser runs for an ordinary content edit.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
  let path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(path!==root&&!path.startsWith(root+'/'))throw Error('invalid path');
  if(path===root||req.url.endsWith('/'))path=resolve(path,'index.html');
  const body=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const args=process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[];
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args,headless:true});
const errors=[];
await mkdir(resolve(root,'test-results'),{recursive:true});
try{
 for(const [name,opts] of [['desktop',{viewport:{width:1200,height:800}}],['tablet',{viewport:{width:820,height:1180},isMobile:true,hasTouch:true,deviceScaleFactor:1}],['phone',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}]]){
  const page=await browser.newPage(opts);
  page.on('pageerror',e=>errors.push(name+' '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(name+' '+m.text())});
  await page.goto(url+'/',{waitUntil:'load'});
  await page.waitForURL('**/apps/workshop/');
  await page.locator('#workbench').waitFor();await page.waitForTimeout(150);
  assert.equal(await page.locator('#notice').isVisible(),false);
  const before=await page.locator('#workbench').screenshot();
  await page.screenshot({path:resolve(root,'test-results/'+name+'.png')});
  const initialHeading=await page.locator('#heading').textContent();
  await page.locator('#turn-right').click();assert.notEqual(await page.locator('#heading').textContent(),initialHeading);
  await page.locator('#zoom-in').click();assert.match(await page.locator('#camera-status').textContent(),/122%/);
  const after=await page.locator('#workbench').screenshot();assert.notDeepEqual(before,after,'camera changes visible pixels');
  await page.locator('#free').click();assert.equal(await page.locator('#free').getAttribute('aria-pressed'),'true');
  const box=await page.locator('#workbench').boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.8,box.y+box.height*.6,{steps:5});await page.mouse.up();
  await page.locator('#pan').click();assert.equal(await page.locator('#pan').getAttribute('aria-pressed'),'true');
  await page.locator('#home').click();assert.equal(await page.locator('#camera-status').textContent(),'Free view · 100% zoom');
  await page.locator('#restricted').click();assert.equal(await page.locator('#heading').textContent(),initialHeading);
  if(opts.hasTouch){
   const cdp=await page.context().newCDPSession(page),x=box.x+box.width*.5,y=box.y+box.height*.5;
   const points=r=>[{x:x-r,y,id:1},{x:x+r,y,id:2}];
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(26)});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(52)});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.notEqual(await page.locator('#camera-status').textContent(),'Isometric · 100% zoom','two-finger pinch must zoom');
  }
  // Build in the real UI, not through a test-only model API.
  await page.locator('#home').click();
  await page.locator('[data-shape=block]').click();
  const work=await page.locator('#workbench').boundingBox();
  await page.mouse.click(work.x+work.width*.60,work.y+work.height*.40);
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v1')||'{"pieces":[]}'));
  let doc=await saved();assert.equal(doc.pieces.length,1);assert.equal(doc.pieces[0].shape,'block');
  await page.locator('[data-color=coral]').click();doc=await saved();assert.equal(doc.pieces[0].color,'coral');assert.equal(doc.pieces[0].material,'timber');
  await page.locator('#finish-toggle').click();
  await page.locator('[data-material=stone]').click();doc=await saved();assert.equal(doc.pieces[0].material,'stone');assert.equal(doc.pieces[0].color,'coral');
  await page.locator('#custom-color').evaluate(el=>{el.value='#507bbd';el.dispatchEvent(new Event('change',{bubbles:true}))});
  doc=await saved();assert.equal(doc.pieces[0].tint,'#507bbd');assert.equal(doc.pieces[0].material,'stone');
  await page.locator('#finish-toggle').click();
  await page.locator('#rotate-piece').click();doc=await saved();assert.equal(doc.pieces[0].rotation,1);
  await page.locator('#flip-piece').click();assert.equal((await saved()).pieces[0].tilt,1);
  await page.locator('#width').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
  doc=await saved();assert.equal(doc.pieces[0].size[0],2);
  await page.locator('#copy-piece').click();assert.equal((await saved()).pieces.length,2);
  await page.locator('#undo').click();assert.equal((await saved()).pieces.length,1);
  await page.locator('#redo').click();assert.equal((await saved()).pieces.length,2);
  if(await page.locator('#deselect').isVisible())await page.locator('#deselect').click();
  await page.waitForTimeout(200);
  await page.screenshot({path:resolve(root,'test-results/'+name+'-pieces.png')});
  await page.reload({waitUntil:'load'});
  assert.match(await page.locator('#workbench').getAttribute('aria-label'),/2 pieces/);
  assert.ok(await page.locator('#camera-status').isVisible());
  async function safeOverlay(){
   const head=await page.locator('.top').boundingBox(),compass=await page.locator('.orientation').boundingBox(),status=await page.locator('footer').boundingBox();
   assert.ok(compass.y>=head.y+head.height,'compass overlaps top controls');
   assert.ok(status.y>=head.y+head.height,'zoom status overlaps top controls');
  }
  await safeOverlay();
  assert.ok(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth+1),'no horizontal overflow');
  if(await page.evaluate(()=>document.fullscreenEnabled)){
   await page.locator('#fullscreen').click();
   await page.waitForFunction(()=>!!document.fullscreenElement);
   assert.equal(await page.locator('#fullscreen').getAttribute('aria-pressed'),'true');await safeOverlay();
   await page.locator('#fullscreen').click();
   await page.waitForFunction(()=>!document.fullscreenElement);
   assert.equal(await page.locator('#fullscreen').getAttribute('aria-pressed'),'false');
  }
  console.log(name+': render, camera buttons, drag, reset'+(opts.hasTouch?', touch pinch':'')+' passed');
  await page.close();
 }
 assert.deepEqual(errors,[]);console.log('No page errors.');
}finally{await browser.close();server.close();}
