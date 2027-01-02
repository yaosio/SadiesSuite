import {decodeProjectFile,encodeProjectFile,MAX_PROJECT_FILE_BYTES,normalizeProjectName} from '../../packages/model/index.js?v=0.17.27';

const extension='.sadie.json';
// Keep the user-facing title unchanged in the envelope; only the filename
// needs additional cross-platform character and reserved-name handling.
function filename(name){
 let stem=normalizeProjectName(name).replace(/[<>:"|?*]/g,'-').replace(/[. ]+$/,'');
 if(!stem)stem='Workshop project';
 if(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem))stem='Workshop '+stem;
 // A filesystem component is commonly limited to 255 UTF-8 bytes. Preserve
 // a full title in the project data while shortening an unusually long
 // multibyte filename without splitting an encoded character.
 const encoder=new TextEncoder();
 let safeStem='',bytes=0;
 for(const char of stem){
  const count=encoder.encode(char).length;if(bytes+count>240)break;
  safeStem+=char;bytes+=count;
 }
 return safeStem.replace(/[. ]+$/,'')+extension;
}
function legacyTitle(fileName){
 const stem=String(fileName??'').replace(/(?:\.sadie)?\.(?:json|txt)$/i,'').replace(/[\u0000-\u001f\u007f-\u009f/\\]/g,'-').trim();
 const name=[...stem].slice(0,80).join('');
 try{return normalizeProjectName(name)}catch{return 'Untitled project'}
}
export function buildProjectFile(name,documentModel){
 return new File([encodeProjectFile(name,documentModel)],filename(name),{type:'application/json'});
}
export function downloadProjectFile(file){
 const url=URL.createObjectURL(file);
 const anchor=document.createElement('a');anchor.href=url;anchor.download=file.name;
 document.body.appendChild(anchor);
 try{anchor.click()}finally{
  anchor.remove();
  // Safari and some mobile downloaders consume the URL asynchronously.
  setTimeout(()=>URL.revokeObjectURL(url),30_000);
 }
 return 'downloaded';
}
// JSON is not an accepted native share file type on every mobile browser.
// The same editable data may be shared as plain text; the filename signals
// the transport format, while the validated envelope remains unchanged.
export function shareableProjectFile(file,canShare){
 if(canShare(file))return file;
 const plain=new File([file],file.name.replace(/\.json$/i,'.txt'),{type:'text/plain'});
 return canShare(plain)?plain:null;
}
function supportedShareFile(file){
 try{
  if(typeof navigator.share!=='function'||typeof navigator.canShare!=='function')return null;
  return shareableProjectFile(file,candidate=>navigator.canShare({files:[candidate]}));
 }catch{return null}
}
export function canShareProject(file){return !!supportedShareFile(file)}
export async function shareOrDownloadProject(file){
 const attached=supportedShareFile(file);
 if(attached){
  try{await navigator.share({files:[attached]});return 'shared'}
  catch(error){
   if(error?.name==='AbortError')return 'cancelled';
  }
 }
 return downloadProjectFile(file);
}
export async function readProjectFile(file){
 if(!file||typeof file.text!=='function'||!Number.isFinite(file.size)||file.size>MAX_PROJECT_FILE_BYTES)
  throw Error('Choose a Workshop project file under 1 MB.');
 return decodeProjectFile(await file.text(),legacyTitle(file.name));
}
