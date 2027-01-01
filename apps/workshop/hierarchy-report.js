// Lossless report encoding. A frontier is a list of [node, kind, pack];
// share equal cuts across stages. All measurements remain numeric and intact.
export function compactHierarchyReport(report){
 const frontiers=[],ids=new Map();
 const stages=report.stages.map(({frontier,...stage})=>{
  const cut=frontier.map(({id,kind,depth})=>[id,kind==='full'?1:0,depth]),key=JSON.stringify(cut);
  let frontierId=ids.get(key);if(frontierId===undefined){frontierId=frontiers.length;ids.set(key,frontierId);frontiers.push(cut)}
  return {...stage,frontierId}
 });
 return {...report,format:'Little Town geometry hierarchy benchmark v4',frontierEncoding:'frontiers[frontierId]: [node id, full=1/proxy=0, pack depth]',frontiers,stages}
}
export function expandHierarchyReport(report){
 if(!report.frontiers)return report;
 const {frontiers,frontierEncoding,stages,...rest}=report;
 return {...rest,format:'Little Town geometry hierarchy benchmark v3',stages:stages.map(({frontierId,...stage})=>({...stage,frontier:frontiers[frontierId].map(([id,kind,depth])=>({id,kind:kind?'full':'proxy',depth}))}))}
}
