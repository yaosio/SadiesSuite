import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApartmentRecognizer,towerKey,buildHouseholdObject} from '../packages/model/index.js';
const p=(id,x,z,h)=>({id,kind:'house',anchor:[x,z],yaw:0,cells:[[0,0]],upper:Array.from({length:h-1},(_,i)=>[0,0,i+1])});
test('fuzzy apartment recognition is reversible and only rechecks local tower facts',()=>{
 const r=createApartmentRecognizer();
 for(let i=0;i<2000;i++)r.update('far'+i,p('far'+i,100+i*20,100,5));
 r.update('a',p('a',0,0,5));r.update('b',p('b',4.8,.8,2));assert.equal(r.get(towerKey('a',[0,0])).apartment,false);
 const changes=r.update('b',p('b',4.8,.8,3));assert.equal(changes.filter(x=>x.apartment).length,2);assert.equal(r.stats().checked,2);
 r.update('b',p('b',4.8,.8,2));assert.equal(r.get(towerKey('a',[0,0])).apartment,false);assert.equal(r.get(towerKey('b',[0,0])).apartment,false);assert.equal(r.stats().checked,2);
 assert.equal(r.get(towerKey('far1',[0,0])).apartment,false);assert.deepEqual(r.update('a',p('a',0,0,5)),[]);assert.equal(r.stats().checked,0);assert.equal(buildHouseholdObject('apartment-balcony').model.pieces.length,5);
});
