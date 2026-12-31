import test from 'node:test';import assert from 'node:assert/strict';
import {atlasAmount} from '../packages/view3d/direct-atlas.js';
test('atlas fade is continuous, monotone and restricted to extreme scales',()=>{
 assert.equal(atlasAmount(.25),0);assert.equal(atlasAmount(.035),1);assert.equal(atlasAmount(.015),1);
 let prev=1;for(let i=0;i<=100;i++){const a=atlasAmount(.015+i*.001);assert.ok(a>=0&&a<=1&&a<=prev+1e-10);prev=a}
});
