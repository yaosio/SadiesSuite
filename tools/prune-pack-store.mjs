// Drop only canonical store pages proven unreferenced by every registered
// hierarchy and codec manifest. Default is a dry-run; --prune is explicit.
import {readFile,readdir,stat,unlink} from 'node:fs/promises';
const base=new URL('../content/storybook-assets/',import.meta.url),store=new URL('pack-store/',base),registry=JSON.parse(await readFile(new URL('review-scenes.json',base))),refs=new Set();
for(const spec of Object.values(registry)){
 const url=new URL(spec.hierarchy,base),m=JSON.parse(await readFile(url));
 const visit=(pack,manifest,ext)=>{const u=new URL(pack.file,manifest);if(!u.href.startsWith(store.href)||!u.href.endsWith(ext)||!/^([a-f0-9]{64})\.(?:bin|meshopt)\.gz$/.test(u.pathname.split('/').at(-1)))throw Error('Noncanonical pack '+u);refs.add(u.href)};
 for(const p of m.packs)visit(p,url,'.bin.gz');
 if(spec.exactLeaves){const u=new URL(url);u.pathname=u.pathname.replace(/-hierarchy\.json$/,'-codec.json');const c=JSON.parse(await readFile(u));if(c.sourceHash!==m.sourceHash)throw Error('Codec source hash mismatch');for(const p of Object.values(c.packs))visit(p,u,'.meshopt.gz')}
}
const names=await readdir(store),files=new Set(names.map(name=>new URL(name,store).href));
for(const url of refs)if(!files.has(url))throw Error('Missing referenced pack '+url);
let bytes=0,count=0;for(const name of names){
 if(!/^[a-f0-9]{64}\.(?:bin|meshopt)\.gz$/.test(name))throw Error('Unexpected store entry '+name);
 const u=new URL(name,store);if(!refs.has(u.href)){const s=await stat(u);if(!s.isFile())throw Error('Nonfile store entry');bytes+=s.size;count++;if(process.argv.includes('--prune'))await unlink(u)}
}
console.log(JSON.stringify({referenced:refs.size,orphanPages:count,orphanBytes:bytes,pruned:process.argv.includes('--prune')}));
