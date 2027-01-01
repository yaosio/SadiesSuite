import {chromium} from 'playwright-core';
import {readFile,mkdir} from 'node:fs/promises';import {createServer} from 'node:http';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
try{await mkdir(resolve(root,'test-results'),{recursive:true});const results=[];
for(const [width,height] of [[1280,800],[412,824]]){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('request',r=>requests.push(r.url()));
 await page.addInitScript(()=>localStorage.setItem('sadies-direct-town-v3','untouched'));await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/hierarchy-lab.html?test');await page.waitForFunction(()=>window.hierarchyLab?.().settled&&hierarchyLab().pending===0,{},{timeout:60000});const start=await page.evaluate(()=>hierarchyLab());
 assert.ok(start.visible>20);assert.ok(start.triangles<start.fullEquivalent*.6);assert.ok(!start.masterLoaded);assert.ok(!requests.some(r=>r.endsWith('/sculta-study/greenhouse.glb')));
 await page.screenshot({path:resolve(root,'test-results/hierarchy-wide-'+width+'.png')});
 const selected=width===1280?[130,100,45,17,8,3]:[100,17,8];
 for(const mode of ['adaptive','full']){for(const span of selected){const s=await page.evaluate(q=>hierarchyTest.set(q),{span,mode,shadows:false});assert.ok(s.settled);results.push({width,span,mode,...s});if(span===8||span===45||span===100)await page.screenshot({path:resolve(root,'test-results/hierarchy-'+span+'-'+mode+'-'+width+'.png')});console.log(JSON.stringify({width,span,mode,visible:s.visible,triangles:s.triangles,fullEquivalent:s.fullEquivalent,calls:s.calls,raw:s.rawBytes,decoded:s.decodedBytes,resident:s.residentBytes,instancesBytes:s.instanceBytes,frontier:s.frontier.length,fine:s.fineLoaded,master:s.masterLoaded,select:s.selectionMs,submit:s.submitMs}))}}
 await page.evaluate(()=>hierarchyTest.set({span:130,mode:'adaptive',shadows:false}));
 if(width===412){await page.locator('#full').tap();await page.waitForFunction(()=>hierarchyLab().mode==='full'&&hierarchyLab().settled);await page.locator('#adaptive').tap();await page.waitForFunction(()=>hierarchyLab().mode==='adaptive'&&hierarchyLab().settled);const base=await page.evaluate(()=>hierarchyLab().span),cdp=await page.context().newCDPSession(page),cx=width/2,cy=height/2,dispatch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});await dispatch('touchStart',[[cx-25,cy],[cx+25,cy]]);await dispatch('touchMove',[[cx-45,cy],[cx+45,cy]]);await dispatch('touchEnd',[]);await page.waitForFunction(b=>hierarchyLab().span<b,base);await page.evaluate(()=>hierarchyTest.set({span:130,mode:'adaptive',shadows:false}));}
 assert.ok(!(await page.evaluate(()=>hierarchyLab())).masterLoaded);assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3')),'untouched');assert.deepEqual(errors,[]);await page.close()
}
console.log('PASS',results.length,'matched browser states');await (await import('node:fs/promises')).writeFile(resolve(root,'test-results/hierarchy-comparison.json'),JSON.stringify(results,null,2))
}finally{await browser.close();server.close()}
