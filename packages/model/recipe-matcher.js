// Declarative rule discrimination. A subject and a single selective gate
// identify candidates without enumerating arrangements. Other conditions
// and reusable numeric facts determine score. All rules are pure data.
const clamp=v=>Math.max(0,Math.min(1,v));
const ops=new Set(['eq','gte','lte']);
const validCondition=c=>!!c&&typeof c.fact==='string'&&ops.has(c.op)&&(c.op==='eq'?['string','number','boolean'].includes(typeof c.value)&&(!Number.isNaN(c.value)):Number.isFinite(c.value));
const matches=(v,c)=>c.op==='eq'?v===c.value:Number.isFinite(v)&&(c.op==='gte'?v>=c.value:v<=c.value);
const upper=(a,v)=>{let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m].gate.value<=v)lo=m+1;else hi=m}return lo};
const lower=(a,v)=>{let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m].gate.value<v)lo=m+1;else hi=m}return lo};
function gateGroup(){return {eq:new Map(),gte:[],lte:[]}}
export function compileRecipes(rules,{margin=.12}={}){
 const bySubject=new Map(),byId=new Map(),dependencies=new Map();
 for(const raw of rules){
  if(!raw||typeof raw.id!=='string'||byId.has(raw.id)||typeof raw.subject!=='string'||typeof raw.slot!=='string'||!validCondition(raw.gate)||!Number.isFinite(raw.base??0))throw Error('Invalid recipe rule');
  const requirements=raw.requirements??[],terms=raw.terms??[];
  if(requirements.some(c=>!validCondition(c))||terms.some(t=>typeof t.fact!=='string'||!Number.isFinite(t.from)||!Number.isFinite(t.to)||t.from===t.to||!Number.isFinite(t.weight)))throw Error('Invalid recipe fact');
  const deps=new Set([raw.gate.fact,...requirements.map(c=>c.fact),...terms.map(t=>t.fact)]),r={...raw,requirements,terms,deps};byId.set(r.id,r);
  let featureIndex=dependencies.get(r.subject);if(!featureIndex){featureIndex=new Map();dependencies.set(r.subject,featureIndex)}for(const fact of deps){let ids=featureIndex.get(fact);if(!ids){ids=new Set();featureIndex.set(fact,ids)}ids.add(r.id)}
  let subject=bySubject.get(r.subject);if(!subject){subject=new Map();bySubject.set(r.subject,subject)}
  let group=subject.get(r.gate.fact);if(!group){group=gateGroup();subject.set(r.gate.fact,group)}
  const g=r.gate;if(g.op==='eq'){if(!group.eq.has(g.value))group.eq.set(g.value,[]);group.eq.get(g.value).push(r)}else group[g.op].push(r)
 }
 for(const groups of bySubject.values())for(const group of groups.values()){group.gte.sort((a,b)=>a.gate.value-b.gate.value);group.lte.sort((a,b)=>a.gate.value-b.gate.value)}
 function choose(subject,facts,previous=null){
  const groups=bySubject.get(subject),changed=new Set(Object.keys(facts).filter(k=>!previous||previous.facts[k]!==facts[k]));if(previous)for(const k of Object.keys(previous.facts))if(!(k in facts))changed.add(k);
  if(previous&&!changed.size)return {...previous,evaluated:0,candidates:0};
  const affected=new Set(),dep=dependencies.get(subject);
  for(const fact of changed)for(const id of dep?.get(fact)??[])affected.add(id);
  if(previous&&!affected.size)return {...previous,facts:{...facts},evaluated:0,candidates:0};
  const eligible=new Map(),scores=new Map(),gates=new Map();let evaluated=0;
  // The available local features, not all configured fact names, drive
  // gate lookup. An absent feature cannot match a gate.
  for(const fact of Object.keys(facts)){const g=groups?.get(fact);if(!g)continue;
   let candidates=previous&&!changed.has(fact)?previous.gates.get(fact):null;
   if(!candidates){const v=facts[fact];candidates=[...(g.eq.get(v)??[]),...(Number.isFinite(v)?g.gte.slice(0,upper(g.gte,v)):[]),...(Number.isFinite(v)?g.lte.slice(lower(g.lte,v)):[])]}
   gates.set(fact,candidates);for(const r of candidates)eligible.set(r.id,r)
  }
  for(const [id,r] of eligible){
   let score=previous?.scores.get(id);
   if(score===undefined||affected.has(id)){evaluated++;score=r.requirements.every(c=>matches(facts[c.fact],c))?(r.base??0)+r.terms.reduce((v,t)=>v+t.weight*clamp((Number(facts[t.fact]??t.from)-t.from)/(t.to-t.from)),0):null}
   scores.set(id,score)
  }
  const winners=new Map();
  for(const [id,score] of scores){if(score===null)continue;const r=byId.get(id),old=winners.get(r.slot);if(!old||score>old.score||score===old.score&&id<old.id)winners.set(r.slot,{id,score,output:r.output})}
  for(const [slot,old] of previous?.winners??[]){const best=winners.get(slot),score=scores.get(old.id);if(score!=null&&best&&best.id!==old.id&&best.score-score<margin)winners.set(slot,{id:old.id,score,output:byId.get(old.id).output})}
  return {facts:{...facts},gates,scores,winners,evaluated,candidates:eligible.size}
 }
 return Object.freeze({choose,ruleCount:byId.size})
}
