import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadGrowthPlan,growthPlacement,growthAssetHeight,createGrowthEditor,emptyGrowthPlan} from '../packages/model/index.js';
import {cameraFrame} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html',errors=[];

try{
function fixture(large) {
 const e=createGrowthEditor(emptyGrowthPlan(42));const strokes=[];
 if(large){for(let j=0;j<17;j++){let z=-48+j*6;strokes.push(Array.from({length:121},(_,i)=>[-49+i*98/120,z+2*Math.sin(.09*i)]))}for(let j=0;j<18;j++){let x=-51+j*6;strokes.push(Array.from({length:121},(_,i)=>[x+2*Math.sin(.08*i),-49+i*98/120]))}}
 else for(let j=0;j<12;j++)strokes.push(Array.from({length:61},(_,i)=>[-25+i*.8,-32+j*6+3*Math.sin(i*.12)]));
 for(const pts of strokes){e.begin(pts[0]);for(const p of pts.slice(1))e.extend(p);e.end()}
 const p=e.snapshot();assert.deepEqual(loadGrowthPlan(p),p);return p
}
for(const large of [false,true]){
 const p=fixture(large),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(p=>{localStorage.setItem('sadies-growth-test-v1',JSON.stringify(p))},p);
 let t=performance.now();await page.goto(url+'?growth-test=1',{waitUntil:'load',timeout:120000});await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.places)===n,p.places.length,{timeout:120000});
 const cold=performance.now()-t;console.log('COLD',large,Math.round(cold),await page.locator('#town').evaluate(e=>({...e.dataset})));
 const old=await page.locator('#town').getAttribute('data-frame');t=performance.now();
 await page.locator('#home').tap({timeout:120000});await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.frame)>Number(n),old,{timeout:120000});
 const data=await page.locator('#town').evaluate(e=>({...e.dataset})),view=JSON.parse(data.view),aspect=390/844,frame=cameraFrame(view,aspect);
 const c=Math.cos(view.yaw),s=Math.sin(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch),[tx,ty,tz]=frame.target;
 const inside=([x,y,z])=>{const rx=(x-tx)*c-(z-tz)*s,uy=(y-ty)*cp-((x-tx)*s+(z-tz)*c)*sp;assert.ok(Math.abs(rx)<=frame.verticalSpan*aspect*.43+1e-8,'horizontal fit');assert.ok(Math.abs(uy)<=frame.verticalSpan*.385+1e-8,'vertical fit')};
 const roads=new Map(p.roads.map(r=>[r.id,r]));
 for(const road of p.roads)for(const [x,z] of [road.a,road.b])for(const dx of [-.7,.7])for(const dz of [-.7,.7])inside([x+dx,0,z+dz]);
 for(const place of p.places)for(const [x,z] of growthPlacement(place,roads.get(place.road)).corners){inside([x,0,z]);inside([x,growthAssetHeight(place)*place.scale,z])}
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-growth-test-v1'))),p);
 assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-growth-town-v1')),null);
 console.log('HOME',large,'automation elapsed ms',Math.round(performance.now()-t),'draw CPU ms',data.drawMs,'draw calls',data.drawCalls,'zoom',view.zoom);
 await page.screenshot({path:resolve(root,'test-results/growth-profile-'+(large?'large':'normal')+'.png'),timeout:120000});
 assert.deepEqual(errors,[]);await page.close()
}
}finally{await browser.close();server.close()}
