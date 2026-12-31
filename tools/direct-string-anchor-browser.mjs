import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld,directDoor} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
async function open(p,roads=[]){
 const fixture=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:roads.length,roads,places:[p]}),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(v=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(v)),fixture);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 await page.locator('#home').tap();await page.waitForTimeout(150);const v=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.30/v.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.30)<.02);
 await page.locator('#brushes [data-brush=shape]').tap();
 async function bend(x,z,delta){const vv=JSON.parse((await stats()).view),a=directWorld(p,x,z),from=projectWorldPoint(vv,rect,[a[0],1.03,a[1]]),to=projectWorldPoint(vv,rect,[a[0],1.03,a[1]+delta]);assert.ok([from,to].every(([x,y])=>x>10&&x<380&&y>75&&y<740));await touch('touchStart',[from]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');for(let i=1;i<=20;i++){const f=i/20;await touch('touchMove',[[from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f]]);await page.waitForTimeout(40)}await touch('touchEnd',[]);await page.waitForTimeout(150);return loadDirectPlan(await read())}
 return {fixture,page,stats,read,bend,errors}
}
try{
 const h={id:'p0',kind:'house',anchor:[-18.75,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:16},(_,i)=>[i,0])},a=await open(h);const bent=await a.bend(18.75,1.24,6),p=bent.places[0];assert.equal(p.cells.length,16);assert.ok(p.joints);const ends=[directWorld(p,-1.25,0),directWorld(p,38.75,0)];assert.ok(ends.every(v=>v[1]>1),JSON.stringify(ends));await a.page.screenshot({path:resolve(root,'test-results/direct-loose-string.png'),timeout:90000});assert.deepEqual(a.errors,[]);await a.page.close();
 const anchored={...h,entry:{cell:[7,0],face:'2:-1'},link:'r0'},door=directDoor(anchored),road={id:'r0',a:door.approach,b:[door.approach[0],door.approach[1]-2.5],autoFor:['p0']},b=await open(anchored,[road]),swing=await b.bend(27.5,1.24,5.5),q=swing.places[0];
 assert.equal(q.link,'r0');assert.ok(distance(directDoor(q).approach,door.approach)<.01);for(let i=0;i<=7;i++)assert.ok(distance(directWorld(q,i*2.5,0),directWorld(anchored,i*2.5,0))<.01);assert.ok(distance(directWorld(q,37.5,0),directWorld(anchored,37.5,0))>1);
 const badge=b.page.locator('#door-grab');await badge.waitFor({state:'visible'});assert.match(await badge.textContent(),/Unlink/);await badge.tap();await b.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].anchorDetached===true);const detached=loadDirectPlan(await b.read());assert.equal(detached.places[0].link,undefined);assert.deepEqual(detached.roads.map(r=>[r.a,r.b]),swing.roads.map(r=>[r.a,r.b]));
 assert.match(await badge.textContent(),/Attach/);await badge.tap();await b.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].link==='r0');await b.page.locator('#undo').tap();await b.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].anchorDetached===true);assert.deepEqual(loadDirectPlan(await b.read()),detached);assert.deepEqual(b.errors,[]);await b.page.close();
 console.log('Actual touch: middle pull slides both free ends; linked middle pin fixes doorway and far branch. Unlink/attach badge retains real path, and Undo is exact.');
}finally{await browser.close();server.close()}
