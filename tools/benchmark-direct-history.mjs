import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url))),{createDirectEditor,emptyDirectPlan,loadDirectPlan}=await import(pathToFileURL(resolve(root,'packages/model/index.js')).href);
if(!global.gc)throw Error('Run with node --expose-gc');
const e=createDirectEditor(emptyDirectPlan(12345));for(let i=0;i<1000;i++){e.begin('building',[-220+i%20*23,-220+Math.floor(i/20)*9]);e.end({tap:true})}const doc=loadDirectPlan(e.snapshot()),editor=createDirectEditor(doc),history=[];
const heap=()=>{global.gc();global.gc();return process.memoryUsage().heapUsed},before=heap(),start=performance.now();
for(let i=0;i<32;i++){const p=editor.snapshot().places[0];history.push(editor.snapshot());editor.begin('shape',p.anchor,{houseId:p.id,shapeMode:'move'});editor.extend([p.anchor[0]+(i%2?-.8:.8),p.anchor[1]]);editor.end()}
const after=heap(),end=editor.snapshot();console.log(JSON.stringify({houses:end.places.length,snapshots:history.length,uniquePlaces:new Set([...history,end].flatMap(p=>p.places)).size,before,after,ms:performance.now()-start}))
