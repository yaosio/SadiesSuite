import test from 'node:test';import assert from 'node:assert/strict';
import {createQualityGovernor,QUALITY_LEVELS,directPixelRatioCap,denseNearBatches,staticPigmentBatches} from '../apps/workshop/render-quality.js';
test('60 Hz on a 120 Hz screen preserves full resolution and detail; isolated cold spikes ignored',()=>{
 const q=createQualityGovernor();let t=0,observe=(interval,cpu,extra={})=>q.observe({time:t+=interval,interval,cpu,...extra});
 for(let i=0;i<12;i++)observe(8.34,1);assert.ok(Math.abs(q.period-8.34)<.1);
 for(let i=0;i<120;i++)observe(16.67,3);assert.deepEqual(q.setting,QUALITY_LEVELS[0]);
 for(let i=0;i<30;i++)observe(50,40,{warm:false});assert.equal(q.level,0);
 for(let i=0;i<7;i++)observe(30,20);assert.equal(q.level,0);
 assert.ok(observe(30,20));assert.equal(q.detailLevel,1);assert.equal(q.pixelLevel,0);
});
test('CPU-bound pressure only reduces geometry detail, then idle recovers full quality',()=>{
 const q=createQualityGovernor();let t=0;
 for(let i=0;i<200;i++)q.observe({time:t+=33,interval:33,cpu:25,selection:18,submit:5,triangles:1000000});
 assert.equal(q.detailLevel,3);assert.equal(q.pixelLevel,0);assert.equal(q.setting.pixelRatioCap,1.35);
 assert.ok(q.idle());assert.deepEqual(q.setting,QUALITY_LEVELS[0]);assert.equal(q.idle(),false);
});
test('persistent likely GPU pressure tries detail before pixels and restores pixels first',()=>{
 const q=createQualityGovernor();let t=0,observe=(interval,cpu,extra={})=>q.observe({time:t+=interval,interval,cpu,...extra});
 for(let i=0;i<8;i++)observe(33,3,{gpuMs:28,triangles:500000});assert.equal(q.detailLevel,1);assert.equal(q.pixelLevel,0);
 for(let i=0;i<45;i++)observe(33,3,{gpuMs:28,triangles:500000});assert.ok(q.detailLevel>=2);assert.ok(q.pixelLevel>0);
 const detail=q.detailLevel,pixels=q.pixelLevel;for(let i=0;i<50&&q.pixelLevel===pixels;i++)observe(16.67,2);
 assert.equal(q.detailLevel,detail);assert.ok(q.pixelLevel<pixels);
 for(let i=0;i<300;i++)observe(16.67,2);assert.deepEqual(q.setting,QUALITY_LEVELS[0]);
});
test('mobile game starts sharp, with bounded manual comparison caps',()=>{
 assert.equal(directPixelRatioCap(true),1.35);assert.equal(directPixelRatioCap(false),1.5);assert.equal(directPixelRatioCap(true,'1'),1);assert.equal(directPixelRatioCap(true,'2'),2);assert.equal(directPixelRatioCap(true,'9'),1.35);assert.equal(directPixelRatioCap(true,'bogus'),1.35)
});

test('dense near batching defaults to touch, explicit comparisons remain available',()=>{assert.equal(denseNearBatches(true),true);assert.equal(denseNearBatches(false),false);assert.equal(denseNearBatches(true,'0'),false);assert.equal(denseNearBatches(false,'1'),true);assert.equal(denseNearBatches(false,''),true)});

test('validated pigment batching defaults to touch Nature Town and can be disabled',()=>{assert.equal(staticPigmentBatches(true),true);assert.equal(staticPigmentBatches(false),false);assert.equal(staticPigmentBatches(true,'0'),false);assert.equal(staticPigmentBatches(false,'1'),true)});
