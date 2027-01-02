// Local storage transport only. The authoritative public document remains
// direct-town v3 and always passes the ordinary town loader after decoding.
// Fixed field positions and appearance IDs avoid repeating property names.
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.39';
const MAGIC='DT3-packed-1',STYLES=['cottage','townhouse','villa'],COLORS=['cream','sage','coral','azure','plum','ochre'];
const OPTIONAL=['bend','flexNodes','joints','upper','link','entry','entryPinned','anchorDetached','cage'];
const idNumber=id=>Number(id.slice(1));
const id=(p,n)=>{if(!Number.isSafeInteger(n)||n<0||n>=1e9)throw Error('Invalid packed town ID.');return p+n};
const fail=()=>{throw Error('Invalid packed town.')};
export function packDirectSave(plan,discovery=null){
 const roads=plan.roads.map(r=>[idNumber(r.id),...r.a,...r.b,...(r.autoFor?[r.autoFor.map(idNumber)]:r.family!==undefined?[r.family]:[])]);
 const places=plan.places.map(p=>{
  const a=[idNumber(p.id),...p.anchor,p.yaw];
  if(p.kind==='garden')return [...a,p.asset,p.scale];
  const appearance=STYLES.indexOf(p.style)*36+COLORS.indexOf(p.color)*6+p.variant;
  a.push(appearance);let mask=0;const rest=[];
  for(let i=0;i<OPTIONAL.length;i++)if(Object.hasOwn(p,OPTIONAL[i])){mask|=1<<i;rest.push(p[OPTIONAL[i]])}
  if(p.cells.length!==1||p.cells[0][0]!==0||p.cells[0][1]!==0||mask)a.push(p.cells.length===1&&p.cells[0][0]===0&&p.cells[0][1]===0?null:p.cells);
  if(mask)a.push([mask,...rest]);return a
 });
 return [MAGIC,plan.seed,plan.nextRoad,plan.nextPlace,roads,places,...(discovery?[discovery]:[])];
}
export function unpackDirectSave(value){
 // Backward compatibility: earlier raw v1/v2/v3 saves are still accepted
 // by the same ordinary loader; no conversion bypasses model validation.
 if(!Array.isArray(value))return value;
 if(![6,7].includes(value.length)||value[0]!==MAGIC||!Array.isArray(value[4])||!Array.isArray(value[5])||value[4].length+value[5].length>DIRECT_LIMITS.maxRecords)fail();
 const roads=value[4].map(r=>{
  if(!Array.isArray(r)||r.length<5||r.length>6||r.length===6&&!Array.isArray(r[5])&&!Number.isSafeInteger(r[5]))fail();
  return {id:id('r',r[0]),a:[r[1],r[2]],b:[r[3],r[4]],...(r.length===6?(Array.isArray(r[5])?{autoFor:r[5].map(n=>id('p',n))}:{family:r[5]}):{})}
 });
 const places=value[5].map(p=>{
  if(!Array.isArray(p)||p.length<5||p.length>7)fail();
  const base={id:id('p',p[0]),anchor:[p[1],p[2]],yaw:p[3]},a=p[4];
  if(typeof a==='string'){if(p.length!==6)fail();return {...base,kind:'garden',asset:a,scale:p[5]}}
  if(!Number.isInteger(a)||a<0||a>=STYLES.length*36)fail();
  const house={...base,kind:'house',style:STYLES[Math.floor(a/36)],color:COLORS[Math.floor(a/6)%6],variant:a%6,cells:p.length===5||p[5]===null?[[0,0]]:p[5]};
  if(p.length===7){const rest=p[6];if(!Array.isArray(rest)||!Number.isInteger(rest[0])||rest[0]<1||rest[0]>=1<<OPTIONAL.length)fail();let at=1;
   for(let i=0;i<OPTIONAL.length;i++)if(rest[0]&(1<<i)){if(at>=rest.length)fail();house[OPTIONAL[i]]=rest[at++]}
   if(at!==rest.length)fail();
  }
  return house
 });
 return {type:'direct-town',version:3,seed:value[1],nextRoad:value[2],nextPlace:value[3],roads,places}
}
