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
 const {planNewHome}=await import('../packages/model/index.js');
 const play=process.argv.includes("--play");
 const cells=planNewHome(Array.from({length:play?8:4},(_,i)=>({x:i%(play?4:2),y:0,z:Math.floor(i/(play?4:2)),color:'cream',seed:1,house:'home-demo',style:'villa',kit:5})));
 const page=await browser.newPage({viewport:{width:800,height:650},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(cells=>localStorage.setItem('sadies-toy-town-v1',JSON.stringify(cells)),cells);
 if(play)await page.addInitScript(()=>{crypto.getRandomValues=a=>(a[0]=1,a)});
 await page.goto(url+'toy-legacy.html',{waitUntil:'load'});await page.waitForFunction(n=>document.querySelector('#town').getAttribute('aria-busy')==='false'&&document.querySelector('#town').getAttribute('aria-label')===('Toy town, '+n+' rooms'),cells.length);
 await page.locator('[data-category="inside"]').click();
 const angle=Math.PI/4,elev=Math.asin(1/Math.sqrt(3)),u=650/(13/1.65*Math.max(1,1.05/(800/650)));
 await page.touchscreen.tap(400-1.25*Math.sin(angle)*u,325-(Math.cos(elev)-1.25*Math.cos(angle)*Math.sin(elev))*u);
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-toy-town-v1')));
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-toy-town-v1')).filter(c=>c.zones?.length).length>=2&&document.querySelector('#town').getAttribute('aria-busy')==='false');
 const built=await save();for(const use of ['bedroom','common','bathroom'])assert.ok(built.some(c=>c.roomUse===use&&c.zones?.length));
 if(play)assert.ok(built.some(c=>c.roomUse==='common'&&c.zones?.some(z=>z.kind==='play-nook')));
 await page.screenshot({path:resolve(root,play?'test-results/auto-furnished-play-home.png':'test-results/auto-furnished-bathroom-home.png')});
 await page.locator('#undo').click();await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-toy-town-v1')).some(c=>c.zones?.length)&&document.querySelector('#town').getAttribute('aria-busy')==='false');
 assert.equal((await save()).length,cells.length);assert.deepEqual(errors,[]);
 console.log('One actual Inside tap auto-furnished all planned rooms including a bathroom; single undo restored empty floor.');
}finally{await browser.close();server.close()}
