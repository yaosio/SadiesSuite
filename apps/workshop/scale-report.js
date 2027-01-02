// Lossless compact export for AI/device reports. No raw player state.
// Metric and frame field names occur once; arrays are kept on one line.
const FORMAT='Little Town progressive size benchmark v2';
const ORIGINAL='Little Town progressive size benchmark v1';
const metricFields=['n','median','p95','max'];
const lists=['worst','worstDisplay','firstFrames'];
export function compactScaleReport(report){
 const metricKeys=new Set(),frameKeys=new Set();
 for(const r of report.results)for(const s of Object.values(r.stages)){
  for(const m of [s.metrics,s.steady])for(const k of Object.keys(m))metricKeys.add(k);
  for(const list of lists)for(const row of s[list]??[])for(const k of Object.keys(row))frameKeys.add(k);
 }
 const metrics=[...metricKeys],frames=[...frameKeys],vec=(keys,obj)=>keys.map(k=>Object.hasOwn(obj,k)?obj[k]:null);
 const encodeStats=m=>metrics.map(k=>!Object.hasOwn(m,k)?null:m[k].n?metricFields.map(f=>m[k][f]):[]);
 const encodeStage=s=>{
  const {metrics,steady,worst,worstDisplay,firstFrames,...rest}=s;
  const rows=[],indexes=new Map(),encodeRows=ls=>ls.map(row=>{
   const v=vec(frames,row),key=JSON.stringify(v);
   if(!indexes.has(key)){indexes.set(key,rows.length);rows.push(v)}
   return indexes.get(key);
  });
  const out={...rest,metrics:encodeStats(metrics),steady:encodeStats(steady)};
  for(const key of lists)if(s[key])out[key]=encodeRows(s[key]);
  out.rows=rows;return out;
 };
 const {results,...head}=report;
 return {...head,format:FORMAT,encoding:{metricKeys:metrics,metricFields,frameKeys:frames,emptyMetric:'[] means n=0, null means absent; row lists reference rows by zero-based index'},results:results.map(r=>({...r,stages:Object.fromEntries(Object.entries(r.stages).map(([k,s])=>[k,encodeStage(s)]))}))};
}
export function expandScaleReport(report){
 if(report.format===ORIGINAL)return report;
 if(report.format!==FORMAT)throw Error('Unknown scale report format');
 const {encoding,results,...head}=report,{metricKeys,metricFields,frameKeys}=encoding;
 const decodeStats=m=>Object.fromEntries(m.flatMap((s,i)=>s===null?[]:[[metricKeys[i],s.length?Object.fromEntries(metricFields.map((k,j)=>[k,s[j]])):{n:0}]]));
 const decodeStage=s=>{
  const {metrics,steady,rows,...rest}=s,decoded=rows.map(row=>Object.fromEntries(row.flatMap((v,i)=>v===null?[]:[[frameKeys[i],v]])));
  const out={...rest,metrics:decodeStats(metrics),steady:decodeStats(steady)};
  for(const key of lists)if(s[key])out[key]=s[key].map(i=>decoded[i]);
  return out;
 };
 return {...head,format:ORIGINAL,results:results.map(r=>({...r,stages:Object.fromEntries(Object.entries(r.stages).map(([k,s])=>[k,decodeStage(s)]))}))};
}
export function scaleReportText(report,{verbose=false}={}){
 if(verbose)return JSON.stringify(report,null,2);
 const packed=compactScaleReport(report),{summary,encoding,results,...head}=packed;
 // Small line-addressable envelope, not one giant minified line.
 const lines=Object.entries(head).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v));
 lines.push('"summary":[\n'+summary.map(v=>JSON.stringify(v)).join(',\n')+'\n]');
 lines.push('"encoding":'+JSON.stringify(encoding));
 lines.push('"results":[\n'+results.map(r=>{
  const {stages,...rest}=r;return '{'+Object.entries(rest).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',')+',\n"stages":{\n'+Object.entries(stages).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}}';
 }).join(',\n')+'\n]');
 return '{\n'+lines.join(',\n')+'\n}';
}
