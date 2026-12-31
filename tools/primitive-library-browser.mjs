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
 const page=await browser.newPage({viewport:{width:820,height:700},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url,{waitUntil:'load'});await page.locator('#workbench').waitFor();
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 const rect=await page.locator('#workbench').boundingBox();
 const place=async(kind,x,y)=>{
  if(await page.locator('#pieces-toggle').getAttribute('aria-expanded')!=='true')await page.locator('#pieces-toggle').click();
  await page.locator('[data-shape='+kind+']').click();
  await page.touchscreen.tap(rect.x+rect.width*x,rect.y+rect.height*y);
  await page.waitForFunction(kind=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')).pieces.some(p=>p.shape===kind),kind);
 };
 await place('cone',.38,.43);
 await page.locator('#paint-tool').click();await page.locator('#textures-toggle').click();await page.locator('[data-material=ceramic]').click();
 assert.equal((await save()).pieces[0].material,'ceramic');
 await page.locator('#textures-toggle').click();
 await place('dome',.63,.55);
 if(await page.locator('#paint-tool').getAttribute('aria-expanded')!=='true')await page.locator('#paint-tool').click();
 if(await page.locator('#textures-toggle').getAttribute('aria-expanded')!=='true')await page.locator('#textures-toggle').click();
 await page.locator('[data-material=fabric]').click();assert.equal((await save()).pieces.find(p=>p.shape==='dome').material,'fabric');
 await page.locator('#textures-toggle').click();
 await place('pyramid',.52,.30);
 if(await page.locator('#paint-tool').getAttribute('aria-expanded')!=='true')await page.locator('#paint-tool').click();
 if(await page.locator('#textures-toggle').getAttribute('aria-expanded')!=='true')await page.locator('#textures-toggle').click();
 await page.locator('[data-material=tile]').click();assert.equal((await save()).pieces.find(p=>p.shape==='pyramid').material,'tile');
 await page.locator('[data-material=mosaic]').click();assert.equal((await save()).pieces.find(p=>p.shape==='pyramid').material,'mosaic');
 assert.deepEqual(errors,[]);await page.screenshot({path:resolve(root,'test-results/new-primitives.png')});
 console.log('Cone/dome/pyramid placed using actual touch UI; ceramic/fabric/tile/mosaic saved correctly.');
}finally{await browser.close();server.close()}
