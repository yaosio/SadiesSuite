import {directBrowserVersion} from './direct-browser-version.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,buildDirectAssetDetails,directWorld} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const styles=['cottage','townhouse','villa'],colors=['cream','coral','sage','azure','plum','ochre'],places=[];
for(let z=0;z<3;z++)for(let x=0;x<6;x++){
 const id=places.length,variant=x,style=styles[z],color=colors[(x+z*2)%6];
 places.push({id:'p'+id,kind:'house',anchor:[(x-2.5)*5.4,(z-1)*6.6],yaw:0,style,color,variant,cells:[[0,0]],...(z===1&&[1,4].includes(x)?{upper:[[0,0,1]]}:{})});
}
const doc=places=>loadDirectPlan({type:'direct-town',version:3,seed:47,nextRoad:0,nextPlace:places.length,roads:[],places});
const fixture=doc(places),browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),url='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test';
try{
 const errors=[],page=await browser.newPage({viewport:{width:1400,height:940},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),fixture);await page.goto(url,{waitUntil:'load'});
 await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='18');assert.equal(await page.locator('#app-version').textContent(),await directBrowserVersion(root));
 await page.locator('#home').click();await page.waitForTimeout(500);
 await page.screenshot({path:resolve(root,'test-results/direct-appearance-town.png'),timeout:90000});assert.ok(Number(await page.locator('#town').getAttribute('data-draw-calls'))>0);assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),fixture);
 await page.close();
 // A real phone-sized interaction on a new dome-profile roof. Adding a
 // storey retains the same appearance and rederives its supported roof.
 const h={...places[3],id:'p0',anchor:[0,0]},one=doc([h]),mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});mobile.on('pageerror',e=>errors.push(e.message));mobile.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await mobile.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),one);await mobile.goto(url,{waitUntil:'load'});
 await mobile.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const canvas=mobile.locator('#town'),v=JSON.parse(await canvas.getAttribute('data-view')),screen=projectWorldPoint(v,{left:0,top:0,width:390,height:844},[0,2.92,0]);
 await mobile.screenshot({path:resolve(root,'test-results/direct-appearance-dome-phone.png'),timeout:90000});await mobile.touchscreen.tap(...screen);
 await mobile.waitForFunction(()=>Number(document.querySelector('#town').dataset.rooms)===2);
 const saved=loadDirectPlan(await mobile.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))));assert.equal(saved.places.length,1);assert.deepEqual(saved.places[0].upper,[[0,0,1]]);assert.equal(saved.places[0].variant,h.variant);
 assert.ok(buildDirectAssetDetails(saved.places[0]).cells.every(c=>c.appearance===h.variant));
 await mobile.waitForTimeout(500);await mobile.screenshot({path:resolve(root,'test-results/direct-appearance-dome-storey.png'),timeout:90000});
 await mobile.locator('#undo').tap();await mobile.waitForFunction(()=>document.querySelector('#town').dataset.rooms==='1');assert.deepEqual(await mobile.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),one);
 assert.deepEqual(errors,[]);console.log('Actual 18-appearance town rendered; phone dome roof tap added a supported storey, retained style, and Undo restored it.');
}finally{await browser.close();server.close()}
