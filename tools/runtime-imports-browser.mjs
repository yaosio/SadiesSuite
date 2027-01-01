import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/tmp/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
try{
 for(const target of ['toy.html?clay=1&profile=1','benchmark.html','nature-town.html?example=nature-walk']){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[],requests=new Map();
  page.on('request',req=>{const u=new URL(req.url());if(u.pathname.endsWith('.js')){const s=requests.get(u.pathname)??new Set();s.add(u.search);requests.set(u.pathname,s)}});
  page.on('pageerror',e=>errors.push(e.message));const t=performance.now();
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/'+target,{waitUntil:'load'});
  if(target.includes('benchmark'))await page.locator('#bench-start').waitFor({state:'visible'});else await page.waitForFunction(()=>document.querySelector('#town').dataset.houses!==undefined);
  const duplicates=[...requests].filter(([,v])=>v.size>1).map(([k,v])=>[k,[...v]]),urlCount=[...requests.values()].reduce((n,v)=>n+v.size,0),resource=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>new URL(r.name).pathname.endsWith('.js')).reduce((n,r)=>n+r.decodedBodySize,0));
  console.log(JSON.stringify({target,elapsedMs:performance.now()-t,uniquePaths:requests.size,scriptUrls:urlCount,duplicates,decodedScriptBytes:resource,errors}));
  assert.deepEqual(errors,[]);if(process.env.REQUIRE_CANONICAL||!process.env.SUITE_ROOT)assert.equal(duplicates.length,0);await page.close()
 }
}finally{await browser.close();server.close()}
