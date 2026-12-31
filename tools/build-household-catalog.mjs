// No imported executable content. Generate a deterministic browser-ready
// module from independent JSON descriptors; the model validates it again.
import {readFile,readdir,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),dir=new URL('content/household/',root);
const files=(await readdir(dir)).filter(f=>f.endsWith('.json')).sort(),catalog={};
for(const file of files){
 const asset=JSON.parse(await readFile(new URL(file,dir),'utf8'));
 if(!/^[a-z][a-z0-9-]*$/.test(asset.id)||asset.id+'.json'!==file||Object.hasOwn(catalog,asset.id))throw Error('Invalid asset id: '+file);
 catalog[asset.id]=asset;
}
const target=new URL('packages/model/household-catalog.js',root);
const output='// Generated from content/household/*.json by npm run assets:build. Do not edit.\nexport const HOUSEHOLD_CATALOG='+JSON.stringify(catalog,null,2)+';\n';
if(process.argv.includes('--check')){
 if(await readFile(target,'utf8')!==output)throw Error('Household asset bundle is stale. Run npm run assets:build.');
}else await writeFile(target,output);
