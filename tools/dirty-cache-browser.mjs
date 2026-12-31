import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/',errors=[];
try{
 const cells=Array.from({length:128},(_,i)=>({x:i%12-5,z:Math.floor(i/12)-5,y:0,color:'cream',seed:i*17731,kit:2,house:'h'+i,kind:[undefined,'garden','fence','path'][i%4]}));
 let result=null,fullImage=null;
 for(const full of [true,false]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(data=>localStorage.setItem('sadies-toy-town-test-v1',JSON.stringify(data)),cells);
  await page.goto(url+'toy.html?test=1'+(full?'&fullcache=1':''),{waitUntil:'load'});
  await page.waitForFunction(()=>document.querySelector('#town').getAttribute('aria-busy')==='false'&&document.querySelector('#town').dataset.totalPieces==='1043');
  const touch=await page.context().newCDPSession(page),points=r=>[{x:195-r,y:380,id:1},{x:195+r,y:380,id:2}];
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(130)});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(25)});await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>document.querySelector('#town').dataset.cachedOverview==='true');
  await page.waitForTimeout(500);
  await page.locator('#town').screenshot({path:resolve(root,'test-results/dirty-'+(full?'full':'partial')+'-before.png')});
  await page.locator('#erase').click();
  const u=844/(13/(1.65*25/130)*Math.max(1,1.05/(390/844))),a=Math.PI/4,e=Math.asin(1/Math.sqrt(3));
  await page.touchscreen.tap(195-2.5*Math.cos(a)*u,422-(2.5*Math.sin(a)*Math.sin(e)+2.6*Math.cos(e))*u);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-toy-town-test-v1')).length<128&&document.querySelector('#town').getAttribute('aria-busy')==='false');
  await page.waitForTimeout(500);
  const stats=await page.locator('#town').evaluate(c=>({tiles:Number(c.dataset.lastBakeTiles),calls:Number(c.dataset.lastBakeCalls),draw:Number(c.dataset.drawCalls)}));console.log(full?'full':'partial',stats);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-toy-town-test-v1')));if(result)assert.deepEqual(saved,result);else result=saved;
  const captured=await page.locator('#town').screenshot({path:resolve(root,'test-results/dirty-'+(full?'full':'partial')+'-after.png')});
  if(full)fullImage=captured.toString('base64');else{
   const comparison=await page.evaluate(async({a,b})=>{
    const load=async encoded=>{const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height).data};
    const x=await load(a),y=await load(b);let sum=0,changed=0,max=0;for(let i=0;i<x.length;i++){const e=Math.abs(x[i]-y[i]);sum+=e;if(e)changed++;max=Math.max(max,e)}return {mean:sum/x.length,changed,max};
   },{a:fullImage,b:captured.toString('base64')});
   console.log('Full vs dirty cached pixels',comparison);assert.ok(comparison.mean<.1,'dirty-tile reconstruction must match a full rebake');
  }
  if(full)assert.equal(stats.tiles,1024);else assert.ok(stats.tiles<256&&stats.tiles>0);
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
