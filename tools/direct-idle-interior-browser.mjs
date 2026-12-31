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
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),cdp=await page.context().newCDPSession(page),touch=(type,pts,timestamp)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1})),...(timestamp!==undefined?{timestamp}:{})});

 await page.locator('#home').tap();await page.waitForTimeout(200);
 let initial=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(2/initial.zoom)/.0015);await page.locator('#roof-view').tap();
 await page.waitForFunction(()=>document.querySelector('#town').dataset.interiorReady==='true',{},{timeout:40000});
 await page.locator('#roof-view').tap();await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)<.05);
 initial=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.36/initial.zoom)/.0015);
 await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.36)<.02);
 const v=JSON.parse((await stats()).view),project=(x,z,y=2.25)=>{const q=directWorld(h,x,z);return projectWorldPoint(v,rect,[q[0],y,q[1]])};
 await page.locator('#brushes [data-brush=shape]').tap();
 const from=project(17.5,0),to=project(21.5,0);
 assert.ok([from,to].every(([x,y])=>x>12&&x<378&&y>70&&y<740),JSON.stringify({from,to,v}));
 const requests=Number((await stats()).interiorRequests),time=Date.now()/1000;
 await touch('touchStart',[from],time);await touch('touchMove',[[from[0]+(to[0]-from[0])*.25,from[1]+(to[1]-from[1])*.25]],time+.035);
 await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='edge');
 for(let i=2;i<=12;i++){const f=.25+.75*(i-1)/11;await touch('touchMove',[[from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f]],time+.035+i*.05);await page.waitForTimeout(45)}
 await page.waitForTimeout(700);const held=await stats();assert.equal(Number(held.interiorRequests),requests);assert.equal(held.interiorBusy,'false');assert.equal(Number(held.interiorPieces),0);assert.ok(Number(held.rooms)>8);
 await touch('touchEnd',[],time+1.6);await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.interiorRequests)>n,requests,{timeout:30000});
 const idle=await stats();assert.equal(Number(idle.interiorPieces),0);assert.ok(Number(idle.rooms)>8);
 initial=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(2/initial.zoom)/.0015);await page.locator('#roof-view').tap();
 await page.waitForFunction(()=>document.querySelector('#town').dataset.interiorReady==='true',{},{timeout:40000});
 assert.ok(Number((await stats()).interiorZones)>0);assert.deepEqual(errors,[]);console.log('Actual touch: previously inspected interior stays entirely asleep throughout exterior growth. Release starts idle model, visible inspection takes priority.');
}finally{await browser.close();server.close()}
