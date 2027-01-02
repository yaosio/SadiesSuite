import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844};
try{
 const h={id:'p0',kind:'house',anchor:[-8.75,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:8},(_,i)=>[i,0])},plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[h]}),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test&storybook=1',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),cdp=await page.context().newCDPSession(page),touch=(type,pts,timestamp)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1})),...(timestamp!==undefined?{timestamp}:{})});
 await page.locator('#home').tap();await page.waitForTimeout(200);const initial=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.36/initial.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.36)<.02);
 const v=JSON.parse((await stats()).view),project=(x,z,y=2.25)=>{const q=directWorld(h,x,z);return projectWorldPoint(v,rect,[q[0],y,q[1]])};
 await page.locator('#brushes [data-brush=shape]').tap();
 async function drag(from,to,expected,hold=false){
  assert.ok([from,to].every(([x,y])=>x>12&&x<378&&y>70&&y<740),JSON.stringify({from,to,v}));
  const time=Date.now()/1000,delay=hold?.35:.035;await touch('touchStart',[from],time);if(hold)await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');const step=.25;await touch('touchMove',[[from[0]+(to[0]-from[0])*step,from[1]+(to[1]-from[1])*step]],time+delay);
  await page.waitForFunction(g=>document.querySelector('#town').dataset.shapeGrip===g,expected,{timeout:10000});let d=await stats();assert.equal(d.shapeIntentSource,hold&&expected==='clay'?'hold':'motion',JSON.stringify(d));for(let i=2;i<=12;i++){const f=step+(1-step)*(i-1)/11;await touch('touchMove',[[from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f]],time+delay+i*.050);await page.waitForTimeout(45);assert.equal((await stats()).shapeGrip,expected)}
  await touch('touchEnd',[],time+delay+.8);await page.waitForTimeout(200)
 }
 const start=project(17.5,0);
 await drag(start,project(17.5,-5),'edge');const quick=loadDirectPlan(await read());assert.ok(!quick.places[0].joints&&!quick.places[0].cage,'quick sideways pull must never bend');if(JSON.stringify(quick)!==JSON.stringify(plan)){await page.locator('#undo').tap();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].cells.length===8)}
 await drag(start,project(17.5,-5),'clay',true);const curved=loadDirectPlan(await read());assert.ok(curved.places[0].joints||curved.places[0].cage);assert.equal(curved.places[0].cells.length,8);await page.screenshot({path:resolve(root,'test-results/direct-quick-bend.png'),timeout:90000});
 await page.locator('#undo').tap();await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].joints);assert.deepEqual(loadDirectPlan(await read()),plan);
 await drag(start,project(21.5,0),'edge');const grown=loadDirectPlan(await read());assert.ok(grown.places[0].cells.length>8&&!grown.places[0].joints);await page.locator('#undo').tap();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].cells.length===8);
 assert.deepEqual(loadDirectPlan(await read()),plan);
 // A slower player can rest on a roof tip before deciding to pull straight out.
 await drag(start,project(21.5,0),'edge',true);const heldGrow=loadDirectPlan(await read());assert.ok(heldGrow.places[0].cells.length>8&&!heldGrow.places[0].joints);
 await page.locator('#undo').tap();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].cells.length===8);
 // Pull from the terminal roof off its middle axis: side trim must not steal the end.
 const corner=project(17.5,.72,2.25);
 await drag(corner,project(21.5,.72,2.25),'edge');const cornerGrow=loadDirectPlan(await read());assert.ok(cornerGrow.places[0].cells.length>8&&!cornerGrow.places[0].joints);
 await page.locator('#undo').tap();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].cells.length===8);
 assert.deepEqual(loadDirectPlan(await read()),plan);assert.deepEqual(errors,[]);console.log('Actual quick sideways roof-tip pull cannot bend; stationary hold then sideways pull bends. Outward pull grows. Held straight pull and off-center roof tip also grow; intentions stay locked and Undo is exact.');
 await page.close()
}finally{await browser.close();server.close()}
