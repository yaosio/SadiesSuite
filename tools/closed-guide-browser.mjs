import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';
import {emptyDirectPlan,unpackDirectSave,loadDirectPlan} from '../packages/model/index.js';import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'},server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
try{for(const [width,height] of [[1180,800],[390,824]]){
 const touch=width<500,page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const key=touch?'sadies-direct-nature-discover-patient-v3':'sadies-direct-nature-discover-curious-v4';await page.addInitScript(({key,p})=>localStorage.setItem(key,JSON.stringify(p)),{key,p:emptyDirectPlan(41)});
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/nature-town.html?'+(touch?'patient=1':'discover=1&curious=1')+'&direct-test=1&nature-test=1&path-speed=4');
 await page.waitForFunction(()=>window.natureLab&&document.querySelector('#town').dataset.view);
 await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,740);await page.waitForTimeout(280);await page.locator('[data-brush=path]')[touch?'tap':'click']();
 const canvas=page.locator('#town'),guide=page.locator('.path-intent-guide .line'),view=JSON.parse(await canvas.getAttribute('data-view')),rect={left:0,top:0,width,height},project=p=>projectWorldPoint(view,rect,[p[0],0,p[1]]),cdp=touch?await page.context().newCDPSession(page):null;
 const finger=async(type,xy)=>touch?cdp.send('Input.dispatchTouchEvent',{type:({down:'touchStart',move:'touchMove',up:'touchEnd'})[type],touchPoints:xy?[{x:xy[0],y:xy[1],id:1}]:[]}):(xy&&await page.mouse.move(...xy),type==='down'?await page.mouse.down():type==='up'?await page.mouse.up():null);
 const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),before=await saved(),rx=5,rz=touch?3.8:5,origin=[rx,0];
 await finger('down',project(origin));for(let i=1;i<=35;i++){const a=(2*Math.PI-(touch?.13:0))*i/35;await finger('move',project([rx*Math.cos(a),rz*Math.sin(a)]))}
 await page.waitForFunction(()=>+document.querySelector('#town').dataset.pathGuidePoints>=5);
 assert.equal(+await canvas.getAttribute('data-roads'),0);assert.equal(+await canvas.getAttribute('data-path-route-probes'),0);assert.deepEqual(await saved(),before);
 const held=await guide.getAttribute('points');assert.ok(held.split(' ').length>=5,'closure should not retract the actual guide');await finger('up');
 await page.waitForFunction(()=>+document.querySelector('#town').dataset.committedPathTotal>10);
 const authored=await page.evaluate(()=>natureLab().plan),roads=authored.roads.filter(r=>!r.autoFor);assert.ok(roads.length>=10&&roads.length<=64);
 assert.deepEqual(roads[0].a,roads.at(-1).b);assert.ok(roads.every((r,i)=>!i||r.a[0]===roads[i-1].b[0]&&r.a[1]===roads[i-1].b[1]));
 assert.ok(roads.some(r=>r.b[0]<-3.5)&&roads.some(r=>r.b[1]<-2.5));
 await page.waitForFunction(()=>+document.querySelector('#town').dataset.committedPathTotal===0,{}, {timeout:30000});
 const styled=await page.evaluate(()=>natureLab().roads);assert.ok(styled.every(r=>r.surface!=='raceway'&&r.natureSurface!=='raceway'),JSON.stringify(styled));
 assert.deepEqual(loadDirectPlan(unpackDirectSave(await saved())),authored);await page.locator('#undo')[touch?'tap':'click']();
 await page.waitForFunction(()=>natureLab().plan.roads.length===0);assert.deepEqual(await saved(),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({width,guidePoints:held.split(' ').length,roads:roads.length,exactClosure:roads.at(-1).b,seed:authored.seed,errors}));await page.close()
}}finally{await browser.close();server.close()}
