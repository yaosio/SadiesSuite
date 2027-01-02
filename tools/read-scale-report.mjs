// Print only a compact report summary, or selected record count and stage.
import {readFileSync} from 'node:fs';
import {expandScaleReport} from '../apps/workshop/scale-report.js';
const [file,size,stage]=process.argv.slice(2);
if(!file)throw Error('Usage: node tools/read-scale-report.mjs report.json [record-count [stage-name]]');
const r=JSON.parse(readFileSync(file,'utf8'));
if(!size){const {format,version,mode,denseBatches,atlasPanCache,wideCache,tintBatches,device,complete,seconds,warnings,summaryColumns,summary}=r;console.log(JSON.stringify({format,version,mode,denseBatches,atlasPanCache,wideCache,tintBatches,device,complete,seconds,warnings,summaryColumns}));for(const row of summary??r.results.map(v=>({records:v.records,rooms:v.rooms,legal:v.legal,natureIndexMs:v.natureIndexMs,editMs:v.editMs,stages:Object.fromEntries(Object.entries(v.stages).map(([k,s])=>[k,s.steady??s.metrics]))})))console.log(JSON.stringify(row))}
else{const row=expandScaleReport(r).results.find(v=>v.records===Number(size));if(!row)throw Error('No such record count');if(stage&&!row.stages[stage])throw Error('No such stage');console.log(JSON.stringify(stage?row.stages[stage]:row,null,2))}
