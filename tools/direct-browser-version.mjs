import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
export async function directBrowserVersion(root){const html=await readFile(resolve(root,'apps/workshop/toy.html'),'utf8'),v=html.match(/id="app-version">(v[0-9]+\.[0-9]+\.[0-9]+)<\/small>/)?.[1];if(!v)throw Error('Missing direct town release marker');return v}

export async function runtimeBrowserVersion(root){const {version}=JSON.parse(await readFile(resolve(root,'runtime-version.json'),'utf8'));if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid runtime release stamp');return version}
