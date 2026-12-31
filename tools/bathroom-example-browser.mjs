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
 const {decodeProjectFile}=await import('../packages/model/index.js');
 const fixture=decodeProjectFile(await readFile(resolve(root,'content/examples/sadies-bathroom.sadie.txt'),'utf8')).model;
 const page=await browser.newPage({viewport:{width:1100,height:750},isMobile:false,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v3',JSON.stringify(doc)),fixture);
 await page.goto(url,{waitUntil:'load'});await page.locator('#workbench').waitFor();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 assert.equal(saved.pieces.length,fixture.pieces.length);assert.equal(saved.groups.length,fixture.groups.length);
 await page.locator('#camera-tools-toggle').click();for(let i=0;i<4;i++)await page.locator('#zoom-in').click();await page.locator('#camera-tools-toggle').click();
 await page.waitForTimeout(400);await page.screenshot({path:resolve(root,'test-results/bathroom-library-example.png')});
 assert.deepEqual(errors,[]);console.log('Editable bathroom example loads in the actual Workshop.');
}finally{await browser.close();server.close()}
