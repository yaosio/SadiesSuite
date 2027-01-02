// Deterministic opportunity memory. No clock, random source, world mutation,
// renderer, timer, or geometry planner. The caller supplies relevant real
// committed facts/events and separately checked counterfactual candidates.
const LIMIT=128,AREA_LIMIT=64,EVENT_LIMIT=12;
const CONDITIONS=new Set(['eq','gte','lte']);
const EVENT_CLASS=Object.freeze({road:'geometry',door:'connection',house:'structure',decorate:'decoration',visit:'visit','neighbor-activity':'activity'});
const PLAYER=new Set(['road','door','house','decorate']),SEMANTIC=new Set(['visit','neighbor-activity']);
const CONDITION=(fact,op,value)=>({fact,op,value});
const action=(id,subject,target,kind,requirements=[],extra={})=>Object.freeze({id,subject,target,kind,requirements:Object.freeze(requirements),maxRoadRecords:16,maxLength:18,maxDecorations:0,threshold:.55,winnerMargin:.08,...extra});
// Shared action kinds, not a bespoke if/else implementation for each wish.
// A geometry planner can offer the same action for another region recipe.
export const PATIENT_ACTIONS=Object.freeze([
 action('race-close','region','race','join-open-ends',[CONDITION('closed','eq',false),CONDITION('length','gte',8)],{requiresClosed:true}),
 action('race-bay','region','race','grow-side-loop',[CONDITION('closed','eq',false),CONDITION('length','gte',8)],{requiresClosed:true,minEvidence:2}),
 action('park-close','region','park','join-open-ends',[CONDITION('closed','eq',false),CONDITION('insideNature','gte',1)],{requiresClosed:true}),
 action('courtyard-close','region','courtyard','join-open-ends',[CONDITION('closed','eq',false),CONDITION('adjacentHouses','gte',2)],{requiresClosed:true}),
 action('explore-spur','path','explore','grow-explore-spur',[CONDITION('length','gte',6)],{maxRoadRecords:5,maxLength:9,threshold:.55,firstGrowth:true}),
 action('garden-spur','path','garden','grow-garden-spur',[CONDITION('length','gte',4)],{maxRoadRecords:4,maxLength:9,threshold:.55}),
 action('walk-join','path','walk','connect-neighbor',[CONDITION('connected','eq',false)]),
 action('green-edge','path','garden','decorate-edge',[CONDITION('nearNature','gte',1)],{maxRoadRecords:0,maxLength:0,maxDecorations:1,threshold:.55}),
]);
const str=(v,max=256)=>typeof v==='string'&&v.length>0&&v.length<=max;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const bounded=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
const match=(v,c)=>c.op==='eq'?v===c.value:finite(v)&&(c.op==='gte'?v>=c.value:v<=c.value);
const canonical=v=>typeof v==='string'?JSON.stringify(v):typeof v==='number'&&Number.isFinite(v)?JSON.stringify(v):typeof v==='boolean'?String(v):v===null?'null':null;
// Canonical relevant-fact fingerprints are for identity only, never a
// random seed. Round/bin noisy numeric facts at the provider if appropriate.
export function wishFactFingerprint(facts){const rows=[];for(const k of Object.keys(facts??{}).sort()){const v=canonical(facts[k]);if(v===null)throw Error('Wish fingerprints require scalar facts');rows.push(JSON.stringify(k)+':'+v)}return '{'+rows.join(',')+'}'}
function compile(rules){const by=new Map(),ids=new Set();for(const r of rules){if(!str(r.id)||ids.has(r.id)||!str(r.subject)||!str(r.target)||!str(r.kind)||!bounded(r.maxRoadRecords,64)||!finite(r.maxLength)||r.maxLength<0||r.maxLength>64||!bounded(r.maxDecorations,4)||!finite(r.threshold)||!finite(r.winnerMargin)||!(r.requirements??[]).every(c=>str(c.fact)&&CONDITIONS.has(c.op)&&canonical(c.value)!==null))throw Error('Invalid patient action');ids.add(r.id);const k=r.subject+'|'+r.target;let a=by.get(k);if(!a)by.set(k,a=[]);a.push(r)}return by}
function relevantEvent(e){
 if(e?.local!==true||e.meaningful!==true||!str(e.fingerprint,512))return null;
 if(e.origin==='player'&&PLAYER.has(e.kind)||e.origin==='semantic'&&SEMANTIC.has(e.kind))return EVENT_CLASS[e.kind];
 return null // auto, render, restore, undo, redo, idle, timer cannot count.
}
const eligibility=o=>o&&o.unrealized===true&&o.established!==true&&finite(o.currentScore)&&finite(o.bestAlternative)&&o.currentScore>=o.bestAlternative-.10&&str(o.lineage)&&str(o.area)&&str(o.subject)&&str(o.target)&&str(o.sourceFingerprint,2048)&&str(o.contextFingerprint,2048);
function eventKey(e){return e.fingerprint}
const contextKey=o=>JSON.stringify([o.subject,o.target,o.sourceFingerprint,o.contextFingerprint]);
function requestKey(o,e){return JSON.stringify([o.lineage,o.sourceFingerprint,o.contextFingerprint,eventKey(e)])}
const safeEntry=x=>x&&str(x.lineage)&&str(x.area)&&str(x.subject)&&str(x.target)&&str(x.sourceFingerprint,2048)&&str(x.contextFingerprint,2048)&&['armed','dormant','fulfilled','vetoed'].includes(x.status);
export function createPathWishes({rules=PATIENT_ACTIONS,seed=0,maxWishes=LIMIT,maxAreas=AREA_LIMIT,maxActionsPerArea=1,maxRoadRecordsPerArea=16,maxDecorationsPerArea=2,restore=null}={}){
 if(!Number.isSafeInteger(seed)||!bounded(maxWishes,LIMIT)||!bounded(maxAreas,AREA_LIMIT)||!bounded(maxActionsPerArea,8)||!bounded(maxRoadRecordsPerArea,64)||!bounded(maxDecorationsPerArea,8))throw Error('Invalid patient bounds');
 const registry=compile(rules),entries=new Map(),areas=new Map(),requests=new Map(),reservations=new Map();
 const vacant=()=>({actions:0,roads:0,decorations:0});
 if(restore?.version===1&&restore.seed===seed){
  const priorEntries=Array.isArray(restore.entries)?restore.entries:[],priorAreas=Array.isArray(restore.areas)?restore.areas:[];
  for(const x of priorEntries.slice(0,maxWishes))if(safeEntry(x)&&!entries.has(x.lineage))entries.set(x.lineage,{lineage:x.lineage,area:x.area,subject:x.subject,target:x.target,armEvent:str(x.armEvent,512)?x.armEvent:null,sourceFingerprint:x.sourceFingerprint,contextFingerprint:x.contextFingerprint,status:x.status,evidence:[...new Set((Array.isArray(x.evidence)?x.evidence:[]).filter(v=>Object.values(EVENT_CLASS).includes(v)))].slice(0,6),seen:[...new Set((Array.isArray(x.seen)?x.seen:[]).filter(v=>str(v,768)))].slice(0,EVENT_LIMIT),attempted:[...new Set((Array.isArray(x.attempted)?x.attempted:[]).filter(v=>str(v,4608)))].slice(0,EVENT_LIMIT),armedContext:str(x.armedContext,4608)?x.armedContext:contextKey(x)});
  for(const row of priorAreas.slice(0,maxAreas))if(Array.isArray(row)&&row.length===2){const [k,v]=row;if(str(k)&&v&&bounded(v.actions,8)&&bounded(v.roads,64)&&bounded(v.decorations,8))areas.set(k,{actions:v.actions,roads:v.roads,decorations:v.decorations})}
 }
 function ruleSet(o){return (registry.get(o.subject+'|'+o.target)??[]).filter(r=>(r.requirements??[]).every(c=>match(o.facts?.[c.fact],c)))}
 function room(area,roads=0,decor=0){const v=areas.get(area)??vacant();return (areas.has(area)||areas.size<maxAreas)&&v.actions<maxActionsPerArea&&v.roads+roads<=maxRoadRecordsPerArea&&v.decorations+decor<=maxDecorationsPerArea}
 function cancel(token){const r=requests.get(token);if(r&&reservations.get(r.area)===token)reservations.delete(r.area);return requests.delete(token)}
 function cancelLineage(id){for(const [token,r] of requests)if(r.lineage===id)cancel(token)}
 function observe(o,event=null){
  if(!o||!str(o.lineage))return {status:'ignored'};let entry=entries.get(o.lineage),firstGrowth=false;let possible=eligibility(o)?ruleSet(o):[];
  // Explicit user veto is never cleared by context churn. A caller with a
  // genuinely replaced source defines a new lineage, not a new fingerprint.
  if(entry?.status==='vetoed'||entry?.status==='fulfilled')return {status:entry.status};
  if(!possible.length||!room(o.area)){if(entry){entry.status='dormant';entry.evidence=[];cancelLineage(entry.lineage)}return {status:'dormant'}}
  if(!entry||entry.status==='dormant'||entry.subject!==o.subject||entry.target!==o.target){
   if(!entry&&entries.size>=maxWishes)return {status:'bounded'};
   if(entry)cancelLineage(entry.lineage);entry={lineage:o.lineage,area:o.area,subject:o.subject,target:o.target,armEvent:str(event?.fingerprint,512)?event.fingerprint:null,sourceFingerprint:o.sourceFingerprint,contextFingerprint:o.contextFingerprint,armedContext:contextKey(o),status:'armed',evidence:[],seen:entry?.seen??[],attempted:entry?.attempted??[]};entries.set(o.lineage,entry);
   // A distinctly authored explorer may continue its just-completed
   // journey into vacant land. Only the explicit declarative first-growth
   // rule can evaluate on its initial real player road event.
   firstGrowth=o.facts?.freshFamily===true&&event?.origin==='player'&&event.kind==='road'&&relevantEvent(event)==='geometry'&&possible.some(r=>r.firstGrowth);
   if(!firstGrowth)return {status:'armed'};possible=possible.filter(r=>r.firstGrowth)
  }
  const category=relevantEvent(event),currentKey=contextKey(o),changed=currentKey!==contextKey(entry);
  if(changed){cancelLineage(entry.lineage);entry.contextFingerprint=o.contextFingerprint;entry.sourceFingerprint=o.sourceFingerprint;entry.area=o.area}
  if(!category||!firstGrowth&&(!changed||entry.armEvent===event.fingerprint||entry.armedContext===currentKey)||entry.attempted.includes(currentKey)||entry.attempted.length>=EVENT_LIMIT)return {status:'waiting'};
  const ek=eventKey(event);if(entry.seen.includes(ek)||entry.seen.length>=EVENT_LIMIT)return {status:'waiting'};
  entry.seen.push(ek);if(!entry.evidence.includes(category))entry.evidence.push(category);
  // Every new meaningful context can request at most one checked proposal
  // set. The decision is not earned by waiting or repeating an old event.
  const token=requestKey(o,event),request={token,lineage:o.lineage,area:o.area,subject:o.subject,target:o.target,sourceFingerprint:o.sourceFingerprint,contextFingerprint:o.contextFingerprint,currentScore:o.currentScore,evidence:Object.freeze([...entry.evidence]),actions:Object.freeze(possible.map(r=>Object.freeze({id:r.id,kind:r.kind,maxRoadRecords:r.maxRoadRecords,maxLength:r.maxLength,maxDecorations:r.maxDecorations}))),rules:possible};
  entry.attempted.push(currentKey);requests.set(token,request);return {status:'evaluate',request:Object.freeze({...request,rules:undefined})}
 }
 function utility(r,c,req){if(req.evidence.length<(r.minEvidence??1)||!c||!str(c.id)||c.action!==r.kind||c.checked!==true||c.safe!==true||c.target!==req.target||c.contextFingerprint!==req.contextFingerprint||!finite(c.afterScore)||!finite(c.bestAlternative)||c.afterScore<c.bestAlternative+r.winnerMargin||!bounded(c.newRoadRecords,r.maxRoadRecords)||!finite(c.newLength)||c.newLength<0||c.newLength>r.maxLength||!bounded(c.newDecorations??0,r.maxDecorations)||(!c.newRoadRecords&&!c.newDecorations)||r.requiresClosed&&(c.closed!==true||c.realizesActivity!==true)||!room(req.area,c.newRoadRecords,c.newDecorations??0))return null;
  const value=c.afterScore-req.currentScore+.60*Number(c.realizesActivity===true)+.25*Number(c.usefulVisualOrConnection===true)+.20*Number(req.evidence.length>=1)+.10*Number(req.evidence.length>=2)-.18*c.newLength/18-.10*c.newRoadRecords/16;
  return value>=r.threshold?value:null
 }
 function choose(token,candidates){const req=requests.get(token);if(!req||req.chosen)return null;const e=entries.get(req.lineage);if(e?.status!=='armed'||e.contextFingerprint!==req.contextFingerprint||e.sourceFingerprint!==req.sourceFingerprint||reservations.has(req.area)||!Array.isArray(candidates)||candidates.length>12){cancel(token);return null}
  let best=null;for(const c of candidates)for(const r of req.rules){const v=utility(r,c,req);if(v===null)continue;if(!best||v>best.utility||v===best.utility&&(c.newLength<best.candidate.newLength||c.newLength===best.candidate.newLength&&(c.newRoadRecords<best.candidate.newRoadRecords||c.newRoadRecords===best.candidate.newRoadRecords&&(c.id<best.candidate.id||c.id===best.candidate.id&&r.id<best.ruleId))))best={candidate:c,utility:v,ruleId:r.id}}
  if(!best){cancel(token);return null}
  // Store score metadata only; geometry stays with the checked planner and
  // must be revalidated by the editor immediately before committing.
  const c=best.candidate;req.chosen={utility:best.utility,ruleId:best.ruleId,candidate:Object.freeze({id:c.id,action:c.action,target:c.target,contextFingerprint:c.contextFingerprint,afterScore:c.afterScore,bestAlternative:c.bestAlternative,newLength:c.newLength,newRoadRecords:c.newRoadRecords,newDecorations:c.newDecorations??0,closed:c.closed===true,realizesActivity:c.realizesActivity===true,usefulVisualOrConnection:c.usefulVisualOrConnection===true})};reservations.set(req.area,token);return Object.freeze({token,...req.chosen})
 }
 function canCommit(token,{sourceFingerprint,contextFingerprint}={}){const req=requests.get(token),e=req&&entries.get(req.lineage),c=req?.chosen?.candidate;return !!(req&&c&&reservations.get(req.area)===token&&e?.status==='armed'&&e.sourceFingerprint===sourceFingerprint&&e.contextFingerprint===contextFingerprint&&req.sourceFingerprint===sourceFingerprint&&req.contextFingerprint===contextFingerprint&&room(req.area,c.newRoadRecords,c.newDecorations))}
 function commit(token,revision){if(!canCommit(token,revision)){cancel(token);return false}const req=requests.get(token),e=entries.get(req.lineage),c=req.chosen.candidate;
  // Only call after the exact editor transaction succeeds in the same turn
  // as canCommit. No authored records or geometry are mutated here.
  const v=areas.get(req.area)??vacant();areas.set(req.area,{actions:v.actions+1,roads:v.roads+c.newRoadRecords,decorations:v.decorations+c.newDecorations});e.status='fulfilled';cancelLineage(req.lineage);return true
 }
 function veto(lineage){if(!str(lineage))return false;const e=entries.get(lineage);if(!e)return false;e.status='vetoed';cancelLineage(lineage);return true}
 function save(){return {version:1,seed,entries:[...entries.values()].map(e=>({...e,evidence:[...e.evidence],seen:[...e.seen],attempted:[...e.attempted]})),areas:[...areas].map(([k,v])=>[k,{...v}])}}
 return Object.freeze({observe,choose,canCommit,commit,veto,cancel,save,state:id=>entries.has(id)?Object.freeze({...entries.get(id),evidence:Object.freeze([...entries.get(id).evidence]),seen:Object.freeze([...entries.get(id).seen]),attempted:Object.freeze([...entries.get(id).attempted])}):null,stats:()=>({wishes:entries.size,areas:areas.size,pending:requests.size,fulfilled:[...entries.values()].filter(e=>e.status==='fulfilled').length,vetoed:[...entries.values()].filter(e=>e.status==='vetoed').length})})
}
