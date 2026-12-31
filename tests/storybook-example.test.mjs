import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildToyTown,decodeProjectFile} from '../packages/model/index.js';
test('storybook sample is a real reusable procedurally composed model, not a static image',()=>{
 const plan=JSON.parse(readFileSync(new URL('../content/examples/storybook-village-plan.json',import.meta.url),'utf8')),saved=decodeProjectFile(readFileSync(new URL('../content/examples/sadies-storybook-village.sadie.txt',import.meta.url),'utf8')).model;
 assert.equal(plan.version,1);assert.equal(plan.cells.length,71);
 const town=buildToyTown(plan.cells);assert.deepEqual(town.model,saved);
 assert.equal(town.cells.flatMap(c=>c.zones??[]).length,22);
 assert.ok(town.cells.some(c=>c.roomUse==='bathroom'&&c.zones?.length));
});
