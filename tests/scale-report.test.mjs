import test from 'node:test';
import assert from 'node:assert/strict';
import {compactScaleReport,expandScaleReport,scaleReportText} from '../apps/workshop/scale-report.js';
const metric=(n,v)=>n?{n,median:v,p95:v+1,max:v+2}:{n:0};
test('scale report is lossless across dynamic counters, missing values, empty GPU samples and shared worst rows',()=>{
 const a={sample:0,cpuMs:0,drawCalls:1,work_first:10},b={sample:1,cpuMs:3,frameMs:16.66,work_late:1};
 const stage={metrics:{cpuMs:metric(2,1),gpuMs:metric(0),work_first:metric(1,10),work_late:metric(1,1)},steady:{cpuMs:metric(1,3),gpuMs:metric(0),work_late:metric(1,1)},worst:[b,a],worstDisplay:[b],firstFrames:[a,b],geometryMemory:null,flags:[],seconds:.2};
 const report={format:'Little Town progressive size benchmark v1',summaryColumns:['cpuMedianMs'],summary:[{records:250,stages:{near:[1]}}],results:[{records:250,stages:{near:stage}}],complete:true,warnings:[]};
 const compact=compactScaleReport(report);
 assert.equal(compact.results[0].stages.near.rows.length,2);
 assert.deepEqual(expandScaleReport(compact),report);
 assert.deepEqual(expandScaleReport(JSON.parse(scaleReportText(report))),report);
 assert.deepEqual(JSON.parse(scaleReportText(report,{verbose:true})),report);
 assert.ok(scaleReportText(report).includes('"summary":['));
 assert.deepEqual(expandScaleReport(report),report);
});
