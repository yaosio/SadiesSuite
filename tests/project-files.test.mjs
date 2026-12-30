import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,applyCommand,encodeProjectFile,decodeProjectFile,normalizeProjectName,MAX_PROJECT_FILE_BYTES} from '../packages/model/index.js';
import {buildProjectFile,readProjectFile,shareableProjectFile} from '../apps/workshop/project-files.js';

const example=()=>applyCommand(emptyDocument(),{type:'add',shape:'wedge',position:[1,2,3],size:[.5,2,1.75],rotation:3,tilt:1,color:'azure',material:'timber',tint:'#ab5678'});
test('named portable project round-trips all editable geometry and finishes',()=>{
 const model=example(),text=encodeProjectFile('  Sadie’s Cat House  ',model),raw=JSON.parse(text);
 assert.equal(raw.format,'sadies-workshop-project');assert.equal(raw.version,1);
 const result=decodeProjectFile(text);assert.deepEqual(result,{name:'Sadie’s Cat House',model:model});
 assert.ok(Object.isFrozen(result.model.pieces[0]));
});
test('legacy raw model JSON imports without data loss and adopts a title',()=>{
 const model=example();
 assert.deepEqual(decodeProjectFile(JSON.stringify(model),'Older workshop'),{name:'Older workshop',model:model});
});
test('rejects unsafe names, oversize UTF-8, malformed and invalid models',()=>{
 for(const title of ['', '   ', '../x', '..', 'a/b','a\\b','bad\0name','x'.repeat(81)])assert.throws(()=>normalizeProjectName(title));
 assert.equal(normalizeProjectName(' Cat house  '),'Cat house');
 assert.throws(()=>decodeProjectFile('not JSON'));
 assert.throws(()=>decodeProjectFile(JSON.stringify({format:'unknown',version:1,model:example()})));
 assert.throws(()=>decodeProjectFile(JSON.stringify({format:'sadies-workshop-project',version:2,name:'x',model:example()})));
 assert.throws(()=>decodeProjectFile(JSON.stringify({format:'sadies-workshop-project',version:1,name:'x',model:{version:1,pieces:[],nextId:0}})));
 assert.throws(()=>decodeProjectFile(' '.repeat(MAX_PROJECT_FILE_BYTES+1)));
 assert.throws(()=>decodeProjectFile('é'.repeat(MAX_PROJECT_FILE_BYTES/2+1)));
});
test('real File round-trip keeps editable title and uses a portable filename',async()=>{
 const model=example(),file=buildProjectFile('Sadie: Cat House?',model);
 assert.equal(file.type,'application/json');assert.equal(file.name,'Sadie- Cat House-.sadie.json');
 assert.deepEqual(await readProjectFile(file),{name:'Sadie: Cat House?',model:model});
 const legacy=new File([JSON.stringify(model)],'Old cottage.json',{type:'application/json'});
 assert.equal((await readProjectFile(legacy)).name,'Old cottage');
 assert.equal(buildProjectFile('CON',model).name,'Workshop CON.sadie.json');
 const unicode=buildProjectFile('🐱'.repeat(80),model);assert.ok(new TextEncoder().encode(unicode.name).length<=255);assert.equal((await readProjectFile(unicode)).name,'🐱'.repeat(80));
 let read=false;
 await assert.rejects(readProjectFile({size:MAX_PROJECT_FILE_BYTES+1,text(){read=true;return Promise.resolve('')}}));
 assert.equal(read,false);
});

test('mobile share falls back to plain text without changing any project data',async()=>{
 const model=example(),file=buildProjectFile('A little house',model);
 assert.equal(shareableProjectFile(file,()=>true),file);
 const plain=shareableProjectFile(file,f=>f.type==='text/plain');
 assert.equal(plain.name,'A little house.sadie.txt');assert.equal(plain.type,'text/plain');
 assert.deepEqual(await readProjectFile(plain),{name:'A little house',model});
 assert.equal(shareableProjectFile(file,()=>false),null);
});
