import test from 'node:test';
import assert from 'node:assert/strict';
import {checkSource,checkHTML,checkRepository} from '../tools/check-architecture.mjs';
const known=new Set(['packages/camera/index.js','packages/view3d/index.js','apps/workshop/main.js','apps/map-editor/main.js','vendor/three.module.min.js','packages/view3d/private.js']);
test('real repository obeys the architecture policy',async()=>assert.deepEqual(await checkRepository(),[]));
test('allows the documented public API',()=>assert.deepEqual(checkSource('apps/workshop/main.js',"import {} from '../../packages/camera/index.js';",known),[]));
test('blocks app-to-app coupling',()=>assert.match(checkSource('apps/workshop/main.js',"import '../map-editor/main.js';",known).join(),/forbidden dependency/));
test('blocks direct private rendering imports and renderer imports into core',()=>{
 assert.match(checkSource('apps/workshop/main.js',"import '../../packages/view3d/private.js';",known).join(),/forbidden dependency/);
 assert.match(checkSource('packages/camera/index.js',"import '../../vendor/three.module.min.js';",known).join(),/forbidden dependency/);
});
test('checks reexports and dynamic imports, not just static imports',()=>{
 assert.match(checkSource('packages/camera/index.js',"export * from '../view3d/index.js';",known).join(),/forbidden dependency/);
 assert.match(checkSource('packages/camera/index.js',"import('../view3d/index.js');",known).join(),/forbidden dependency/);
 assert.match(checkSource('apps/workshop/main.js',"import(target);",known).join(),/computed dynamic import/);
});
test('blocks DOM and browser dependencies in camera math',()=>assert.match(checkSource('packages/camera/index.js',"document.createElement('div');",known).join(),/forbidden identifier document/));
test('blocks eval, require and Function escape hatches',()=>{
 for(const source of ["eval('1')","new Function('')","require('x')","globalThis['eval']('1')"])assert.notEqual(checkSource('apps/workshop/main.js',source,known).length,0);
});
test('blocks new unclassified source and inline HTML scripts',()=>{
 assert.match(checkSource('rogue.js','export {}',known).join(),/unclassified/);
 assert.match(checkHTML('apps/workshop/index.html','<script>alert(1)</script>').join(),/approved external module/);
 assert.match(checkHTML('apps/workshop/index.html','<button onclick="f()">x</button>').join(),/inline event/);
});
test('camera math cannot accidentally depend on wall clock or random numbers',()=>{
 for(const source of ['Date.now()', 'performance.now()', 'Math.random()', "Math['random']()", "self.fetch('x')"])assert.notEqual(checkSource('packages/camera/index.js',source,known).length,0);
});
test('HTML entry-point checks reject ambiguous and unclosed script tags',()=>{
 const path='apps/workshop/index.html';
 assert.deepEqual(checkHTML(path,'<script src="./main.js" type="module"></script>'),[]);
 const invalid=[
  '<script data-src="./main.js" src="https://other.example/code.js" type="module"></script>',
  '<script src="./main.js" src="./rogue.js" type="module"></script>',
  '<script src="./main.js" type="module">',
  '<base href="https://other.example/"><script src="./main.js" type="module"></script>',
  '<iframe srcdoc="<p>other document</p>"></iframe><script src="./main.js" type="module"></script>',
  '<img src=x/onerror="f()"><script src="./main.js" type="module"></script>'
 ];
 for(const html of invalid)assert.notEqual(checkHTML(path,html).length,0,html);
});

test('release cache keys cannot change the resolved dependency boundary',()=>{
 assert.deepEqual(checkSource('apps/workshop/main.js',"import {} from '../../packages/camera/index.js?v=0.1.1';",known),[]);
 assert.match(checkSource('apps/workshop/main.js',"import '../map-editor/main.js?v=0.1.1';",known).join(),/forbidden dependency/);
 assert.notEqual(checkSource('apps/workshop/main.js',"import '../../packages/camera/index.js?other=1';",known).length,0);
 assert.deepEqual(checkHTML('apps/workshop/index.html','<script type="module" src="./main.js?v=0.1.1"></script>'),[]);
});

test('model and rendering remain separate for the first building kit',()=>{
 const paths=new Set([...known,'packages/model/index.js']);
 assert.deepEqual(checkSource('apps/workshop/main.js',"import {} from '../../packages/model/index.js?v=0.2.0';",paths),[]);
 assert.match(checkSource('packages/model/index.js',"import '../view3d/index.js?v=0.2.0';",paths).join(),/forbidden dependency/);
 assert.match(checkSource('packages/model/index.js',"document.createElement('div');",paths).join(),/forbidden identifier document/);
});

test('workers must use a registered same-origin module entry',()=>{
 const paths=new Set([...known,'apps/workshop/toy.js','apps/workshop/toy-worker.js']);
 const src="new Worker(new URL('./toy-worker.js?v=0.9.1',import.meta.url),{type:'module'})";
 assert.deepEqual(checkSource('apps/workshop/toy.js',src,paths),[]);
 for(const s of ["new Worker('https://other.example/worker.js')","new Worker(new URL(name,import.meta.url),{type:'module'})","new Worker(new URL('./toy-worker.js',import.meta.url),{type:'classic'})","new Worker(new URL('./main.js',import.meta.url),{type:'module'})","new globalThis.Worker(foo)","new globalThis['Worker'](foo)","new SharedWorker(foo)"])
  assert.notEqual(checkSource('apps/workshop/toy.js',s,paths).length,0,s);
 assert.notEqual(checkSource('apps/workshop/main.js',src,paths).length,0);
});

test('browser playback belongs only to the sound adapter',()=>{
 const paths=new Set([...known,'packages/audio/index.js','packages/model/index.js']);
 assert.deepEqual(checkSource('apps/workshop/main.js',"import {} from '../../packages/audio/index.js';",paths),[]);
 for(const s of ["new AudioContext()","new Audio('x')","new globalThis.AudioContext()","window['webkitAudioContext']"])assert.notEqual(checkSource('apps/workshop/main.js',s,paths).length,0,s);
 assert.notEqual(checkSource('packages/view3d/index.js',"new AudioContext()",paths).length,0);
 assert.deepEqual(checkSource('packages/audio/index.js',"new AudioContext()",paths),[]);
});
