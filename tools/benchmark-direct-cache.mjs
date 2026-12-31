import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url)));
const {buildDirectAssetDetails}=await import(pathToFileURL(resolve(root,'packages/model/index.js')).href);
if(!global.gc)throw Error('Run with node --expose-gc');
const p={id:'p0',kind:'house',style:'villa',color:'sage',variant:2,anchor:[0,0],yaw:0,cells:Array.from({length:240},(_,i)=>[i%12-6,Math.floor(i/12)-10])};
function gc(){global.gc();global.gc();const m=process.memoryUsage();return {heap:m.heapUsed,external:m.external,rss:m.rss}}
const base=gc(),start=performance.now();let pieces=0;
for(let i=0;i<72;i++){const cells=[...p.cells,...Array.from({length:i},(_,j)=>[6+j%3,-10+Math.floor(j/3)])];const d=buildDirectAssetDetails({...p,cells},{exterior:true});pieces+=d.model.pieces.length}
console.log(JSON.stringify({models:72,pieces,ms:performance.now()-start,before:base,after:gc()}));
