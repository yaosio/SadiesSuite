// Optional focused browser smoke test. No full-suite browser runs for an ordinary content edit.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {halfExtents} from '../packages/model/index.js';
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
 for(const [name,opts] of [['desktop',{viewport:{width:1200,height:800}}],['tablet',{viewport:{width:820,height:1180},isMobile:true,hasTouch:true,deviceScaleFactor:1}],['phone',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}],['landscape',{viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1}]]){
  const page=await browser.newPage(opts);
  page.on('pageerror',e=>errors.push(name+' '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(name+' '+m.text())});
  await page.goto(url+'/',{waitUntil:'load'});
  await page.waitForURL('**/apps/workshop/');
  assert.match(await page.locator('script[type=module]').getAttribute('src'),/v=0\.9\.31$/);
  assert.match(await page.locator('link[rel=stylesheet]').getAttribute('href'),/v=0\.9\.31$/);
  await page.locator('#workbench').waitFor();await page.waitForTimeout(150);
  assert.equal(await page.locator('#notice').isVisible(),false);assert.equal(await page.locator('#finish-toggle').count(),0);
  const before=await page.locator('#workbench').screenshot();
  await page.screenshot({path:resolve(root,'test-results/'+name+'.png')});
  const initialHeading=await page.locator('#heading').textContent();
  assert.equal(await page.locator('.camera-cluster #camera-tools-toggle').count(),1);
  assert.equal(await page.locator('#camera-tools-toggle').textContent(),'View');
  await page.locator('#camera-tools-toggle').click();
  const cameraPanel=await page.locator('#camera-advanced').boundingBox();
  const compass=await page.locator('.orientation').boundingBox(),fullscreen=await page.locator('#fullscreen').boundingBox();
  const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
  assert.equal(overlaps(cameraPanel,compass),false,'expanded view tools clear compass');
  assert.equal(overlaps(cameraPanel,fullscreen),false,'expanded view tools clear fullscreen');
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
  // A horizontal swipe on empty workbench must not accidentally turn isometric.
  const headingBeforeSwipe=await page.locator('#heading').textContent(),sw=opts.viewport;
  if(opts.hasTouch){
   const touch=await page.context().newCDPSession(page);
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sw.width*.3,y:sw.height*.3,id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sw.width*.65,y:sw.height*.3,id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{await page.mouse.move(sw.width*.3,sw.height*.3);await page.mouse.down();await page.mouse.move(sw.width*.65,sw.height*.3,{steps:5});await page.mouse.up()}
  assert.equal(await page.locator('#heading').textContent(),headingBeforeSwipe,'isometric swipe does not turn');
  if(await page.locator('#camera-advanced').isVisible())await page.locator('#camera-tools-toggle').click();
  await page.locator('#pieces-toggle').click();await page.locator('[data-shape=block]').click();assert.match(await page.locator('#placement-text').textContent(),/Tap to place Block/);
  const work=await page.locator('#workbench').boundingBox();
  const placeAt={x:work.x+work.width*.60,y:work.y+work.height*.40};
  if(opts.hasTouch){
   const touch=await page.context().newCDPSession(page);
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...placeAt,id:1}]});
   await page.waitForFunction(()=>document.querySelector('#placement-text').textContent==='Release to place Block');
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.mouse.move(placeAt.x,placeAt.y);await page.mouse.down();
   await page.waitForFunction(()=>document.querySelector('#placement-text').textContent==='Release to place Block');await page.mouse.up();
  }
  const saved=()=>page.evaluate(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))||'{"pieces":[]}'));
  let doc=await saved();assert.equal(doc.pieces.length,1);assert.equal(doc.pieces[0].shape,'block');assert.equal(await page.locator('#placement-hint').isVisible(),false);
  await page.locator('#paint-tool').click();await page.locator('[data-color=coral]').click();doc=await saved();assert.equal(doc.pieces[0].color,'coral');assert.equal(doc.pieces[0].material,'timber');
  await page.locator('#textures-toggle').click();await page.locator('[data-material=stone]').click();await page.locator('#textures-toggle').click();doc=await saved();assert.equal(doc.pieces[0].material,'stone');assert.equal(doc.pieces[0].color,'coral');
  await page.locator('#custom-color').evaluate(el=>{el.value='#507bbd';el.dispatchEvent(new Event('change',{bubbles:true}))});
  doc=await saved();assert.equal(doc.pieces[0].tint,'#507bbd');assert.equal(doc.pieces[0].material,'stone');
  await page.locator('#paint-tool').click();
  // Resize by pulling the projected width handle, not through a screen slider.
  const handle=page.locator('#resize-handles button[data-axis="0"]');await handle.waitFor({state:'visible'});await page.screenshot({path:resolve(root,'test-results/'+name+'-selected.png')});
  const han=await handle.boundingBox(),angle=await handle.evaluate(el=>parseFloat(el.style.getPropertyValue('--angle')));
  const hx=han.x+han.width/2,hy=han.y+han.height/2,dx=Math.cos(angle)*28,dy=Math.sin(angle)*28;
  if(opts.hasTouch){
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:hx,y:hy,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:hx+dx,y:hy+dy,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{await page.mouse.move(hx,hy);await page.mouse.down();await page.mouse.move(hx+dx,hy+dy,{steps:6});await page.mouse.up()}
  await page.waitForFunction(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))).pieces[0].size[0]>1);
  doc=await saved();assert.ok(doc.pieces[0].size[0]>1);
  await page.locator('#object-menu').click();assert.equal(await page.locator('#edit-panel').getAttribute('data-layout'),'strip');assert.ok((await page.locator('#edit-panel').boundingBox()).height<=56,'one compact row');const flipLocation=await page.locator('#flip-piece').boundingBox();await page.screenshot({path:resolve(root,'test-results/'+name+'-actions.png')});await page.locator('#rotate-piece').click();doc=await saved();assert.equal(doc.pieces[0].rotation,1);
  await page.locator('#flip-piece').click();assert.equal((await saved()).pieces[0].tilt,1);assert.deepEqual(await page.locator('#flip-piece').boundingBox(),flipLocation,'stable flip button does not move after orientation changes');
  await page.locator('#copy-piece').click();assert.equal((await saved()).pieces.length,2);
  await page.locator('#undo').click();assert.equal((await saved()).pieces.length,1);
  await page.locator('#redo').click();assert.equal((await saved()).pieces.length,2);
  // A real finger drawing across two pieces should preserve base finishes and be one undoable stroke.
  const beforeBrush=await saved();
  await page.locator('#paint-tool').click();if(await page.locator('#brush-mode').getAttribute('aria-pressed')!=='true')await page.locator('#brush-mode').click();await page.locator('[data-color=ochre]').click();
  const bounds=await page.locator('#workbench').boundingBox(),a=Math.PI/4,b=Math.asin(1/Math.sqrt(3));
  const span=13*Math.max(1,1.05/(bounds.width/bounds.height)),pixels=bounds.height/span;
  // Aim at actual visible top-face centers, not occluded volume centers.
  const screen=p=>[bounds.x+bounds.width/2+(p.position[0]*Math.cos(a)-p.position[2]*Math.sin(a))*pixels,bounds.y+bounds.height/2-(-p.position[0]*Math.sin(a)*Math.sin(b)+(p.position[1]+halfExtents(p)[1])*Math.cos(b)-p.position[2]*Math.cos(a)*Math.sin(b))*pixels];
  const [start,finish]=beforeBrush.pieces.map(screen);const beforeBrushPixels=await page.locator('#workbench').screenshot();
  // Brush circles are separate 44px touch targets and each new gesture
  // stores its chosen width, without changing base finish or prior art.
  assert.equal(await page.locator('#brush-sizes').isVisible(),true);
  for(const width of [40,224]){
   const button=page.locator('[data-brush-width="'+width+'"]'),size=await button.boundingBox();
   assert.ok(size.width>=44&&size.height>=44);
   await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
   if(opts.hasTouch)await page.touchscreen.tap(...start);else await page.mouse.click(...start);
   await page.waitForFunction(w=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')).pieces[0].art.some(s=>s.width===w),width);
   await page.locator('#undo').click();assert.deepEqual(await saved(),beforeBrush);
  }
  await page.locator('[data-brush-width="112"]').click();
  if(opts.hasTouch){
   const touch=await page.context().newCDPSession(page);
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start[0],y:start[1],id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:finish[0],y:finish[1],id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{await page.mouse.move(...start);await page.mouse.down();await page.mouse.move(...finish,{steps:8});await page.mouse.up()}
  await page.waitForFunction(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))).pieces.every(p=>p.art?.length>0));
  const artwork=await saved();assert.ok(artwork.pieces.every(p=>p.art.every(s=>s.width===112)));assert.deepEqual(artwork.pieces.map(({art,...rest})=>rest),beforeBrush.pieces.map(({art,...rest})=>rest),'drawing preserves base appearance');
  await page.waitForTimeout(100);assert.notDeepEqual(await page.locator('#workbench').screenshot(),beforeBrushPixels,'actual surface marks render');await page.screenshot({path:resolve(root,'test-results/'+name+'-drawing.png')});
  await page.locator('#paint-tool').click();
  // Change the base color and texture under the drawing. The marks survive.
  await page.mouse.click(...start);await page.locator('#paint-tool').click();assert.equal(await page.locator('#brush-sizes').isVisible(),false);await page.locator('[data-color=azure]').click();
  assert.deepEqual((await saved()).pieces.map(p=>p.art),artwork.pieces.map(p=>p.art));
  await page.locator('#textures-toggle').click();await page.locator('[data-material=plaster]').click();
  assert.deepEqual((await saved()).pieces.map(p=>p.art),artwork.pieces.map(p=>p.art));
  await page.locator('#undo').click();await page.locator('#undo').click();assert.deepEqual(await saved(),artwork);
  await page.locator('#paint-tool').click();
  await page.locator('#undo').click();assert.deepEqual(await saved(),beforeBrush);

  // Join two authored pieces using the contextual action, then move the
  // whole result with a single real pointer gesture.
  const beforeGroup=await saved(),centers=beforeGroup.pieces.map(screen);
  const tapAt=async point=>{if(opts.hasTouch)await page.touchscreen.tap(...point);else await page.mouse.click(...point)};
  await tapAt(centers[0]);await page.locator('#object-menu').click();await page.locator('#group-action').click();
  assert.match(await page.locator('#group-hint-text').textContent(),/1 piece/);
  await tapAt(centers[1]);assert.match(await page.locator('#group-hint-text').textContent(),/2 pieces/);
  await page.locator('#confirm-group').click();
  const joined=await saved();assert.equal(joined.groups.length,1);assert.equal(joined.groups[0].ids.length,2);
  const grab=centers[0],drop=[bounds.x+bounds.width*.31,bounds.y+bounds.height*.60];
  if(opts.hasTouch){
   const touch=await page.context().newCDPSession(page);
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:grab[0],y:grab[1],id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:drop[0],y:drop[1],id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{await page.mouse.move(...grab);await page.mouse.down();await page.mouse.move(...drop,{steps:5});await page.mouse.up()}
  const moved=await saved();const delta=moved.pieces[0].position.map((v,i)=>v-joined.pieces[0].position[i]);
  assert.ok(delta.some(v=>Math.abs(v)>.001),'group actually moved');
  for(let i=0;i<3;i++)assert.ok(Math.abs(moved.pieces[1].position[i]-joined.pieces[1].position[i]-delta[i])<1e-7,'both pieces move equally');
  await page.locator('#undo').click();assert.deepEqual(await saved(),joined);
  await page.locator('#redo').click();assert.deepEqual(await saved(),moved);
  await page.locator('#undo').click();assert.deepEqual(await saved(),joined);
  // The parts remain editable within the group. Ungroup is an undoable edit.
  await page.locator('#object-menu').click();await page.locator('#edit-group').click();
  assert.ok(await page.locator('#group-edit-hint').isVisible());await page.locator('#resize-handles [data-axis="0"]').waitFor({state:'visible'});
  await page.locator('#finish-group-edit').click();
  await page.locator('#object-menu').click();await page.locator('#group-action').click();
  assert.equal((await saved()).groups.length,0);
  await page.locator('#undo').click();assert.deepEqual(await saved(),joined);
  if(name==='desktop'||name==='phone'){
   // Export just the group, add its file back without replacing the build.
   if(!(await page.locator('#save-object').isVisible()))await page.locator('#object-menu').click();
   await page.locator('#save-object').click();assert.equal(await page.locator('#project-title').textContent(),'Save object');
   await page.locator('#project-name').fill('Reusable toy');
   const exporting=page.waitForEvent('download');await page.locator('#download-project').click();
   const exportFile=await exporting,objectBytes=await readFile(await exportFile.path()),asset=JSON.parse(objectBytes.toString());
   assert.equal(asset.name,'Reusable toy');assert.equal(asset.model.pieces.length,2);assert.equal(asset.model.groups.length,1);
   assert.deepEqual(await saved(),joined,'saving an object does not alter the original build');
   await page.locator('#close-projects').click();await page.locator('#projects-toggle').click();
   await page.locator('#object-file-input').setInputFiles({name:'Reusable toy.sadie.json',mimeType:'application/json',buffer:objectBytes});
   await page.waitForFunction(()=>document.querySelector('#placement-text').textContent==='Tap to place Reusable toy');
   await tapAt([bounds.x+bounds.width*.30,bounds.y+bounds.height*.65]);
   const copies=await saved();assert.equal(copies.pieces.length,4);assert.equal(copies.groups.length,2);
   assert.equal(new Set(copies.pieces.map(p=>p.id)).size,4);
   await page.locator('#undo').click();assert.deepEqual(await saved(),joined);
  }
  if(await page.locator('#deselect').isVisible())await page.locator('#deselect').click();
  await page.waitForTimeout(200);
  await page.screenshot({path:resolve(root,'test-results/'+name+'-pieces.png')});
  await page.reload({waitUntil:'load'});
  assert.match(await page.locator('#workbench').getAttribute('aria-label'),/2 pieces/);
  await page.locator('#projects-toggle').click();await page.locator('#project-card').waitFor({state:'visible'});
  await page.locator('#project-cloud-tab').click();await page.locator('#cloud-panel').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('#cloud-connect').disabled);await page.locator('#project-files-tab').click();
  assert.equal(await page.locator('#save-status').textContent(),'Saved on this device');
  // On desktop, round-trip through an actual browser download and file input.
  if(name==='desktop'){
   const original=await saved();
   await page.locator('#project-name').fill('Sadie test creation');
   const downloading=page.waitForEvent('download');await page.locator('#download-project').click();
   const download=await downloading;assert.equal(download.suggestedFilename(),'Sadie test creation.sadie.json');
   const file=await readFile(await download.path());const envelope=JSON.parse(file.toString());
   assert.equal(envelope.name,'Sadie test creation');assert.deepEqual(envelope.model,original);
   await page.locator('#project-file').setInputFiles({name:'bad.sadie.json',mimeType:'application/json',buffer:Buffer.from('not a project')});
   await page.waitForFunction(()=>document.querySelector('#project-message').dataset.error==='true');
   assert.deepEqual(await saved(),original,'invalid imports preserve the current creation');
   const beforeImportPixels=await page.locator('#workbench').screenshot();
   const other=structuredClone(envelope);other.name='Different shape';other.model.pieces[0].shape='sphere';
   await page.locator('#project-file').setInputFiles({name:'different.sadie.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(other))});
   await page.waitForFunction(()=>document.querySelector('#project-name').value==='Different shape');
   assert.equal((await saved()).pieces[0].shape,'sphere');await page.waitForTimeout(120);
   assert.notDeepEqual(await page.locator('#workbench').screenshot(),beforeImportPixels);
   await page.locator('#restore-project').click();assert.deepEqual(await saved(),original);

   await page.locator('#new-project').click();assert.equal((await saved()).pieces.length,0);
   await page.locator('#project-file').setInputFiles({name:'test.sadie.json',mimeType:'application/json',buffer:file});
   await page.waitForFunction(()=>document.querySelector('#project-name').value==='Sadie test creation');
   assert.deepEqual(await saved(),original);
   await page.locator('#restore-project').click();assert.equal((await saved()).pieces.length,0);
   await page.locator('#restore-project').click();assert.deepEqual(await saved(),original);
   await page.reload({waitUntil:'load'});assert.match(await page.locator('#workbench').getAttribute('aria-label'),/2 pieces/);
   await page.locator('#projects-toggle').click();assert.equal(await page.locator('#project-name').inputValue(),'Sadie test creation');
   // Headless Chromium has no OS share target. Test the adapter's real
   // click-to-share plumbing with a fake native target that accepts text only.
   await page.locator('#close-projects').click();
   await page.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{value:data=>data.files?.[0]?.type==='text/plain',configurable:true});
    Object.defineProperty(navigator,'share',{value:async data=>{window.__capturedShare={name:data.files[0].name,body:await data.files[0].text()}},configurable:true});
   });
   await page.locator('#projects-toggle').click();await page.locator('#share-project').click();
   await page.waitForFunction(()=>!!window.__capturedShare);
   const shared=await page.evaluate(()=>window.__capturedShare);
   assert.equal(shared.name,'Sadie test creation.sadie.txt');assert.deepEqual(JSON.parse(shared.body).model,original);

  }
  await page.locator('#close-projects').click();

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
 // Two differently shaped pieces sharing the same camera ray. Repeated taps must
 // reach the hidden one; dragging its real mesh must not persist until release.
 const stackPage=await browser.newPage({viewport:{width:1000,height:700}});
 const fixture={version:1,nextId:3,pieces:[
  {id:'p1',shape:'slab',color:'wood',position:[0,.5,0],size:[1,1,1],rotation:0,tilt:0},
  {id:'p2',shape:'block',color:'coral',position:[1.25,1.75,1.25],size:[1,1,1],rotation:0,tilt:0}]};
 await stackPage.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v1',JSON.stringify(doc)),fixture);
 await stackPage.goto(url+'/apps/workshop/');await stackPage.waitForTimeout(200);
 const cx=500,cy=350-.5*Math.sqrt(2/3)*700/13;
 await stackPage.mouse.click(cx,cy);await stackPage.locator('#cycle-piece').waitFor({state:'visible'});
 assert.equal(await stackPage.locator('#cycle-piece').textContent(),'1/2');
 await stackPage.mouse.click(cx,cy);
 await stackPage.waitForFunction(()=>document.querySelector('#cycle-piece').textContent==='2/2');
 assert.equal(await stackPage.locator('#cycle-piece').textContent(),'2/2');
 await stackPage.locator('#object-menu').click();assert.equal(await stackPage.locator('#piece-name').textContent(),'Slab');
 await stackPage.locator('#object-menu').click();
 const stackSaved=()=>stackPage.evaluate(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))));
 const beforeDrag=await stackSaved(),beforePixels=await stackPage.locator('#workbench').screenshot();
 await stackPage.mouse.move(cx,cy);await stackPage.mouse.down();await stackPage.mouse.move(cx+150,cy+95,{steps:5});
 await stackPage.waitForTimeout(80);
 assert.deepEqual(await stackSaved(),beforeDrag,'drag preview does not persist');
 assert.notDeepEqual(await stackPage.locator('#workbench').screenshot(),beforePixels,'drag renders a live preview');
 await stackPage.mouse.up();
 assert.notDeepEqual((await stackSaved()).pieces[0].position,beforeDrag.pieces[0].position);
 await stackPage.close();console.log('Overlapping-piece selection and live drag passed.');
 assert.deepEqual(errors,[]);console.log('No page errors.');
}finally{await browser.close();server.close();}
