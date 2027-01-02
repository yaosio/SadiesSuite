// Matched real WebGL view replay: exact growth geometry/road recipe delta,
// large distant town, forced atlas skip/full fallback, composited pixels.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
import {createServer} from 'node:http';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.js':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/growth-test.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><style>body{margin:0}canvas{width:480px;height:360px;display:block}</style><canvas></canvas>');return}const p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
const summary=a=>{const b=a.slice().sort((x,y)=>x-y);return {median:+b[Math.floor(b.length/2)].toFixed(4),p95:+b[Math.floor(b.length*.95)].toFixed(4)}};
try{await mkdir(resolve(root,'test-results'),{recursive:true});const runs=[];
 for(const local of [false,true]){const page=await browser.newPage({viewport:{width:480,height:360},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.goto('http://127.0.0.1:'+server.address().port+'/growth-test.html');
  await page.evaluate(async local=>{const {loadDirectPlan,emptyDirectPlan}=await import('/packages/model/index.js'),{createDirectView}=await import('/packages/view3d/direct-view.js'),cam=await import('/packages/camera/index.js');
   const roads=[];for(let i=0;i<4;i++)roads.push({id:'r'+roads.length,a:[-5+i*2.5,-3],b:[-2.5+i*2.5,-3]});for(let z=0;z<40;z++)for(let x=0;x<70;x++)roads.push({id:'r'+roads.length,a:[40+x*3,60+z*4],b:[42+x*3,60+z*4]});
   const p=loadDirectPlan({...emptyDirectPlan(12),roads,nextRoad:roads.length}),old=Object.freeze(p.roads.map(r=>Object.freeze({...r,surface:'trail'}))),tail=Object.freeze(Array.from({length:5},(_,i)=>Object.freeze({id:'r'+(roads.length+i),a:[-6+i*2.4,0],b:[-3.6+i*2.4,0],surface:'trail'}))),ids=new Set(tail.map(r=>r.id)),token={},places=p.places;
   let baseRoads=Object.freeze([...old,...tail]),finalPlaces=places;
   const view=cam.viewCommand(cam.initialView(),{type:'focus',x:0,z:0,height:0,zoom:.7,range:'direct'}),adapter=createDirectView(document.querySelector('canvas'),{pixelRatioCap:1,animations:false,cacheOverview:false,coarseLive:false,diagnostic:true,natureMode:true,ribbonPaths:true});
   const start={...p,roads:old,activities:[]},opts={allowInterior:false,allowCapture:false,allowOverview:false};window.ready=()=>{adapter.draw(view,start,opts);return adapter.stats().texturesPending===0};
   window.step=i=>{let changes=null;if(i===20){const r=Object.freeze({...baseRoads[0],surface:'garden'});baseRoads=Object.freeze([r,...baseRoads.slice(1)]);changes=[r]}if(i===30){const r=Object.freeze({...baseRoads[1],surface:'square'});baseRoads=Object.freeze([baseRoads[0],r,...baseRoads.slice(2)])}
    const visible=[];let left=Math.min(12,.42+i*.30);for(const r of tail){if(left>=2.4-.0001){visible.push(r);left-=2.4;continue}if(left>=.32)visible.push({...r,joinB:1,b:[r.a[0]+left,r.a[1]]});break}
    const final=i===40,plan={...p,roads:final?baseRoads:[...baseRoads.slice(0,old.length),...visible],places:finalPlaces,activities:[]},frame=local&&!final?{token,records:visible,baseRoads,newRoadIds:ids,changes}:null;
    adapter.draw(view,plan,{...opts,skipRender:i===35,growingRoadIds:ids,growthFrame:frame});const s=adapter.stats();return {i,reconcile:s.profile.reconcile,candidates:s.profile.reconcileCandidates??0,local:s.profile.growthLocal??0,instances:s.instances,drawCalls:s.drawCalls,triangles:s.triangles,changedOwners:s.changedOwners,skipped:s.renderSkipped}
   };
  },local);await page.waitForFunction(()=>window.ready?.(),{},{timeout:60000});const rows=[],pixels=new Map();
  for(let i=0;i<=40;i++){const r=await page.evaluate(i=>window.step(i),i);rows.push(r);if([0,10,20,30,36,40].includes(i)){const img=await page.locator('canvas').screenshot();pixels.set(i,img);if(i===20||i===40)await writeFile(resolve(root,'test-results/growth-local-'+local+'-'+i+'.png'),img)}}
  assert.deepEqual(errors,[]);runs.push({rows,pixels});await page.close();
 }
 const [full,fast]=runs;for(let i=0;i<full.rows.length;i++){const a=full.rows[i],b=fast.rows[i];for(const k of ['instances','drawCalls','triangles','changedOwners','skipped'])assert.equal(b[k],a[k],i+' '+k)}
 for(const [i,a] of full.pixels){const b=fast.pixels.get(i);assert.ok(a.equals(b),'composited screenshot mismatch at frame '+i)}
 for(const i of [0,30,35,36,40])assert.equal(fast.rows[i].local,0,'must full replay at start, unknown delta, skip, resume/final');
 const f=fast.rows.filter(r=>r.local),baseline=f.map(r=>full.rows[r.i]);assert.ok(f.length>=30);assert.ok(f.every(r=>r.candidates<=6));assert.ok(baseline.every(r=>r.candidates>=2804));
 console.log(JSON.stringify({matchedFrames:full.rows.length,pixelMatches:full.pixels.size,localFrames:f.length,fullCandidates:summary(baseline.map(r=>r.candidates)),localCandidates:summary(f.map(r=>r.candidates)),fullReconcileMs:summary(baseline.map(r=>r.reconcile)),localReconcileMs:summary(f.map(r=>r.reconcile))}));
}finally{await browser.close();server.close()}
