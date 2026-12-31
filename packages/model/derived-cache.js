// Derived caches are optional and never authoritative. Bound by actual
// retained work, not just entry count: a 400-room model and a single-room
// model cannot reasonably be charged the same amount of memory.
export function createWeightedCache({maxWeight,maxEntries,weight}){
 const entries=new Map();let total=0;
 function remove(key){const old=entries.get(key);if(old){total-=old.weight;entries.delete(key)}}
 function get(key){const old=entries.get(key);if(!old)return undefined;entries.delete(key);entries.set(key,old);return old.value}
 function set(key,value){const n=weight(value);if(!Number.isFinite(n)||n<0)throw Error('Invalid derived cache weight.');remove(key);
  if(n>maxWeight)return value;
  entries.set(key,{value,weight:n});total+=n;
  while(total>maxWeight||entries.size>maxEntries)remove(entries.keys().next().value);return value
 }
 return Object.freeze({get,set,has:k=>entries.has(k),delete:remove,clear(){entries.clear();total=0},stats:()=>({entries:entries.size,weight:total})})
}
