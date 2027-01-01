// One canonical URL per runtime module per release. ES modules are keyed
// by complete URL: mixed ?v= values instantiate duplicate model caches,
// recipe catalogs and singleton state. Keep local imports on one stamp.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {dirname,resolve,relative,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),{version}=JSON.parse(await readFile(resolve(root,'runtime-version.json'),'utf8'));
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid runtime version');
const files=[];
async function walk(dir){for(const n of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,n.name);if(n.isDirectory())await walk(p);else if(['.js','.html','.css'].includes(extname(p)))files.push(p)}}
await walk(resolve(root,'packages'));await walk(resolve(root,'apps'));
const known=new Set(files);let changed=0;
for(const file of files){
 const text=await readFile(file,'utf8'),next=text.replace(/(['"])(\.\.?\/[^'"\s?]+\.(?:js|css))(?:\?v=[\w.-]+)?\1/g,(all,quote,path)=>{
  const target=resolve(dirname(file),path);return known.has(target)?quote+path+'?v='+version+quote:all
 });
 if(next!==text){changed++;if(process.argv.includes('--check'))console.error('Noncanonical module URL:',relative(root,file));else await writeFile(file,next)}
}
if(process.argv.includes('--check')&&changed)throw Error('Run npm run runtime:stamp');
console.log('Runtime',version,changed?'updated '+changed+' files':'canonical');
