// Verify every generated immutable hierarchy from one registry, with bounded
// workers. Each job still executes the complete deterministic compiler and
// optional exact codec proof; this is scheduling, not a cached pass result.
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {availableParallelism} from 'node:os';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
const root=fileURLToPath(new URL('../',import.meta.url)),registry=JSON.parse(await readFile(resolve(root,'content/storybook-assets/review-scenes.json'),'utf8'));
const jobs=[
 {name:'greenhouse',commands:[['tools/build-geometry-hierarchy.mjs','--check']]},
 {name:'mixed',commands:[['tools/build-geometry-hierarchy.mjs','--mixed','--check']]},
 ...Object.entries(registry).map(([key,spec])=>({
  name:key,commands:[['tools/build-geometry-hierarchy.mjs','--room='+key,'--check'],...(spec.exactLeaves?[['tools/build-hierarchy-codec.mjs','content/storybook-assets/'+spec.hierarchy,'--check']]:[])]
 }))
];
const arg=process.argv.find(s=>s.startsWith('--jobs=')),workers=arg?Number(arg.split('=')[1]):Math.min(3,availableParallelism());
if(!Number.isInteger(workers)||workers<1||workers>8)throw Error('asset check workers must be 1–8');
if(process.argv.includes('--list')){console.log(JSON.stringify(jobs));process.exit(0)}
const start=performance.now(),results=new Array(jobs.length);let next=0,failed=false;
function run(args){return new Promise((ok,fail)=>{const p=spawn(process.execPath,args,{cwd:root,stdio:['ignore','pipe','pipe']});let stdout='',stderr='';p.stdout.setEncoding('utf8');p.stderr.setEncoding('utf8');p.stdout.on('data',s=>stdout+=s);p.stderr.on('data',s=>stderr+=s);p.on('error',fail);p.on('close',(code,signal)=>code===0?ok(stdout.trim()):fail(Error(args.join(' ')+' exited '+(signal??code)+'\n'+stdout+stderr)))})}
async function worker(){
 while(!failed){const i=next++;if(i>=jobs.length)return;const job=jobs[i],t=performance.now(),lines=[];
  try{for(const args of job.commands)lines.push(await run(args));results[i]={name:job.name,ms:Math.round(performance.now()-t),lines};}
  catch(e){failed=true;console.error('Asset check FAILED:',job.name,e);return;}
 }
}
await Promise.all(Array.from({length:Math.min(workers,jobs.length)},worker));
if(failed)process.exitCode=1;
else{if(process.argv.includes('--verbose'))for(const r of results)console.log(r.name+' '+r.ms+'ms '+r.lines.join(' '));console.log('PASS '+jobs.length+' hierarchy fixtures, '+jobs.reduce((n,j)=>n+j.commands.length,0)+' deterministic checks; '+workers+' workers, '+Math.round(performance.now()-start)+'ms');}
