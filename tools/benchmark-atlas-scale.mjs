import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),arg=process.argv.find(a=>a.startsWith('--baseline='));if(!arg)throw Error('Pass a previous checkout: --baseline=/path/to/checkout');const base={old:resolve(arg.slice(11)),opt:root,scale:root},mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'},server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><body style="margin:0"></body>');return}const [,prefix,...rest]=url.pathname.split('/'),dir=base[prefix],p=resolve(dir,...rest);if(!p.startsWith(dir+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader'],headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);
 for(const n of [1000,4000,8000,16000].filter(n=>n>=Number(process.env.MIN_MAP_RECORDS??1000)&&n<=Number(process.env.MAX_MAP_RECORDS??8000))){
  const r=await page.evaluate(async ({n,trials})=>{
   const [{createDirectAtlas:old},{createDirectAtlas:opt},{makeScaleTown},{initialView,viewCommand}]=await Promise.all([import('/old/packages/view3d/direct-atlas.js'),import('/opt/packages/view3d/direct-atlas.js'),import('/scale/apps/workshop/scale-fixture.js'),import('/old/packages/camera/index.js')]);
   const plan=makeScaleTown(n).plan,themed={...plan,roads:plan.roads.map((v,i)=>({...v,surface:i%3===0?'promenade':i%3===1?'raceway':v.surface}))};
   const canvases=[0,1].map(()=>{const c=document.createElement('canvas');Object.assign(c.style,{position:'absolute',inset:'0',width:'390px',height:'844px'});document.body.append(c);return c}),a=old(canvases[0]),b=opt(canvases[1]),times=[[],[]],picks=[[],[]],results=[];
   const pack=s=>s?{id:s.place.id,cell:s.cell,point:s.point,level:s.level,part:s.part}:null;
   for(let j=0;j<trials;j++){
    const view=viewCommand(initialView(),{type:'focus',x:Math.sin(j*.4)*22,z:Math.cos(j*.4)*18,height:0,zoom:j%2?.025:.045,range:'direct'}),impl=[a,b];
    for(const i of j%2?[1,0]:[0,1]){const t=performance.now();const r=impl[i].draw(view,themed,j%3===0?plan.places[0].id:null);times[i].push(performance.now()-t);results[i]=r}
    if(canvases[0].toDataURL()!==canvases[1].toDataURL()||results[0].visibleHouses!==results[1].visibleHouses)throw Error('Pixel/culling parity violation at '+n+' / '+j);
    const hits=[[],[]];for(const i of j%2?[1,0]:[0,1]){const t=performance.now();for(let k=0;k<30;k++)hits[i].push(pack(impl[i].hit(view,themed,25+(k*71)%340,30+(k*97)%780,k%2===0)));picks[i].push(performance.now()-t)}
    if(JSON.stringify(hits[0])!==JSON.stringify(hits[1]))throw Error('Hit parity violation '+n+' / '+j);
    await new Promise(r=>requestAnimationFrame(r))
   }
   canvases.forEach(c=>c.remove());const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];return {n,drawOld:median(times[0].slice(1)),drawNew:median(times[1].slice(1)),pick30Old:median(picks[0].slice(1)),pick30New:median(picks[1].slice(1)),parity:true}
  },{n,trials:Math.max(3,Number(process.env.MAP_TRIALS??10))});console.log(JSON.stringify(r))
 }assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
