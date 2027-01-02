// Room hierarchy pages have a canonical content address independent of scene.
// Raw data IDs are stable across compatible gzip encoders. Meshopt pages use
// their encoded gzip byte digest because the exact codec check requires it.
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {dirname} from 'node:path';
export const packFile=(data,ext)=>'../pack-store/'+createHash('sha256').update(data).digest('hex')+ext;
export async function publishPack(path,bytes,valid){
 let existing;
 try{existing=await readFile(path)}catch(e){if(e.code!=='ENOENT')throw e}
 if(existing){if(!valid(existing))throw Error('Invalid immutable pack '+path);return existing}
 await mkdir(dirname(path),{recursive:true});
 const tmp=path+'.tmp-'+process.pid;
 await writeFile(tmp,bytes);await rename(tmp,path);return bytes
}
