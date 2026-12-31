// All previously saved experiments retain their own entry and local key.
const params=new URLSearchParams(location.search);
if(params.has('test')||params.has('legacy')||params.has('growth-test')||['free','story'].includes(params.get('layout'))||(params.has('example')&&params.get('example')!=='little-town'))import('./growth.js?v=0.12.1');
else import('./direct.js?v=0.15.1');
