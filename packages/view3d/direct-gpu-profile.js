// Optional non-blocking WebGL GPU timings. No finish/readPixels, and never
// wait for a query on the render path. Browser support varies.
export function createDirectGpuProfile(gl){
 const ext=gl?.getExtension?.('EXT_disjoint_timer_query_webgl2');
 const supported=!!ext&&typeof gl.createQuery==='function';
 let active=null,pending=[],dropped=0,disjoints=0;
 function start(meta){if(!supported||active)return; if(pending.length>=8){dropped++;return}
  try{const q=gl.createQuery();if(!q)return;gl.beginQuery(ext.TIME_ELAPSED_EXT,q);active={q,meta}}catch{}
 }
 function end(){if(!active)return;try{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(active)}finally{active=null}}
 function poll(){const out=[];if(!supported)return out;
  try{if(gl.getParameter(ext.GPU_DISJOINT_EXT)){disjoints++;for(const x of pending)gl.deleteQuery(x.q);pending=[];return out}
   while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){const x=pending.shift();const ns=gl.getQueryParameter(x.q,gl.QUERY_RESULT);gl.deleteQuery(x.q);if(Number.isFinite(ns))out.push({...x.meta,ms:ns/1e6})}
  }catch{}return out
 }
 function clear(){if(active)end();for(const x of pending)gl.deleteQuery(x.q);pending=[];dropped=0;disjoints=0}
 return Object.freeze({supported,start,end,poll,clear,stats:()=>({supported,pending:pending.length,dropped,disjoints})})
}
