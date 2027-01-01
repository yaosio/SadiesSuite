// Observe every actual draw generation, including transient wheel frames.
// Baseline source overrides are scratch-only; production modules otherwise.
import assert from 'node:assert/strict';
import {captureHook,captureHierarchyImage,compareHierarchyImages} from './hierarchy-browser-image.mjs';
import {chromium} from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css'};
const scene=process.argv.find(a=>a.startsWith('--scene='))?.slice(8)??'flowerbeds',baseline=process.argv.includes('--baseline'),capture=process.argv.includes('--capture');
const delayed=new RegExp(scene+'-level-[1-9][0-9]*\\.(?:bin|meshopt)\\.gz$');
const manifest=JSON.parse(await readFile(resolve(root,'content/storybook-assets',scene+'-hierarchy',scene+'-hierarchy.json')));
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname,p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');
 if(delayed.test(path))await new Promise(r=>setTimeout(r,200));
 if(res.destroyed)return;
 let content=await readFile(baseline&&/geometry-hierarchy-(cut|view)\.js$/.test(path)?'/tmp/'+path.split('/').at(-1):p);
 if(path.endsWith('/hierarchy-lab.js'))content=content.toString().replace('function update(s){','function update(s){'+captureHook+'if(window.zoomFrames&&window.zoomFrames.at(-1)?.generation!==s.generation)window.zoomFrames.push({image:window.zoomScreenshots&&(window.zoomFrames.length===0||s.settled&&!s.pending)?canvas.toDataURL():null,generation:s.generation,span:s.span,frontier:s.frontier,triangles:s.triangles,settled:s.settled,decoded:s.decodedBytes,budget:s.completeCutBudget,warm:s.warmBytes,packed:s.packedCacheBytes,pending:s.pending,fine:s.fineLoaded});');
 res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(content);
}catch{if(!res.destroyed){res.writeHead(404);res.end()}}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
 const page=await browser.newPage({viewport:{width:378,height:673},deviceScaleFactor:2.857142857}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_ABORTED'))errors.push(m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/hierarchy-lab.html?room='+scene+'&test&fixed&span=3&codec=1&spatial=1&single-shadow=1');
 const settle=()=>page.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending&&!hierarchyLab().activeFetches,{},{timeout:90000});
 const stats=()=>page.evaluate(()=>hierarchyLab());
 // WebGL may clear the default framebuffer outside the actual draw.
 // Capture synchronously at update(s), and reject transparent/blank frames.
 const imageAtFrame=()=>captureHierarchyImage(page);
 async function wheel(to){await page.evaluate(to=>{const from=hierarchyLab().span;document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel',{deltaY:Math.log(to/from)/.0015,cancelable:true,bubbles:true}))},to);await page.waitForFunction(to=>Math.abs(hierarchyLab().span-to)<.002,to,{timeout:10000})}
 await settle();const rows=[];
 for(const seq of capture?[[17]]:[[17],[45],[5,8,12,17,25,35,45,70,100,130]]){
  await wheel(3);await settle();const close=await stats(),image=await imageAtFrame();
  await page.evaluate(capture=>{window.zoomFrames=[];window.zoomScreenshots=capture},capture);for(const span of seq)await wheel(span);await settle();
  const frames=await page.evaluate(()=>{const out=window.zoomFrames;window.zoomFrames=null;return out});
  if(capture){const name='/tmp/hierarchy-zoom-out-'+(baseline?'old':'new');for(const [kind,frame] of [['first',frames[0]],['settled',frames.at(-1)]]){assert.ok(frame.image,kind+' screenshot missing');await writeFile(name+'-'+kind+'.png',Buffer.from(frame.image.split(',')[1],'base64'))}}
  for(const f of frames)delete f.image;
  const soleRoot=frames.filter(f=>f.span<110&&f.frontier.length===1&&[manifest.root,manifest.detailRoot].includes(f.frontier[0].id)),peak=Math.max(...frames.map(f=>f.decoded));
  const summary={seq,closeFine:close.fineLoaded,complete:close.completeCut,frames:frames.length,soleRoot:soleRoot.map(f=>({span:f.span,triangles:f.triangles})),peak,first:{...frames[0],frontier:frames[0].frontier.length},last:{...frames.at(-1),frontier:frames.at(-1).frontier.length}};
  console.log(JSON.stringify(summary));rows.push(summary);
  // Each recorded cut is a disjoint partition of the actual authored
  // opaque parts, and all proxy nodes have independent owner coverage.
  const parts=id=>manifest.nodes[id].parts??manifest.nodes[id].children.flatMap(parts);
  for(const frame of frames){const ids=frame.frontier.flatMap(f=>parts(f.id));assert.equal(ids.length,manifest.opaqueParts.length);assert.equal(new Set(ids).size,ids.length);assert.ok(frame.packed<=1024*1024);assert.ok(frame.warm<=768*1024)}
  if(!baseline){assert.equal(soleRoot.length,0,'transient zoom-out collapse to a whole root');assert.ok(frames.every(f=>f.decoded<=Math.max(f.budget+768*1024,close.decodedBytes+768*1024)),'decoded transition exceeded existing resident source headroom')}
  await wheel(3);await settle();const returned=await imageAtFrame();if(capture){const n='/tmp/hierarchy-zoom-out-'+(baseline?'old':'new');await writeFile(n+'-close.png',Buffer.from(image.split(',')[1],'base64'));await writeFile(n+'-returned.png',Buffer.from(returned.split(',')[1],'base64'))}console.log('same-pose raster',JSON.stringify(await compareHierarchyImages(page,image,returned)));
 }
 if(!capture){
 // Before the initially requested close cut has finished, reverse.
 // No stale completion may keep a full-detail cut alive at map scale.
 await wheel(130);await settle();await page.waitForFunction(()=>hierarchyLab().packedCacheBytes===0,{},{timeout:5000});
 await wheel(3);const pending=await stats();assert.ok(pending.pending>0,'cold close should be streaming');
 await wheel(17);await wheel(130);await settle();await page.waitForFunction(()=>hierarchyLab().packedCacheBytes===0,{},{timeout:5000});const wide=await stats();
 assert.equal(wide.fineLoaded,0);assert.equal(wide.warmBytes,0);assert.equal(wide.packedCacheBytes,0);assert.equal(wide.pending,0);}
 assert.deepEqual(errors,[]);console.log('PASS portrait zoom-out generations, cut coverage, residency and exact pixel round trips');
}finally{await browser?.close();server.close()}
