import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {floorFrame,cameraFrame,initialView,viewCommand} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/',errors=[];

try{
 const cells=[{x:0,y:0,z:0,color:'sage',seed:1,house:'home',style:'cottage',kit:2,roomUse:'common',entry:'2:1'}];
 const page=await browser.newPage({viewport:{width:800,height:650},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await page.addInitScript(cells=>localStorage.setItem('sadies-toy-town-v1',JSON.stringify(cells)),cells);
 await page.goto(url+'toy-legacy.html',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').getAttribute('aria-busy')==='false'&&document.querySelector('#town').getAttribute('aria-label')==='Toy town, 1 rooms');
 await page.locator('[data-category="path"]').click();
 const angle=Math.PI/4,elev=Math.asin(1/Math.sqrt(3)),u=650/(13/1.65*Math.max(1,1.05/(800/650)));
 await page.touchscreen.tap(400-1.25*Math.sin(angle)*u,325-(Math.cos(elev)-1.25*Math.cos(angle)*Math.sin(elev))*u);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-toy-town-v1')).some(c=>c.kind==='path'&&c.kit===3)&&document.querySelector('#town').getAttribute('aria-busy')==='false');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-toy-town-v1'))),{buildToyTown}=await import('../packages/model/index.js'),town=buildToyTown(saved);
 assert.equal(town.model.pieces.filter(p=>town.owners[p.id].kind==='path').length,2);
 await page.screenshot({path:resolve(root,'test-results/door-connected-path.png')});
 console.log('Touching a real doorway in Path mode makes a connected doorstep path.');
}finally{await browser.close();server.close()}
