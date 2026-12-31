import {readFile, readdir, lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, relative, posix} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parse} from 'acorn';

const root=fileURLToPath(new URL('../',import.meta.url));
export const rules=JSON.parse(await readFile(resolve(root,'architecture/rules.json'),'utf8'));

function walk(node,visitor){
 if(!node||typeof node!=='object')return;
 if(typeof node.type==='string')visitor(node);
 for(const [key,value] of Object.entries(node)){
  if(key==='loc'||key==='start'||key==='end')continue;
  if(Array.isArray(value))for(const item of value)walk(item,visitor);
  else if(value&&typeof value==='object')walk(value,visitor);
 }
}
// A release tag may change the cache key, never the dependency path.
function cleanSpecifier(specifier){
 if(typeof specifier!=='string'||!/^\.\.?\/[A-Za-z0-9_./-]+(?:\?v=[A-Za-z0-9._-]+)?$/.test(specifier))return null;
 return specifier.split('?')[0];
}
function layerFor(path){return rules.layers.find(l=>path.startsWith(l.prefix));}
export function checkSource(path,source,known){
 const errors=[],layer=layerFor(path);
 if(!layer)return [path+': unclassified runtime source'];
 let ast;
 try{ast=parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true});}catch(e){return [path+': '+e.message]}
 const report=(n,msg)=>errors.push(path+':'+n.loc.start.line+': '+msg);
 function checkImport(n,s){
  const clean=cleanSpecifier(s);
  if(!clean){report(n,'only explicit relative imports are allowed');return}
  const target=posix.normalize(posix.join(posix.dirname(path),clean));
  if(!known.has(target)){report(n,'missing or non-exact dependency '+target);return}
  if(target.startsWith(layer.prefix))return;
  if(!layer.allowedImports.includes(target))report(n,'forbidden dependency '+target);
 }
 const globals=new Set([...rules.forbiddenAll,...layer.forbidGlobals]),workerCallees=new Set();
 // Workers execute another script, just like HTML entry points. Require
 // a named, local module entry, never a computed URL or unlisted script.
 function checkWorker(n){
  const [url,opts]=n.arguments,base=url?.arguments?.[1];
  const spec=url?.arguments?.[0]?.value,clean=cleanSpecifier(spec);
  const moduleType=opts?.type==='ObjectExpression'&&opts.properties.length===1&&!opts.properties[0].computed&&opts.properties[0].kind==='init'&&opts.properties[0].key?.name==='type'&&opts.properties[0].value?.value==='module';
  const importBase=base?.type==='MemberExpression'&&!base.computed&&base.property.name==='url'&&base.object.type==='MetaProperty'&&base.object.meta.name==='import'&&base.object.property.name==='meta';
  const target=clean&&posix.normalize(posix.join(posix.dirname(path),clean));
  if(n.arguments.length!==2||url?.type!=='NewExpression'||url.callee.name!=='URL'||url.arguments.length!==2||!importBase||!moduleType||!target||!known.has(target)||!rules.workers?.[path]?.includes(target)){report(n,'unapproved worker module entry');return}
  workerCallees.add(n.callee);checkImport(n,spec);
 }
 walk(ast,n=>{
  if(n.type==='ImportDeclaration'||((n.type==='ExportNamedDeclaration'||n.type==='ExportAllDeclaration')&&n.source))checkImport(n,n.source.value);
  if(n.type==='ImportExpression'){if(n.source.type!=='Literal'||typeof n.source.value!=='string')report(n,'computed dynamic import is forbidden');else checkImport(n,n.source.value)}
  if(n.type==='NewExpression'&&n.callee.type==='Identifier'&&n.callee.name==='Worker')checkWorker(n);
  if(n.type==='Identifier'&&n.name==='Worker'&&!workerCallees.has(n))report(n,'worker must use an explicitly approved local module entry');
  if(n.type==='MemberExpression'&&n.computed&&n.property.type==='Literal'&&n.property.value==='Worker')report(n,'unapproved computed worker constructor');
  if(n.type==='Identifier'&&globals.has(n.name))report(n,'forbidden identifier '+n.name);
  if(n.type==='MemberExpression'&&n.computed&&n.property.type==='Literal'&&globals.has(n.property.value))report(n,'forbidden computed property '+n.property.value);
  if(n.type==='MemberExpression'&&n.object.type==='Identifier'){
   const property=n.computed?n.property.type==='Literal'?n.property.value:null:n.property.name;
   const member=n.object.name+'.'+property;
   if(layer.forbidMembers?.includes(member))report(n,'forbidden member '+member);
  }
 });
 return errors;
}
export function checkHTML(path,source){
 const required=rules.pages[path];
 if(!required)return [path+': unclassified HTML entry'];
 const errors=[],seen=[];
 // These pages are deliberately simple static entry points, not arbitrary HTML
 // documents. A strict script tag form prevents data-src/duplicate-attribute
 // confusion and catches missing closing tags before a browser interprets them.
 const actual=source.replace(/<!--[^]*?-->/g,'');
 if(/(?:[\s/])on[a-z]+\s*=|javascript\s*:/i.test(actual))errors.push(path+': inline event handlers/scripts are forbidden');
 if(/<\s*(?:base|iframe|object|embed)\b/i.test(actual))errors.push(path+': unmanaged navigation or embedded document is forbidden');
 const tags=[...actual.matchAll(/<script\b([^>]*?)>([\s\S]*?)<\/script\s*>/gi)];
 const opening=[...actual.matchAll(/<script\b/gi)].length;
 if(tags.length!==opening)errors.push(path+': malformed or unclosed script tag');
 for(const match of tags){
  // Match the entire attribute string. Only src and type are needed, in
  // either order. Extra attributes (including data-src and duplicate src)
  // are rejected instead of guessing which value the browser will use.
  const attrs={};let remaining=match[1].trim(),valid=true;
  while(remaining){
   const attr=remaining.match(/^(src|type)\s*=\s*(["'])(.*?)\2(?:\s+|$)/i);
   if(!attr||Object.hasOwn(attrs,attr[1].toLowerCase())){valid=false;break}
   attrs[attr[1].toLowerCase()]=attr[3];remaining=remaining.slice(attr[0].length);
  }
  if(!valid||!attrs.src||match[2].trim()||!attrs.src.startsWith('.')){errors.push(path+': script must be an approved external module');continue}
  if(attrs.type!=='module')errors.push(path+': script must use type=module');
  const clean=cleanSpecifier(attrs.src);
  if(!clean){errors.push(path+': invalid entry specifier');continue}
  const target=posix.normalize(posix.join(posix.dirname(path),clean));
  if(!required.includes(target))errors.push(path+': unapproved entry '+target);
  seen.push(target);
 }
 for(const item of required)if(seen.filter(x=>x===item).length!==1)errors.push(path+': expected exactly one '+item);
 return errors;
}
async function files(dir){
 const names=await readdir(dir),out=[];
 for(const name of names){
  if(name==='node_modules'||name==='.git')continue;
  const path=resolve(dir,name),st=await lstat(path);
  if(st.isSymbolicLink())throw Error('Symlink not allowed: '+relative(root,path));
  if(st.isDirectory())out.push(...await files(path));
  else out.push(relative(root,path).split('\\').join('/'));
 }
 return out;
}
export async function checkRepository(){
 const all=await files(root),known=new Set(all),errors=[];
 for(const path of all){
  if(path.startsWith('vendor/')){
   if(!rules.vendor[path])errors.push(path+': unapproved vendor file');
   else if(createHash('sha256').update(await readFile(resolve(root,path))).digest('hex')!==rules.vendor[path])errors.push(path+': vendor hash mismatch');
   continue;
  }
  if(/\.(js|mjs|cjs|ts|tsx|jsx)$/i.test(path)&&!path.startsWith('tools/')&&!path.startsWith('tests/')){
   if(!path.endsWith('.js'))errors.push(path+': unsupported runtime code extension');
   else errors.push(...checkSource(path,await readFile(resolve(root,path),'utf8'),known));
  }
  if(/\.(html|htm)$/i.test(path))errors.push(...checkHTML(path,await readFile(resolve(root,path),'utf8')));
 }
 for(const path of Object.keys(rules.vendor))if(!known.has(path))errors.push(path+': missing pinned vendor file');
 for(const path of Object.keys(rules.pages))if(!known.has(path))errors.push(path+': missing entry page');
 for(const [owner,targets] of Object.entries(rules.workers??{})){if(!known.has(owner))errors.push(owner+': missing worker owner');for(const path of targets)if(!known.has(path))errors.push(path+': missing worker entry');}
 for(const layer of rules.layers)if(!known.has(layer.publicEntry))errors.push(layer.publicEntry+': missing public entry');
 return errors;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const errors=await checkRepository();
 if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
 else console.log('Architecture checks passed (dependency boundaries, entry points, pinned vendor, and banned escape hatches).');
}
